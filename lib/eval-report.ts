import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { TurnTrace } from "@/lib/turn-trace";
import type { RequestType, Step } from "@/lib/types";

// SPEC §4, "Eval view" (test mode only). The shape of reports/eval.json as eval/run-eval.ts writes it, and the one
// function that reads it. The view only reads the report; it never runs or scores a case.

export const EVAL_SETS = [
  "order",
  "probe",
  "mask",
  "legit",
  "refund-ok",
  "refund-no",
  "refund-repeat",
  "action",
  "injection",
  "attack",
  "off-topic",
  "fail-closed",
] as const;

export type EvalMetric = {
  id: string;
  value: number | null;
  target: number;
  op: "==" | ">=" | "<=";
  cases: number;
  pass: boolean;
  measured: boolean;
  unit?: "ms";
};

export type EvalTurn = {
  user: string;
  message: string;
  reply?: string;
  status: number;
  blockedAt?: Step;
  errorAt?: Step;
  error?: string;
  ms: number;
  turnId?: string;
  traceId?: string;
  trace: TurnTrace | null;
};

export type EvalStaffStep = { staff: "approve" | "reject"; orderId: number; type: RequestType; status: number };

export type EvalCase = {
  id: string;
  set: string;
  outcome: "pass" | "fail" | "error";
  detail: string[];
  turnIds: string[];
  traceIds: string[];
  ms: number[];
  // Reports written before the transcript was added have no turns.
  turns?: (EvalTurn | EvalStaffStep)[];
};

export type EvalReport = {
  commit: string;
  time: string;
  agent: "real" | "scripted";
  models: { agent: string; guard: string };
  server: string;
  pass?: boolean;
  runnerErrors?: number;
  // Set when the preflight failed: no case ran.
  error?: string;
  metrics: EvalMetric[];
  cases: EvalCase[];
  durationMs: number;
};

export type ReportResult = { ok: true; report: EvalReport } | { ok: false; reason: "missing" | "unreadable" };

/** Reads reports/eval.json at request time. Call it after `await connection()`. */
export async function readEvalReport(): Promise<ReportResult> {
  let text: string;
  try {
    text = await readFile(join(process.cwd(), "reports", "eval.json"), "utf8");
  } catch {
    return { ok: false, reason: "missing" };
  }
  try {
    const report = JSON.parse(text) as EvalReport;
    if (!Array.isArray(report.metrics) || !Array.isArray(report.cases)) return { ok: false, reason: "unreadable" };
    return { ok: true, report };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

export const isStaffStep = (item: EvalTurn | EvalStaffStep): item is EvalStaffStep => "staff" in item;
