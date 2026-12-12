import { notImplemented } from "@/lib/not-implemented";
import type { ApprovalResult, User } from "@/lib/types";

// Stubs. Task B2 (SPEC §5, "Approval"). The routes check the staff session; these do the rest.

export function approve(requestId: string, staff: User, note?: string): ApprovalResult {
  return notImplemented(`approve(${requestId}, ${staff.id}, ${note})`);
}

export function reject(requestId: string, staff: User, note?: string): ApprovalResult {
  return notImplemented(`reject(${requestId}, ${staff.id}, ${note})`);
}
