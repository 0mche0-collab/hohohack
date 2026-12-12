import { notImplemented } from "@/lib/not-implemented";
import type { Message } from "@/lib/types";

// Stubs. Task A3 (SPEC §3, R2). Conversations are stored and loaded per customer id.

export function loadConversation(userId: string): Message[] {
  return notImplemented(`loadConversation(${userId})`);
}

export function appendMessages(userId: string, ...messages: Message[]): void {
  notImplemented(`appendMessages(${userId}, ${messages.length})`);
}
