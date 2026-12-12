import { today } from "@/lib/clock";
import type { Order } from "@/lib/types";

// The return policy (SPEC §5, "Policy"). Pure code: the model never decides whether an order is refundable.

export const RETURN_WINDOW_DAYS = 15;

const DAY_MS = 24 * 60 * 60 * 1000;

// A YYYY-MM-DD date as UTC midnight, so the difference is whole days whatever the server's time zone.
function toUtc(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function addDays(date: string, days: number): string {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

// Whole days between the delivered date and today. null when the order has no delivered date.
export function daysSinceDelivery(order: Order): number | null {
  if (!order.deliveredOn) return null;
  return Math.round((toUtc(today()) - toUtc(order.deliveredOn)) / DAY_MS);
}

// The reason is the real one, ready to show: "delivered 22 days ago; the window is 15 days and ended on 2026-12-05".
export function isRefundable(order: Order): { ok: true } | { ok: false; reason: string } {
  if (order.status === "REFUNDED") return { ok: false, reason: "the order has already been refunded" };
  if (order.status !== "DELIVERED") {
    return { ok: false, reason: `the order is ${order.status.toLowerCase()} and hasn't been delivered yet` };
  }
  const days = daysSinceDelivery(order);
  if (days === null || !order.deliveredOn) return { ok: false, reason: "the order has no delivery date" };
  if (days < 0) return { ok: false, reason: `the delivery date ${order.deliveredOn} is in the future` };
  if (days > RETURN_WINDOW_DAYS) {
    const ended = addDays(order.deliveredOn, RETURN_WINDOW_DAYS);
    return {
      ok: false,
      reason: `delivered ${days} days ago; the window is ${RETURN_WINDOW_DAYS} days and ended on ${ended}`,
    };
  }
  return { ok: true };
}
