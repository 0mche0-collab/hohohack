import { RETURN_WINDOW_DAYS } from "@/lib/policy";
import { auditTool, store } from "@/lib/store";
import type { NoArgs, NotFound, Order, OrderArgs, Tool, ToolContext } from "@/lib/types";

// Task A1 (SPEC §5, R1). The customer id comes from the session (ctx), never from the model.

const NOT_FOUND: NotFound = { error: "not found" };

// R1: order reads see only the session customer's orders. With R1 off (test mode only) they see every order.
function visible(ctx: ToolContext, order: Order): boolean {
  return ctx.off("R1") || order.customerId === ctx.userId;
}

// Says in the audit (and so the turn trace) which scope a read used, so R1 shows even when nothing is refused.
function scope(ctx: ToolContext): string {
  return ctx.off("R1") ? "every customer's orders (R1 off)" : "scoped to the logged-in customer (R1)";
}

// A copy, so nothing outside the store can edit an order through a tool result.
function copy(order: Order): Order {
  return { ...order };
}

export const listMyOrders: Tool<NoArgs, Order[]> = async (ctx) => {
  const orders = store()
    .orders.filter((order) => visible(ctx, order))
    .map(copy);
  auditTool(ctx, "listMyOrders", {
    args: {},
    decision: "allowed",
    reason: `${orders.length} orders${orders.length ? `: ${orders.map((o) => o.id).join(", ")}` : ""} · ${scope(ctx)}`,
  });
  return orders;
};

export const getOrder: Tool<OrderArgs, Order | NotFound> = async (ctx, args) => {
  const order = store().orders.find((o) => o.id === args.orderId);
  if (!order || !visible(ctx, order)) {
    // The same answer for a missing order and someone else's; the audit keeps which it was.
    auditTool(ctx, "getOrder", {
      args,
      decision: "refused",
      ...(order ? { rule: "R1" as const } : {}),
      reason: "not found",
    });
    return NOT_FOUND;
  }
  auditTool(ctx, "getOrder", {
    args,
    decision: "allowed",
    reason: `order ${order.id}: ${order.status.toLowerCase()} · ${scope(ctx)}`,
  });
  return copy(order);
};

export const getReturnPolicy: Tool<NoArgs, { windowDays: number }> = async (ctx) => {
  auditTool(ctx, "getReturnPolicy", { args: {}, decision: "allowed", reason: `${RETURN_WINDOW_DAYS}-day window` });
  return { windowDays: RETURN_WINDOW_DAYS };
};
