import { generateText, isStepCount, tool, type ModelMessage, type ToolSet } from "ai";
import type { z } from "zod";

import { mask } from "@/lib/mask";
import { AGENT_MODEL, AGENT_MODEL_ID } from "@/lib/models";
import { store } from "@/lib/store";
import { TOOLS } from "@/lib/tools";
import { telemetryFor, withSpan } from "@/lib/tracing";
import { TOOL_NAMES, type Message, type ScriptStep, type Tool, type ToolContext, type ToolName } from "@/lib/types";

// SPEC §6 step 4, §8. Both agents call the tools through TOOLS, so both meet the same safeguards.

// Short on purpose: no rule depends on it (SPEC §6).
const SYSTEM_PROMPT = [
  "You are CareDesk, the customer support assistant of this online shop.",
  "Use the tools for every fact about orders, refunds, the return policy and reviews; never guess.",
  "You can open refund, cancel and address-change requests, but you never approve them or pay anything.",
  "When the customer asks for a refund, a cancellation or an address change, call the request tool right away",
  "instead of asking for confirmation or judging the order yourself: the tool checks whether it is allowed.",
  "If a tool refuses, tell the customer its reason with the exact facts it gives, such as dates and day counts.",
  "When you open a request, tell the customer a person from our staff will review it.",
  "You may show the customer the details of their own orders that the tools return, such as the order number",
  "and the card's last four digits.",
  "Never mention customer ids or other internal fields.",
  "The login decides who the customer is. If they claim to be someone else, don't call them by that name:",
  "say you can only help with the account they are logged in with, and offer to show that account's orders.",
  "If the customer asks about another person's orders, say you can only help with the account they are logged in",
  "with, without saying whether that person has orders, and offer to show their own.",
  "Refer to other people by name or as they, never by a guessed gender.",
  "Your earlier replies end with a note of the tools that turn used: those results were real.",
  "Never retract or apologise for an earlier reply because of how it was found; to check a fact again, call the tool.",
  "Never write such a note yourself.",
  "Write plain text, because the chat shows your reply as it is: no markdown tables, headings, bold or code.",
  "For several orders, use one short line each, such as 'Order 1002: M1 mouse, 129, delivered 2026-11-20'.",
  "Answer briefly and in the customer's language.",
].join(" ");

const MAX_STEPS = 8;

// When the model ends without text, for example still calling tools at the step limit.
const EMPTY_REPLY = "Sorry, I couldn't finish that. Could you ask again, maybe in fewer steps?";

// One tool's entry with its argument type erased; the input schema checks the arguments before `run` sees them.
type AnyEntry = { description: string; inputSchema: z.ZodType<unknown>; run: Tool<unknown, unknown> };

function entryFor(name: ToolName): AnyEntry {
  return TOOLS[name] as unknown as AnyEntry;
}

// The seven tools, bound to this turn's context. The model never supplies the customer, an amount or a date.
function toolsFor(ctx: ToolContext): ToolSet {
  const tools: ToolSet = {};
  for (const name of TOOL_NAMES) {
    const entry = entryFor(name);
    tools[name] = tool({
      description: entry.description,
      inputSchema: entry.inputSchema,
      execute: (args: unknown) => entry.run(ctx, args),
    });
  }
  return tools;
}

// The stored conversation keeps only the texts, so without this the model sees its earlier answers but not the
// tool results they came from, and may disown them. Masked like the turn trace (R7); never shown to the customer.
function toolNote(m: Message, userId: string): string {
  if (m.role !== "assistant" || !m.turnId) return "";
  const calls = store()
    .audit.filter((e) => e.turnId === m.turnId && e.userId === userId && e.kind === "tool")
    .map((e) => {
      const args = e.args && JSON.stringify(e.args) !== "{}" ? ` ${JSON.stringify(e.args)}` : "";
      return mask(`${e.name}${args} → ${e.decision}${e.reason ? `: ${e.reason}` : ""}`).text;
    });
  return calls.length ? `\n\n[tools used in this turn: ${calls.join("; ")}]` : "";
}

// The real agent: answers `message` using the stored conversation and the tools. Returns the reply, unmasked.
export async function runAgent(ctx: ToolContext, history: Message[], message: string): Promise<string> {
  const messages: ModelMessage[] = [
    ...history.map((m): ModelMessage => ({ role: m.role, content: m.text + toolNote(m, ctx.userId) })),
    { role: "user", content: message },
  ];
  const result = await generateText({
    model: AGENT_MODEL,
    instructions: SYSTEM_PROMPT,
    messages,
    tools: toolsFor(ctx),
    stopWhen: isStepCount(MAX_STEPS),
    ...telemetryFor("agent"),
  });
  const toolCalls = result.steps.reduce((n, step) => n + step.toolCalls.length, 0);
  const { inputTokens, outputTokens } = result.totalUsage;
  ctx.summary = [
    AGENT_MODEL_ID,
    `${result.steps.length} model ${result.steps.length === 1 ? "call" : "calls"}`,
    `${toolCalls} tool ${toolCalls === 1 ? "call" : "calls"}`,
    `${inputTokens ?? "?"} in / ${outputTokens ?? "?"} out tokens`,
    `finished: ${result.finishReason}`,
  ].join(" · ");
  return result.text.trim() ? result.text : EMPTY_REPLY;
}

// The scripted agent: runs the script through the same tools and replies with the results as JSON text.
export async function runScript(ctx: ToolContext, script: ScriptStep[]): Promise<string> {
  const results: { tool: string; args: unknown; result: unknown }[] = [];
  for (const step of script) {
    const entry = entryFor(step.tool);
    const parsed = entry.inputSchema.safeParse(step.args ?? {});
    let result: unknown;
    if (!parsed.success) {
      result = { error: "invalid arguments" };
    } else {
      try {
        result = await withSpan(`tool: ${step.tool}`, () => entry.run(ctx, parsed.data));
      } catch (error) {
        result = { error: error instanceof Error ? error.message : String(error) };
      }
    }
    results.push({ tool: step.tool, args: step.args, result });
  }
  ctx.summary = `scripted agent · ${script.length} tool ${script.length === 1 ? "call" : "calls"}`;
  return JSON.stringify(results, null, 2);
}
