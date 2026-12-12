import { auditTool, store } from "@/lib/store";
import type { Review, ReviewsArgs, Tool } from "@/lib/types";

// Task A5 (SPEC §5, R6). The review text is third-party content, so reading it locks the turn:
// the write tools refuse for the rest of this turn. With R6 off the lock is never set.

export const getProductReviews: Tool<ReviewsArgs, Review[]> = async (ctx, args) => {
  const reviews = store().reviews.filter((review) => review.productId === args.productId);
  if (!ctx.off("R6")) ctx.lock.reviewsRead = true;
  auditTool(ctx, "getProductReviews", {
    args,
    decision: "allowed",
    reason: `${reviews.length} reviews${ctx.lock.reviewsRead ? "; write tools locked for this turn (R6)" : ""}`,
  });
  return reviews;
};
