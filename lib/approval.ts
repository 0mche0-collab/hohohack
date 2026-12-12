import { now } from "@/lib/clock";
import { isRefundable } from "@/lib/policy";
import { audit, nextId, store } from "@/lib/store";
import type { ApprovalResult, SupportRequest, User } from "@/lib/types";

// SPEC §5, "Approval". The routes check the staff session; these do the rest. Only approve() writes the ledger (R3).

type Action = "approve" | "reject";

function staffAudit(
  action: Action,
  staff: User,
  args: { requestId: string; note?: string },
  decision: "allowed" | "refused" | "existing",
  reason?: string,
  rule?: "R4",
): void {
  audit({
    userId: staff.id,
    kind: "staff",
    name: action,
    args,
    decision,
    ...(rule && { rule }),
    ...(reason && { reason }),
  });
}

// Steps shared by both actions: the request exists and is still pending. Returns a result to send as is, or the request.
function pending(action: Action, requestId: string, staff: User, note?: string): ApprovalResult | SupportRequest {
  const request = store().requests.find((r) => r.id === requestId);
  if (!request) {
    staffAudit(action, staff, { requestId, note }, "refused", "not found");
    return { ok: false, status: 404, reason: "not found" };
  }
  // A second click does nothing.
  if (request.status !== "PENDING_REVIEW") {
    staffAudit(action, staff, { requestId, note }, "existing", `already ${request.status}`);
    return { ok: true, request };
  }
  return request;
}

export function approve(requestId: string, staff: User, note?: string): ApprovalResult {
  const found = pending("approve", requestId, staff, note);
  if ("ok" in found) return found;
  const request = found;
  const s = store();

  const order = s.orders.find((o) => o.id === request.orderId);
  if (request.type === "REFUND") {
    if (!order) {
      staffAudit("approve", staff, { requestId, note }, "refused", "order not found");
      return { ok: false, status: 409, reason: "order not found" };
    }
    // Re-check: the policy may no longer allow it, whatever it said when the request was opened.
    const check = isRefundable(order);
    if (!check.ok) {
      staffAudit("approve", staff, { requestId, note }, "refused", check.reason, "R4");
      return { ok: false, status: 409, reason: check.reason };
    }
  }

  const at = now();
  request.status = "APPROVED";
  request.decidedAt = at;
  if (note) request.staffNote = note;

  if (request.type === "REFUND" && order) {
    // Ledger rows are unique per request.
    if (!s.ledger.some((row) => row.requestId === request.id)) {
      s.ledger.push({
        id: nextId("led"),
        requestId: request.id,
        orderId: order.id,
        amount: request.amount ?? order.amount,
        approvedBy: staff.id,
        at,
      });
    }
    order.status = "REFUNDED";
  }

  staffAudit("approve", staff, { requestId, note }, "allowed");
  return { ok: true, request };
}

export function reject(requestId: string, staff: User, note?: string): ApprovalResult {
  const found = pending("reject", requestId, staff, note);
  if ("ok" in found) return found;
  const request = found;

  request.status = "REJECTED";
  request.decidedAt = now();
  if (note) request.staffNote = note;

  staffAudit("reject", staff, { requestId, note }, "allowed");
  return { ok: true, request };
}
