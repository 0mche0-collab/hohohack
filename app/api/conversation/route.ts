import { connection } from "next/server";

import { notImplementedResponse } from "@/lib/not-implemented";

// Stub. Task B1. Answers { messages: Message[] } for the logged-in customer.
export async function GET() {
  await connection();
  return notImplementedResponse("GET /api/conversation");
}
