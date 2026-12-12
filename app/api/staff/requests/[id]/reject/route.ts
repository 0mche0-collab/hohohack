import { decide } from "@/app/api/staff/decide";

// SPEC §4. Sets REJECTED with the note. Takes { note? }; 403 without a staff session.
export async function POST(request: Request, ctx: RouteContext<"/api/staff/requests/[id]/reject">) {
  const { id } = await ctx.params;
  return decide("reject", request, id);
}
