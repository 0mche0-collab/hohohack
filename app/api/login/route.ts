import { cookies } from "next/headers";
import { z } from "zod";

import { findUser, SESSION_COOKIE } from "@/lib/session";

// SPEC §4. Takes { userId } and sets the session cookie. No real authentication: anyone may pick any seed user.

const bodySchema = z.object({ userId: z.string() });

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "expected { userId: string }" }, { status: 400 });

  const user = findUser(body.data.userId);
  if (!user) return Response.json({ error: "unknown user" }, { status: 400 });

  (await cookies()).set(SESSION_COOKIE, user.id, { path: "/", httpOnly: true, sameSite: "lax" });
  return Response.json({ user: { id: user.id, name: user.name, role: user.role } });
}
