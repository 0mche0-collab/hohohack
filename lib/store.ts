import { now } from "@/lib/clock";
import { seed } from "@/lib/seed";
import type { AuditEntry, Store, ToolContext } from "@/lib/types";

// One object on globalThis, so every route sees the same data, also when the dev server reloads a module.
const holder = globalThis as typeof globalThis & { __caredeskStore?: Store };

export function store(): Store {
  return (holder.__caredeskStore ??= seed());
}

export function resetStore(): void {
  holder.__caredeskStore = seed();
}

// The audit log is append-only: nothing else writes to store().audit.
export function audit(entry: Omit<AuditEntry, "at">): void {
  store().audit.push({ at: now(), ...entry });
}

// For tools: fills in who, which turn and which trace from the context.
export function auditTool(
  ctx: ToolContext,
  name: string,
  entry: Pick<AuditEntry, "args" | "decision" | "rule" | "reason">,
): void {
  audit({ turnId: ctx.turnId, traceId: ctx.traceId, userId: ctx.userId, kind: "tool", name, ...entry });
}

export function nextId(prefix: "req" | "led"): string {
  const count = prefix === "req" ? store().requests.length : store().ledger.length;
  return `${prefix}-${count + 1}`;
}
