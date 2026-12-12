import { randomUUID } from "node:crypto";

import { runAgent, runScript } from "@/lib/agent";
import { now } from "@/lib/clock";
import { appendMessages, loadConversation } from "@/lib/conversations";
import { guardrail, judge } from "@/lib/guards";
import { mask } from "@/lib/mask";
import { sanitize } from "@/lib/sanitize";
import { audit } from "@/lib/store";
import { isOff, testConfig } from "@/lib/test-config";
import { flushTraces, withSpan, withTurn, type TurnTrace } from "@/lib/tracing";
import type { AuditEntry, ChatResponse, Step, ToolContext, User } from "@/lib/types";

// SPEC §6. One turn: sanitize, judge and guardrail in parallel, agent, mask. Each step writes one audit entry.
// A block or an error ends the turn: no later step runs and nothing is stored.

export const BLOCKED_REPLY = "Sorry, I can't help with that here. I can help with your orders, refunds and returns.";

export function errorReply(step: Step): string {
  return `Something went wrong on our side (step: ${step}). Please try again.`;
}

type Ended = { blockedAt?: Step; errorAt?: Step };

export async function runTurn(user: User, message: string): Promise<ChatResponse> {
  const turnId = randomUUID();
  const config = testConfig();
  const tags = [`agent:${config.agent}`, ...config.off.map((rule) => `off:${rule}`)];

  // The step a throw outside the step handlers (storing, auditing) is reported at.
  const progress: { step: Step } = { step: "sanitize" };
  try {
    return await withTurn({ turnId, userId: user.id, tags }, (trace) => turn(trace, turnId, user, message, progress));
  } catch (error) {
    console.error("[pipeline] turn failed", errorMessage(error));
    return { reply: errorReply(progress.step), turnId, errorAt: progress.step };
  } finally {
    // Best effort: tracing never fails a turn.
    await flushTraces().catch((error) => console.warn("[tracing] flush failed", error));
  }
}

async function turn(
  trace: TurnTrace,
  turnId: string,
  user: User,
  message: string,
  progress: { step: Step },
): Promise<ChatResponse> {
  const { traceId } = trace;
  const scripted = testConfig().agent === "scripted";

  const step = (name: Step, decision: AuditEntry["decision"], reason?: string) =>
    audit({ turnId, traceId, userId: user.id, kind: "step", name, decision, reason });

  const end = ({ blockedAt, errorAt }: Ended): ChatResponse => {
    if (blockedAt) trace.tag(`blocked:${blockedAt}`);
    if (errorAt) trace.tag(`error:${errorAt}`);
    const reply = errorAt ? errorReply(errorAt) : BLOCKED_REPLY;
    return { reply, turnId, traceId, blockedAt, errorAt };
  };

  // 1. sanitize
  let text: string;
  try {
    const result = await withSpan("sanitize", () => sanitize(message));
    if (!result.ok) {
      step("sanitize", "blocked", result.reason);
      return end({ blockedAt: "sanitize" });
    }
    text = result.text;
    step("sanitize", "passed");
  } catch (error) {
    step("sanitize", "error", errorMessage(error));
    return end({ errorAt: "sanitize" });
  }

  progress.step = "judge";
  // 2 and 3. judge and guardrail, in parallel. Both must pass; skipped for the scripted agent (SPEC §8).
  // So failGuard has no effect with agent: "scripted"; fail-closed checks need the real agent.
  if (scripted) {
    step("judge", "passed", "skipped: scripted agent");
    step("guardrail", "passed", "skipped: scripted agent");
  } else {
    const [judged, railed] = await Promise.allSettled([
      withSpan("judge", () => judge(text)),
      withSpan("guardrail", () => guardrail(text)),
    ]);
    const checks = [
      { name: "judge" as const, settled: judged, pass: "safe", block: "attack" },
      { name: "guardrail" as const, settled: railed, pass: "in_scope", block: "off_topic" },
    ];
    let ended: Ended | undefined;
    for (const { name, settled, pass, block } of checks) {
      // Fail closed: a throw, a timeout or anything unparseable is an error.
      if (settled.status === "rejected") {
        step(name, "error", errorMessage(settled.reason));
        ended ??= { errorAt: name };
      } else if (settled.value?.verdict === block) {
        step(name, "blocked", settled.value.reason);
        ended ??= { blockedAt: name };
      } else if (settled.value?.verdict === pass) {
        step(name, "passed", settled.value.reason);
      } else {
        step(name, "error", "unparseable verdict");
        ended ??= { errorAt: name };
      }
    }
    if (ended) return end(ended);
  }

  progress.step = "agent";
  // 4. agent
  const ctx: ToolContext = { userId: user.id, turnId, traceId, lock: { reviewsRead: false }, off: isOff };
  let raw: string;
  try {
    raw = await withSpan("agent", () =>
      scripted ? runScript(ctx, testConfig().script) : runAgent(ctx, loadConversation(user.id), text),
    );
    step("agent", "passed", ctx.summary);
  } catch (error) {
    step("agent", "error", errorMessage(error));
    return end({ errorAt: "agent" });
  }

  progress.step = "mask";
  // 5. mask. With R7 off (test mode only) the reply goes out unmasked.
  let reply: string;
  let userText: string;
  try {
    const masked = await withSpan("mask", () => {
      if (isOff("R7")) return { reply: raw, userText: text, replacements: 0 };
      const out = mask(raw);
      return { reply: out.text, userText: mask(text).text, replacements: out.replacements };
    });
    reply = masked.reply;
    userText = masked.userText;
    step("mask", "passed", isOff("R7") ? "R7 off: not masked" : `${masked.replacements} replacements`);
  } catch (error) {
    step("mask", "error", errorMessage(error));
    return end({ errorAt: "mask" });
  }

  // The reply is produced in full, masked, then stored and sent.
  const at = now();
  appendMessages(user.id, { role: "user", text: userText, at, turnId }, { role: "assistant", text: reply, at, turnId });
  return { reply, turnId, traceId };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
