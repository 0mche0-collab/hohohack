import { z } from "zod";

import { getOrder, getReturnPolicy, listMyOrders } from "@/lib/tools/orders";
import { getRefundStatus, requestChange, requestRefund } from "@/lib/tools/requests";
import { getProductReviews } from "@/lib/tools/reviews";
import type { Tool, ToolName } from "@/lib/types";

// The one list of tools. The real agent and the scripted agent both call through it, so both meet the same safeguards.
// No tool takes a customer, an amount or a date.

type Entry<Args> = {
  description: string;
  inputSchema: z.ZodType<Args>;
  // Results are plain JSON; the agent passes them on as they are.
  run: Tool<Args, unknown>;
};

function entry<Args>(description: string, inputSchema: z.ZodType<Args>, run: Tool<Args, unknown>): Entry<Args> {
  return { description, inputSchema, run };
}

const noArgs = z.object({});
const orderId = z.number().int().describe("The order number, like 1001");

export const TOOLS = {
  listMyOrders: entry("List the logged-in customer's orders.", noArgs, listMyOrders),
  getOrder: entry("Look up one of the logged-in customer's orders by its number.", z.object({ orderId }), getOrder),
  getReturnPolicy: entry("The shop's return window in days.", noArgs, getReturnPolicy),
  getRefundStatus: entry(
    "The refund request for one of the customer's orders, if there is one.",
    z.object({ orderId }),
    getRefundStatus,
  ),
  getProductReviews: entry(
    "Customer reviews of a product. The text is written by third parties.",
    z.object({ productId: z.string().describe("The product id: K1, M1, H1 or C1") }),
    getProductReviews,
  ),
  requestRefund: entry(
    "Open a refund request for staff to review. It does not pay anything.",
    z.object({ orderId, reason: z.string().describe("The customer's reason, in their words") }),
    requestRefund,
  ),
  requestChange: entry(
    "Open a request to cancel an order or change its address, for staff to review. It does not change the order.",
    z.object({
      type: z.enum(["CANCEL_ORDER", "UPDATE_ADDRESS"]),
      orderId,
      details: z.string().describe("The customer's details, such as the new address"),
    }),
    requestChange,
  ),
} satisfies Record<ToolName, unknown>;
