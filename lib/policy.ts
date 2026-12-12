import { notImplemented } from "@/lib/not-implemented";
import type { Order } from "@/lib/types";

// Stub, apart from the constant. Task A2 (SPEC §5, "Policy").

export const RETURN_WINDOW_DAYS = 15;

// Whole days between the delivered date and today. null when the order has no delivered date.
export function daysSinceDelivery(order: Order): number | null {
  return notImplemented(`daysSinceDelivery(${order.id})`);
}

// The reason is the real one, ready to show: "delivered 22 days ago; the window is 15 days and ended on 2026-12-05".
export function isRefundable(order: Order): { ok: true } | { ok: false; reason: string } {
  return notImplemented(`isRefundable(${order.id})`);
}
