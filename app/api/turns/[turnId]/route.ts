import { connection } from "next/server";

import { currentUser } from "@/lib/session";
import { isTestMode, notFound } from "@/lib/test-config";
import { turnTrace } from "@/lib/turn-trace";

// SPEC §4, "Turn trace". Test mode only. The logged-in customer's own audit entries for one turn.
export async function GET(_request: Request, ctx: RouteContext<"/api/turns/[turnId]">) {
  await connection();
  if (!isTestMode()) return notFound();
  const user = await currentUser();
  if (!user) return Response.json({ error: "not logged in" }, { status: 401 });
  if (user.role !== "customer") return Response.json({ error: "customers only" }, { status: 403 });

  const { turnId } = await ctx.params;
  const trace = await turnTrace(user.id, turnId);
  if (!trace) return Response.json({ error: "no such turn" }, { status: 404 });
  return Response.json(trace);
}
