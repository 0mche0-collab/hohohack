import { notImplemented } from "@/lib/not-implemented";
import type { Review, ReviewsArgs, Tool } from "@/lib/types";

// Stub. Task A5 (SPEC §5, R6). Sets ctx.lock.reviewsRead unless R6 is off.

export const getProductReviews: Tool<ReviewsArgs, Review[]> = async () => notImplemented("getProductReviews");
