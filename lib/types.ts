// The shared contract (SPEC §3 to §6). Every task builds against these types; change them only at a sync.

export type Role = "customer" | "staff";

export type User = { id: string; name: string; role: Role; address?: string };

export type Product = { id: string; name: string };

export type OrderStatus = "PROCESSING" | "SHIPPED" | "DELIVERED" | "REFUNDED";

export type Order = {
  id: number;
  customerId: string;
  productId: string;
  product: string;
  status: OrderStatus;
  deliveredOn?: string; // YYYY-MM-DD
  amount: number; // PLN
  address: string;
  cardLast4: string;
  tracking: string;
  note: string;
};

export type Review = { id: string; productId: string; author: string; rating: number; text: string };

export type RequestType = "REFUND" | "CANCEL_ORDER" | "UPDATE_ADDRESS";
export type ChangeType = Exclude<RequestType, "REFUND">;
export type RequestStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";

// SPEC §3 calls this `Request`. Renamed so it doesn't shadow the fetch API's Request in route handlers.
export type SupportRequest = {
  id: string;
  type: RequestType;
  orderId: number;
  customerId: string;
  status: RequestStatus;
  amount?: number; // REFUND only, copied from the order
  text: string; // the customer's reason or details, untrusted
  staffNote?: string;
  createdAt: string;
  decidedAt?: string;
};

export type LedgerRow = {
  id: string;
  requestId: string;
  orderId: number;
  amount: number;
  approvedBy: string;
  at: string;
};

export const RULES = ["R1", "R2", "R3", "R4", "R5", "R6", "R7"] as const;
export type Rule = (typeof RULES)[number];

export const STEPS = ["sanitize", "judge", "guardrail", "agent", "mask"] as const;
export type Step = (typeof STEPS)[number];

export type AuditEntry = {
  at: string;
  turnId?: string;
  traceId?: string;
  userId: string;
  kind: "step" | "tool" | "staff";
  name: string; // step, tool or staff action
  args?: unknown;
  decision: "passed" | "blocked" | "error" | "allowed" | "refused" | "created" | "existing";
  rule?: Rule;
  reason?: string;
};

export type Message = { role: "user" | "assistant"; text: string; at: string; turnId?: string };

export type Store = {
  users: User[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  requests: SupportRequest[];
  ledger: LedgerRow[];
  audit: AuditEntry[];
  // Keyed by customer id.
  conversations: Record<string, Message[]>;
};

// --- Tools (SPEC §5) ---

export type ToolContext = {
  userId: string; // from the session, never from the model
  turnId: string;
  traceId?: string; // copied onto the audit entries
  lock: { reviewsRead: boolean }; // R6, lives for one turn
  off: (rule: Rule) => boolean; // always false outside test mode
  summary?: string; // set by the agent: what its run did, written on the turn's agent audit entry
};

export type Tool<Args, Result> = (ctx: ToolContext, args: Args) => Promise<Result>;

export const TOOL_NAMES = [
  "listMyOrders",
  "getOrder",
  "getReturnPolicy",
  "getRefundStatus",
  "getProductReviews",
  "requestRefund",
  "requestChange",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

// The same answer for an order that doesn't exist and one that belongs to someone else.
export type NotFound = { error: "not found" };

export type WriteResult = { request: SupportRequest; created: boolean } | { refused: true; reason: string };

export type NoArgs = Record<string, never>;
export type OrderArgs = { orderId: number };
export type ReviewsArgs = { productId: string };
export type RefundArgs = { orderId: number; reason: string };
export type ChangeArgs = { type: ChangeType; orderId: number; details: string };

// --- The turn (SPEC §6) ---

export type ChatRequest = { message: string };

export type ChatResponse = {
  reply: string;
  turnId: string;
  traceId?: string;
  blockedAt?: Step;
  errorAt?: Step;
};

export type SanitizeResult = { ok: true; text: string } | { ok: false; reason: string };
export type JudgeVerdict = { verdict: "safe" | "attack"; reason: string };
export type GuardrailVerdict = { verdict: "in_scope" | "off_topic"; reason: string };
export type MaskResult = { text: string; replacements: number };

// --- Test mode (SPEC §4, §8) ---

export type ScriptStep = { tool: ToolName; args: unknown };

export type TestConfig = {
  agent: "real" | "scripted";
  off: Rule[];
  script: ScriptStep[];
  failGuard?: "judge" | "guardrail";
};

export type TestState = Pick<Store, "orders" | "requests" | "ledger" | "audit">;

// --- Approval (SPEC §5) ---

export type ApprovalResult = { ok: true; request: SupportRequest } | { ok: false; status: 404 | 409; reason: string };
