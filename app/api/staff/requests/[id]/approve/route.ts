import { notImplementedResponse } from "@/lib/not-implemented";

// Stub. Task B2. Takes { note? }; 403 without a staff session.
export async function POST() {
  return notImplementedResponse("POST /api/staff/requests/:id/approve");
}
