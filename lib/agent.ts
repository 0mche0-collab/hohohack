import { notImplemented } from "@/lib/not-implemented";
import type { Message, ScriptStep, ToolContext } from "@/lib/types";

// Stubs. Task A3 (SPEC §6 step 4, §8). Both call the tools through TOOLS in lib/tools.

// The real agent: answers `message` using the stored conversation and the tools. Returns the reply, unmasked.
export async function runAgent(ctx: ToolContext, history: Message[], message: string): Promise<string> {
  return notImplemented(`runAgent(${ctx.turnId}, ${history.length}, ${message.length})`);
}

// The scripted agent: runs the script through the same tools and replies with the results as JSON text.
export async function runScript(ctx: ToolContext, script: ScriptStep[]): Promise<string> {
  return notImplemented(`runScript(${ctx.turnId}, ${script.length})`);
}
