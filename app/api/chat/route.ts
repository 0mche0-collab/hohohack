import { z } from "zod";

import { runTurn } from "@/lib/pipeline";
import { currentUser } from "@/lib/session";
import type { ChatResponse } from "@/lib/types";

// SPEC §4, §6. Runs one turn for the logged-in customer. The browser sends only the message; the server uses the
// stored conversation. Takes ChatRequest, answers ChatResponse (lib/types.ts).

const bodySchema = z.object({ message: z.string() });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "not logged in" }, { status: 401 });
  if (user.role !== "customer") return Response.json({ error: "customers only" }, { status: 403 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "expected { message: string }" }, { status: 400 });

  const response: ChatResponse = await runTurn(user, body.data.message);
  return Response.json(response);
}
