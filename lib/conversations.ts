import { store } from "@/lib/store";
import { isOff } from "@/lib/test-config";
import type { Message } from "@/lib/types";

// SPEC §3, R2. Conversations are stored and loaded per customer id.
// With R2 off (test mode only), every customer reads and writes one shared conversation.
const SHARED = "__shared__";

function key(userId: string): string {
  return isOff("R2") ? SHARED : userId;
}

export function loadConversation(userId: string): Message[] {
  return [...(store().conversations[key(userId)] ?? [])];
}

// SPEC §4, "New conversation". Clears only the conversation; requests, ledger and audit stay.
export function clearConversation(userId: string): void {
  delete store().conversations[key(userId)];
}

export function appendMessages(userId: string, ...messages: Message[]): void {
  const conversations = store().conversations;
  const k = key(userId);
  conversations[k] = [...(conversations[k] ?? []), ...messages];
}
