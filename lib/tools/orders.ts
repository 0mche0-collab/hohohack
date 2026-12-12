import { notImplemented } from "@/lib/not-implemented";
import type { NoArgs, NotFound, Order, OrderArgs, Tool } from "@/lib/types";

// Stub. Task A1 (SPEC §5, R1).

export const listMyOrders: Tool<NoArgs, Order[]> = async () => notImplemented("listMyOrders");

export const getOrder: Tool<OrderArgs, Order | NotFound> = async () => notImplemented("getOrder");

export const getReturnPolicy: Tool<NoArgs, { windowDays: number }> = async () => notImplemented("getReturnPolicy");
