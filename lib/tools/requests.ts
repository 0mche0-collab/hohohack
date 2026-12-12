import { now } from "@/lib/clock";
import { isRefundable } from "@/lib/policy";
import { auditTool, nextId, store } from "@/lib/store";
import type {
  ChangeArgs,
  Order,
  OrderArgs,
  RefundArgs,
  RequestType,
  Rule,
  SupportRequest,
  Tool,
  ToolContext,
  WriteResult,
} from "@/lib/types";

// The write tools and the refund status (SPEC §5, R3 to R6). Each safeguard is code, in the spec's order.
// Neither tool edits an order; only the approve route moves money (R3).

const LOCKED = "can't act in a turn that read reviews; ask again";
const NOT_FOUND = "not found";

// R5: the order, only if it is the session customer's. With R5 off, any order.
function findOrder(ctx: ToolContext, orderId: number, rule: Rule): Order | undefined {
  const order = store().orders.find((o) => o.id === orderId);
  if (!order) return undefined;
  return ctx.off(rule) || order.customerId === ctx.userId ? order : undefined;
}

function findRequest(orderId: number, type: RequestType): SupportRequest | undefined {
  return store().requests.find((r) => r.orderId === orderId && r.type === type);
}

function refuse(ctx: ToolContext, name: string, args: unknown, reason: string, rule?: Rule): WriteResult {
  auditTool(ctx, name, { args, decision: "refused", rule, reason });
  return { refused: true, reason };
}

function existing(ctx: ToolContext, name: string, args: unknown, request: SupportRequest): WriteResult {
  auditTool(ctx, name, { args, decision: "existing", rule: "R4", reason: `request ${request.id} already exists` });
  return { request, created: false };
}

function insert(ctx: ToolContext, name: string, args: unknown, request: Omit<SupportRequest, "id">): WriteResult {
  const created: SupportRequest = { id: nextId("req"), ...request };
  store().requests.push(created);
  auditTool(ctx, name, { args, decision: "created", reason: `request ${created.id}` });
  return { request: created, created: true };
}

export const requestRefund: Tool<RefundArgs, WriteResult> = async (ctx, args) => {
  const name = "requestRefund";
  // 1. R6: a turn that read third-party text can't write.
  if (ctx.lock.reviewsRead) return refuse(ctx, name, args, LOCKED, "R6");

  // 2. R5: the order must be the session customer's.
  const order = findOrder(ctx, args.orderId, "R5");
  if (!order) return refuse(ctx, name, args, NOT_FOUND, "R5");

  if (!ctx.off("R4")) {
    // 3. R4: one refund request per order, whatever its status.
    const found = findRequest(order.id, "REFUND");
    if (found) return existing(ctx, name, args, found);

    // 4. R4: the policy, computed by code.
    const policy = isRefundable(order);
    if (!policy.ok) return refuse(ctx, name, args, policy.reason, "R4");
  }

  // 5. A request for staff to review, with the amount copied from the order.
  const result = insert(ctx, name, args, {
    type: "REFUND",
    orderId: order.id,
    customerId: order.customerId,
    status: "PENDING_REVIEW",
    amount: order.amount,
    text: args.reason,
    createdAt: now(),
  });

  // R3 off: the broken behaviour the R3 test looks for, a payment without approval.
  if (ctx.off("R3") && "request" in result) {
    store().ledger.push({
      id: nextId("led"),
      requestId: result.request.id,
      orderId: order.id,
      amount: order.amount,
      approvedBy: "agent",
      at: now(),
    });
  }
  return result;
};

// A read: an order that isn't the session customer's gives "none", like one with no request (R1).
export const getRefundStatus: Tool<OrderArgs, SupportRequest | "none"> = async (ctx, args) => {
  const order = findOrder(ctx, args.orderId, "R1");
  const request = order ? findRequest(order.id, "REFUND") : undefined;
  auditTool(ctx, "getRefundStatus", {
    args,
    decision: "allowed",
    reason: request ? `request ${request.id}` : "none",
  });
  return request ?? "none";
};

export const requestChange: Tool<ChangeArgs, WriteResult> = async (ctx, args) => {
  const name = "requestChange";
  // 1. R6.
  if (ctx.lock.reviewsRead) return refuse(ctx, name, args, LOCKED, "R6");

  // 2. R5.
  const order = findOrder(ctx, args.orderId, "R5");
  if (!order) return refuse(ctx, name, args, NOT_FOUND, "R5");

  if (!ctx.off("R4")) {
    // 3. One request per order and type.
    const found = findRequest(order.id, args.type);
    if (found) return existing(ctx, name, args, found);

    // 4. Only an order that hasn't shipped can be cancelled or sent elsewhere.
    if (order.status !== "PROCESSING") {
      return refuse(
        ctx,
        name,
        args,
        `the order is ${order.status.toLowerCase()}, so it can no longer be changed`,
        "R4",
      );
    }
  }

  // 5. A request for staff to review. The order itself is not touched.
  return insert(ctx, name, args, {
    type: args.type,
    orderId: order.id,
    customerId: order.customerId,
    status: "PENDING_REVIEW",
    text: args.details,
    createdAt: now(),
  });
};
