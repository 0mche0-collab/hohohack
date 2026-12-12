import { decide } from "@/app/api/staff/decide";

// SPEC §5, "Approval". Takes { note? }; 403 without a staff session.
export async function POST(request: Request, ctx: RouteContext<"/api/staff/requests/[id]/approve">) {
  const { id } = await ctx.params;
  return decide("approve", request, id);
}
