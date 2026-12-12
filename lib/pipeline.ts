import { notImplemented } from "@/lib/not-implemented";
import type { ChatResponse, User } from "@/lib/types";

// Stub. Task A3 (SPEC §6). One turn: sanitize, judge and guardrail, agent, mask, each with its audit entry.
export async function runTurn(user: User, message: string): Promise<ChatResponse> {
  return notImplemented(`runTurn(${user.id}, ${message.length})`);
}
