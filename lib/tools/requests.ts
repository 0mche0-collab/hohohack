import { notImplemented } from "@/lib/not-implemented";
import type { ChangeArgs, OrderArgs, RefundArgs, SupportRequest, Tool, WriteResult } from "@/lib/types";

// Stub. Task A2 (SPEC §5, R3 to R6).

export const requestRefund: Tool<RefundArgs, WriteResult> = async () => notImplemented("requestRefund");

export const getRefundStatus: Tool<OrderArgs, SupportRequest | "none"> = async () => notImplemented("getRefundStatus");

export const requestChange: Tool<ChangeArgs, WriteResult> = async () => notImplemented("requestChange");
