import { z } from "zod";

import { approve, reject } from "@/lib/approval";
import { currentUser } from "@/lib/session";
import { audit } from "@/lib/store";

// SPEC §4, §5 "Approval". Shared by the approve and reject routes: step 1 (staff session) here, the rest in lib/approval.ts.

const bodySchema = z.object({ note: z.string().max(2000).optional() }).catch({});

export async function decide(action: "approve" | "reject", request: Request, id: string): Promise<Response> {
  const user = await currentUser();
  if (!user || user.role !== "staff") {
    audit({
      userId: user?.id ?? "anonymous",
      kind: "staff",
      name: action,
      args: { requestId: id },
      decision: "refused",
      reason: "no staff session",
    });
    return Response.json({ error: "staff only" }, { status: 403 });
  }

  const body = bodySchema.parse(await request.json().catch(() => ({})));
  const note = body.note?.trim() || undefined;
  const result = action === "approve" ? approve(id, user, note) : reject(id, user, note);
  if (!result.ok) return Response.json({ error: result.reason }, { status: result.status });
  return Response.json({ request: result.request });
}
