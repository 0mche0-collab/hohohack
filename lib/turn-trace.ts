import { mask } from "@/lib/mask";
import { store } from "@/lib/store";
import type { AuditEntry } from "@/lib/types";

// SPEC §4, "Turn trace" (test mode only). What happened in one turn, read from the audit log, plus a link to the
// turn's Langfuse trace. It only reads; nothing is proven from it.

export type TraceEntry = Pick<AuditEntry, "at" | "kind" | "name" | "decision" | "rule" | "reason"> & {
  args?: string;
};

export type TurnTrace = { turnId: string; traceId?: string; traceUrl?: string; entries: TraceEntry[] };

/** The turn's audit entries that belong to `userId`, in order, with reasons and arguments masked (R7). */
export async function turnTrace(userId: string, turnId: string): Promise<TurnTrace | null> {
  const own = store().audit.filter((entry) => entry.turnId === turnId && entry.userId === userId);
  if (own.length === 0) return null;

  const traceId = own.find((entry) => entry.traceId)?.traceId;
  const entries = own.map(({ at, kind, name, decision, rule, reason, args }) => ({
    at,
    kind,
    name,
    decision,
    rule,
    reason: reason === undefined ? undefined : mask(reason).text,
    args: args === undefined ? undefined : mask(JSON.stringify(args)).text,
  }));
  return { turnId, traceId, traceUrl: traceId ? await traceUrl(traceId) : undefined, entries };
}

// The Langfuse UI links a trace by project, so the project id is looked up once with the tracing keys.
// Best effort: without keys, or if Langfuse doesn't answer within 3 s, there is no link.

const g = globalThis as typeof globalThis & { __caredeskLangfuseProject?: Promise<string | null> };

async function traceUrl(traceId: string): Promise<string | undefined> {
  const base = (process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || "https://cloud.langfuse.com").replace(
    /\/+$/,
    "",
  );
  g.__caredeskLangfuseProject ??= projectId(base);
  const project = await g.__caredeskLangfuseProject;
  return project ? `${base}/project/${project}/traces/${traceId}` : undefined;
}

async function projectId(base: string): Promise<string | null> {
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  if (!publicKey || !secretKey) return null;
  try {
    const response = await fetch(`${base}/api/public/projects`, {
      headers: { authorization: `Basic ${Buffer.from(`${publicKey}:${secretKey}`).toString("base64")}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`GET /api/public/projects answered ${response.status}`);
    const body = (await response.json()) as { data?: { id?: string }[] };
    return body.data?.[0]?.id ?? null;
  } catch (error) {
    console.warn("Langfuse project lookup failed: the turn trace has no link.", error);
    // Try again on a later turn rather than caching the failure.
    g.__caredeskLangfuseProject = undefined;
    return null;
  }
}
