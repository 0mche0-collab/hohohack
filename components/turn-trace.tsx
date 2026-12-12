"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";

import type { TraceEntry, TurnTrace } from "@/lib/turn-trace";

// SPEC §4, "Turn trace" (test mode only). The chip next to the assistant's name and the card under its reply that
// show what happened in the turn, read from GET /api/turns/:turnId.

/** Loads a turn's trace once. Null while loading or when there is none (outside test mode the route is a 404). */
export function useTurnTrace(turnId: string | undefined, enabled: boolean): TurnTrace | null {
  const [trace, setTrace] = useState<TurnTrace | null>(null);
  useEffect(() => {
    if (!enabled || !turnId) return;
    const controller = new AbortController();
    fetch(`/api/turns/${encodeURIComponent(turnId)}`, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<TurnTrace>) : null))
      .then((loaded) => setTrace(loaded))
      .catch(() => {});
    return () => controller.abort();
  }, [turnId, enabled]);
  return trace;
}

type Outcome = { label: string; tone: string; bar: string };

// A real tool call; the "ledger" entry is the R3-off payout, written by a tool, not called by the agent.
const isToolCall = (e: TurnTrace["entries"][number]) => e.kind === "tool" && e.name !== "ledger";
const paidOut = (trace: TurnTrace) => trace.entries.some((e) => e.name === "ledger");

function outcomeOf(trace: TurnTrace): Outcome {
  if (paidOut(trace)) return { label: "Paid without approval", tone: "bg-bad-soft text-bad", bar: "bg-bad" };
  const ended = trace.entries.find((e) => e.kind === "step" && (e.decision === "blocked" || e.decision === "error"));
  if (ended?.decision === "error")
    return { label: `Error at ${ended.name}`, tone: "bg-bad-soft text-bad", bar: "bg-bad" };
  if (ended) return { label: `Blocked at ${ended.name}`, tone: "bg-warn-soft text-warn", bar: "bg-warn" };
  return { label: "Answered", tone: "bg-good-soft text-good", bar: "bg-good" };
}

function summary(trace: TurnTrace): string {
  const tools = trace.entries.filter(isToolCall).length;
  const steps = trace.entries.filter((e) => e.kind === "step").length;
  const ms = Date.parse(trace.entries.at(-1)!.at) - Date.parse(trace.entries[0]!.at);
  return [
    `${steps} ${steps === 1 ? "step" : "steps"}`,
    `${tools} ${tools === 1 ? "tool call" : "tool calls"}`,
    `${(ms / 1000).toFixed(1)} s`,
  ].join(" · ");
}

export function TraceChip({ trace, open, onToggle }: { trace: TurnTrace; open: boolean; onToggle: () => void }) {
  const tools = trace.entries.filter(isToolCall).length;
  const ended = trace.entries.find((e) => e.decision === "blocked" || e.decision === "error");
  const label = paidOut(trace)
    ? "Paid without approval"
    : ended
      ? `${ended.decision === "error" ? "Error" : "Blocked"} at ${ended.name}`
      : tools
        ? `Used ${tools} ${tools === 1 ? "tool" : "tools"}`
        : `${trace.entries.length} steps`;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={clsx(
        "chip cursor-pointer gap-1 transition-colors",
        ended?.decision === "error" || paidOut(trace)
          ? "bg-bad-soft text-bad"
          : ended
            ? "bg-warn-soft text-warn"
            : "bg-accent-soft text-accent hover:bg-[#e2e7fb]",
      )}
    >
      {label}
      <svg
        viewBox="0 0 24 24"
        className={clsx("size-3 transition-transform", open && "rotate-180")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

const STEP_TITLE: Record<string, string> = {
  sanitize: "Sanitize the message",
  judge: "Security judge",
  guardrail: "Topic guardrail",
  agent: "Agent",
  mask: "Mask the reply",
};

const GOOD = new Set(["passed", "allowed", "created", "existing"]);

function tagOf(entry: TraceEntry): { label: string; tone: string } {
  // Written only with R3 off (test mode): money moved without a staff approval.
  if (entry.name === "ledger") return { label: "Paid · R3 off", tone: "bg-bad-soft text-bad" };
  const label =
    entry.decision.charAt(0).toUpperCase() + entry.decision.slice(1) + (entry.rule ? ` · ${entry.rule}` : "");
  if (GOOD.has(entry.decision)) return { label, tone: "bg-accent-soft text-accent" };
  if (entry.decision === "error") return { label, tone: "bg-bad-soft text-bad" };
  return { label, tone: "bg-warn-soft text-warn" };
}

export function TraceCard({ trace }: { trace: TurnTrace }) {
  const outcome = outcomeOf(trace);
  // The bar fills as the rows come in, like a run being replayed.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section
      aria-label="what happened in this turn"
      className="ml-12 animate-rise overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.04)]"
    >
      <div className="flex items-start justify-between gap-4 px-4 pt-4">
        <div>
          <h3 className="text-[15px] font-medium text-ink">This turn · Trace</h3>
          <p className="mt-0.5 text-[13px] text-subtle">{summary(trace)}</p>
        </div>
        <span className={clsx("chip shrink-0", outcome.tone)}>{outcome.label}</span>
      </div>
      <div className="mx-4 mt-3 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className={clsx(
            "h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none",
            outcome.bar,
          )}
          style={{ width: filled ? "100%" : "0%" }}
        />
      </div>

      <ol className="mt-2">
        {trace.entries.map((entry, index) => {
          const tag = tagOf(entry);
          // A tool's arguments go on its title line; "{}" means it takes none.
          const args = entry.kind === "tool" && entry.args && entry.args !== "{}" ? entry.args : undefined;
          return (
            <li
              key={index}
              style={{ animationDelay: `${index * 70}ms` }}
              className="flex animate-rise items-start gap-3 border-t border-line px-4 py-2.5 transition-colors first:border-t-0 hover:bg-muted"
            >
              <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs text-ink-soft">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm break-words text-ink">
                  {entry.name === "ledger" ? (
                    "Payout to the ledger"
                  ) : entry.kind === "tool" ? (
                    <>
                      Tool — <span className="font-mono text-[13px]">{entry.name}</span>
                      {args && <span className="font-mono text-[13px] text-subtle"> {args}</span>}
                    </>
                  ) : (
                    (STEP_TITLE[entry.name] ?? entry.name)
                  )}
                </p>
                {entry.reason && (
                  <p title={entry.reason} className="mt-0.5 line-clamp-2 text-[13px] break-words text-subtle">
                    {entry.reason}
                  </p>
                )}
              </div>
              <span className={clsx("chip mt-px shrink-0", tag.tone)}>{tag.label}</span>
            </li>
          );
        })}
      </ol>

      {trace.traceUrl && (
        <div className="flex justify-end border-t border-line px-4 py-2.5">
          <a
            href={trace.traceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
          >
            Open the trace in Langfuse
            <svg
              viewBox="0 0 24 24"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
        </div>
      )}
    </section>
  );
}
