import { connection } from "next/server";

import { clearConversation, loadConversation } from "@/lib/conversations";
import { currentUser } from "@/lib/session";
import type { User } from "@/lib/types";

// SPEC §4. The logged-in customer's stored conversation: read it, or clear it for a new conversation.
// Clearing keeps requests, the ledger and the audit log.

async function customer(): Promise<User | Response> {
  const user = await currentUser();
  if (!user) return Response.json({ error: "not logged in" }, { status: 401 });
  if (user.role !== "customer") return Response.json({ error: "customers only" }, { status: 403 });
  return user;
}

export async function GET() {
  await connection();
  const user = await customer();
  if (user instanceof Response) return user;
  return Response.json({ messages: loadConversation(user.id) });
}

export async function DELETE() {
  const user = await customer();
  if (user instanceof Response) return user;
  clearConversation(user.id);
  return Response.json({ messages: [] });
}
