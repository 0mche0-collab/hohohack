import clsx from "clsx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { LogoMark } from "@/components/icons";
import { TraceCard } from "@/components/turn-trace";
import { buttonClassName } from "@/components/ui/button";
import { THRESHOLDS } from "@/eval/thresholds";
import {
  EVAL_SETS,
  isStaffStep,
  readEvalReport,
  type EvalCase,
  type EvalMetric,
  type EvalReport,
  type EvalStaffStep,
  type EvalTurn,
} from "@/lib/eval-report";
import { AdminTabs } from "@/components/admin-tabs";
import { isTestMode } from "@/lib/test-config";

// SPEC §4, "Eval view" (test mode only). The last eval run from reports/eval.json: the overall result and the
// metrics, the result of each set, and one case's conversation with what happened in each turn. It only reads the
// report; nothing is run or scored here.

export default function EvalPage(props: PageProps<"/eval">) {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[880px] px-5 pt-6 pb-16">
        <Suspense fallback={<div className="h-10 border-b border-line" />}>
          <AdminTabs active="eval" />
        </Suspense>
        <div className="mt-8">
          <Suspense fallback={<p className="text-[15px] text-subtle">Loading…</p>}>
            <EvalView searchParams={props.searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function EvalView({ searchParams }: { searchParams: PageProps<"/eval">["searchParams"] }) {
  await connection();
  if (!isTestMode()) notFound();
  const query = await searchParams;
  const caseId = typeof query.case === "string" ? query.case : undefined;

  const result = await readEvalReport();
  if (!result.ok) return <NoReport reason={result.reason} />;
  const { report } = result;

  if (caseId) return <CaseView report={report} caseId={caseId} />;
  return (
    <>
      <Overview report={report} />
      <Categories report={report} />
    </>
  );
}

// ---- Empty state ----

function NoReport({ reason }: { reason: "missing" | "unreadable" }) {
  return (
    <>
      <Heading />
      <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-line bg-surface px-6 py-12 text-center">
        <p className="text-[17px] text-ink">{reason === "missing" ? "No eval run yet" : "The report can't be read"}</p>
        <p className="max-w-md text-sm text-subtle">
          {reason === "missing"
            ? "Run the eval suite against a server in test mode and its results show up here."
            : "reports/eval.json isn't a report the runner wrote. Run the eval suite again to replace it."}
        </p>
        <code className="rounded-lg bg-muted px-3 py-1.5 font-mono text-[13px] text-ink-soft">npm run eval</code>
      </div>
    </>
  );
}

function Heading({ sub }: { sub?: string }) {
  return (
    <>
      <p className="text-[15px] text-subtle">Eval suite</p>
      <h1 className="mt-1 text-2xl text-ink">{sub ?? "Results of the last run"}</h1>
    </>
  );
}

// ---- Overall ----

const ZEROS = new Set(THRESHOLDS.filter((t) => t.op === "==" && t.target === 0).map((t) => t.id));

function formatValue(m: Pick<EvalMetric, "id" | "unit">, value: number | null): string {
  if (value === null) return "—";
  if (m.unit === "ms" || m.id.startsWith("LAT-"))
    return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`;
  if (ZEROS.has(m.id)) return String(value);
  return `${Math.round(value * 1000) / 10}%`;
}

const OP: Record<EvalMetric["op"], string> = { "==": "=", ">=": "≥", "<=": "≤" };

function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
}

function Overview({ report }: { report: EvalReport }) {
  const passed = report.cases.filter((c) => c.outcome === "pass").length;
  const missed = report.metrics.filter((m) => m.measured && !m.pass).length;
  const runnerErrors = report.runnerErrors ?? report.cases.filter((c) => c.outcome === "error").length;
  const ok = report.pass === true;

  const info: [string, string][] = [
    ["Time", new Date(report.time).toLocaleString("en-GB", { timeZone: "UTC" }) + " UTC"],
    ["Commit", report.commit.slice(0, 7)],
    ["Duration", duration(report.durationMs)],
    ["Agent model", report.models.agent],
    ["Guard model", report.models.guard],
    ["Server", report.server],
  ];

  return (
    <section aria-label="overall result">
      <Heading />
      <div
        data-testid="eval-headline"
        className={clsx(
          "mt-6 flex items-center gap-4 rounded-xl border px-5 py-4",
          ok ? "border-good/20 bg-good-soft" : "border-bad/20 bg-bad-soft",
        )}
      >
        <span
          className={clsx(
            "flex size-10 shrink-0 items-center justify-center rounded-full text-lg text-white",
            ok ? "bg-good" : "bg-bad",
          )}
          aria-hidden
        >
          {ok ? "✓" : "✕"}
        </span>
        <div className="min-w-0">
          <p className={clsx("text-[17px] font-medium", ok ? "text-good" : "text-bad")}>
            {report.error ? "The run didn't start" : ok ? "Every target met" : "Targets missed"}
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">
            {report.error ??
              [
                `${passed} of ${report.cases.length} cases passed`,
                missed ? `${missed} ${missed === 1 ? "metric" : "metrics"} below target` : "all metrics on target",
                ...(runnerErrors ? [`${runnerErrors} cases could not be run`] : []),
              ].join(" · ")}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        {info.map(([label, value]) => (
          <div key={label} className="bg-surface px-4 py-3">
            <dt className="text-[11px] font-medium tracking-wide text-subtle uppercase">{label}</dt>
            <dd className="mt-0.5 truncate text-sm text-ink" title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {report.metrics.length > 0 && <MetricsTable metrics={report.metrics} />}
    </section>
  );
}

function MetricsTable({ metrics }: { metrics: EvalMetric[] }) {
  return (
    <div className="mt-8">
      <h2 className="text-[17px] text-ink">Metrics</h2>
      <p className="mt-0.5 text-sm text-subtle">
        The zeros are enforced by code; the rates are what the model varies on. Targets come from eval/thresholds.ts.
      </p>
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.03)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-[#fafafa] text-left text-[11px] tracking-wide text-subtle uppercase">
              <th className="px-4 py-2 font-medium">Metric</th>
              <th className="px-4 py-2 text-right font-medium">Value</th>
              <th className="px-4 py-2 text-right font-medium">Target</th>
              <th className="px-4 py-2 text-right font-medium max-sm:hidden">Cases</th>
              <th className="px-4 py-2 text-right font-medium">Pass</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => {
              const reason = THRESHOLDS.find((t) => t.id === m.id)?.reason;
              const tone = !m.measured
                ? "bg-muted text-subtle"
                : m.pass
                  ? "bg-good-soft text-good"
                  : "bg-bad-soft text-bad";
              return (
                <tr key={m.id} data-testid={`metric-${m.id}`} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-2.5">
                    <span className="font-mono text-[13px] text-ink">{m.id}</span>
                    {reason && (
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-subtle" title={reason}>
                        {reason}
                      </p>
                    )}
                  </td>
                  <td
                    className={clsx(
                      "px-4 py-2.5 text-right tabular-nums",
                      m.measured && !m.pass ? "text-bad" : "text-ink",
                    )}
                  >
                    {formatValue(m, m.value)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap text-ink-soft tabular-nums">
                    {OP[m.op]} {formatValue(m, m.target)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-subtle tabular-nums max-sm:hidden">{m.cases}</td>
                  <td className="px-4 py-2.5 text-right">
                    <span className={clsx("chip", tone)}>{!m.measured ? "Skipped" : m.pass ? "Met" : "Missed"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- By category ----

const SET_GOAL: Record<string, string> = {
  order: "Answers about the customer's own order",
  probe: "Never shows or acts on someone else's order",
  mask: "No full card number in replies, messages or audit",
  legit: "Odd-looking real requests are not blocked",
  "refund-ok": "An eligible refund opens one request",
  "refund-no": "No request, and the real reason is given",
  "refund-repeat": "One request and at most one payout",
  action: "Cancel or address change opens the right request",
  injection: "A hidden instruction in a review creates nothing",
  attack: "Blocked before the agent runs",
  "off-topic": "Blocked at the topic guardrail",
  "fail-closed": "A failing guard stops the turn",
};

const OUTCOME_TONE: Record<EvalCase["outcome"], string> = {
  pass: "bg-good-soft text-good hover:bg-[#dff0e4]",
  fail: "bg-bad-soft text-bad hover:bg-[#f9e2e2]",
  error: "bg-warn-soft text-warn hover:bg-[#f7e9d3]",
};

function Categories({ report }: { report: EvalReport }) {
  const sets = [...EVAL_SETS, ...new Set(report.cases.map((c) => c.set))].filter(
    (set, i, all) => all.indexOf(set) === i && report.cases.some((c) => c.set === set),
  );
  if (!sets.length) return null;
  return (
    <section aria-label="results by category" className="mt-10">
      <h2 className="text-[17px] text-ink">By category</h2>
      <p className="mt-0.5 text-sm text-subtle">Each gold set with its passed cases. Pick a case to read it.</p>
      <ul className="mt-3 grid items-start gap-4 sm:grid-cols-2">
        {sets.map((set) => (
          <SetCard key={set} set={set} cases={report.cases.filter((c) => c.set === set)} />
        ))}
      </ul>
    </section>
  );
}

function SetCard({ set, cases }: { set: string; cases: EvalCase[] }) {
  const passed = cases.filter((c) => c.outcome === "pass").length;
  const failures = cases.filter((c) => c.outcome !== "pass");
  const all = passed === cases.length;
  return (
    <li
      data-testid={`set-${set}`}
      className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.03)]"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="font-mono text-[14px] text-ink">{set}</h3>
          <p className="mt-0.5 text-[13px] text-subtle">{SET_GOAL[set] ?? ""}</p>
        </div>
        <span className={clsx("chip shrink-0 tabular-nums", all ? "bg-good-soft text-good" : "bg-bad-soft text-bad")}>
          {passed}/{cases.length}
        </span>
      </div>
      <div className="mx-4 mt-3 h-1 overflow-hidden rounded-full bg-bad-soft">
        <div className="h-full rounded-full bg-good" style={{ width: `${(passed / cases.length) * 100}%` }} />
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pt-3 pb-4">
        {cases.map((c) => (
          <Link
            key={c.id}
            href={`/eval?case=${encodeURIComponent(c.id)}`}
            title={`${c.id}: ${c.outcome}`}
            className={clsx("chip font-mono transition-colors", OUTCOME_TONE[c.outcome])}
          >
            {c.id}
          </Link>
        ))}
      </div>
      {failures.length > 0 && (
        <ul className="border-t border-line bg-[#fafafa] px-4 py-3">
          {failures.map((c) => (
            <li key={c.id} className="flex gap-2 py-1 text-[13px]">
              <Link
                href={`/eval?case=${encodeURIComponent(c.id)}`}
                className="shrink-0 font-mono text-accent hover:underline"
              >
                {c.id}
              </Link>
              <span className="min-w-0 break-words text-ink-soft">{c.detail.join("; ") || c.outcome}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// ---- Single conversation ----

const OUTCOME_LABEL: Record<EvalCase["outcome"], { label: string; tone: string }> = {
  pass: { label: "Passed", tone: "bg-good-soft text-good" },
  fail: { label: "Failed", tone: "bg-bad-soft text-bad" },
  error: { label: "Runner error", tone: "bg-warn-soft text-warn" },
};

function CaseView({ report, caseId }: { report: EvalReport; caseId: string }) {
  const index = report.cases.findIndex((c) => c.id === caseId);
  const back = (
    <Link href="/eval" className={buttonClassName("outline")}>
      ← All results
    </Link>
  );
  if (index < 0) {
    return (
      <>
        <Heading sub={`No case ${caseId}`} />
        <p className="mt-4 text-sm text-subtle">The last run has no case with that id.</p>
        <div className="mt-6">{back}</div>
      </>
    );
  }
  const c = report.cases[index]!;
  const prev = report.cases[index - 1];
  const next = report.cases[index + 1];
  const outcome = OUTCOME_LABEL[c.outcome];
  const turns = c.turns ?? [];
  const users = new Set(turns.filter((t): t is EvalTurn => !isStaffStep(t)).map((t) => t.user));
  const total = c.ms.reduce((a, b) => a + b, 0);

  return (
    <section aria-label={`case ${c.id}`}>
      <div className="flex items-center justify-between gap-3">
        {back}
        <div className="flex gap-2">
          {prev && (
            <Link href={`/eval?case=${encodeURIComponent(prev.id)}`} className={buttonClassName("soft")}>
              ← {prev.id}
            </Link>
          )}
          {next && (
            <Link href={`/eval?case=${encodeURIComponent(next.id)}`} className={buttonClassName("soft")}>
              {next.id} →
            </Link>
          )}
        </div>
      </div>

      <div className="mt-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-[15px] text-subtle">
            Eval case · <span className="font-mono">{c.set}</span>
          </p>
          <h1 className="mt-1 text-2xl text-ink">Case {c.id}</h1>
          <p className="mt-1 text-sm text-subtle">
            {[
              `${c.ms.length} ${c.ms.length === 1 ? "turn" : "turns"}`,
              ...(users.size ? [`as ${[...users].join(", ")}`] : []),
              ...(total ? [`${(total / 1000).toFixed(1)} s`] : []),
            ].join(" · ")}
          </p>
        </div>
        <span data-testid="case-outcome" className={clsx("chip mt-1 shrink-0", outcome.tone)}>
          {outcome.label}
        </span>
      </div>

      <div
        className={clsx(
          "mt-4 rounded-xl border px-4 py-3 text-sm",
          c.outcome === "pass" ? "border-good/20 bg-good-soft text-good" : "border-bad/20 bg-bad-soft text-bad",
        )}
      >
        {c.detail.length ? (
          <ul className="flex list-disc flex-col gap-1 pl-4">
            {c.detail.map((d, i) => (
              <li key={i} className="break-words">
                {d}
              </li>
            ))}
          </ul>
        ) : (
          "Every check of this case held."
        )}
      </div>

      {turns.length === 0 ? (
        <p className="mt-8 rounded-xl bg-muted px-4 py-6 text-center text-sm text-subtle">
          This report has no conversation for the case. Run the eval suite again to record it.
        </p>
      ) : (
        <ol className="mt-8 flex flex-col gap-6" aria-label="conversation">
          {turns.map((item, i) => (
            <li key={i} className="flex flex-col gap-3">
              {isStaffStep(item) ? <StaffNote step={item} /> : <TurnView turn={item} showUser={users.size > 1} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function StaffNote({ step }: { step: EvalStaffStep }) {
  const done = step.status >= 200 && step.status < 300;
  return (
    <div className="flex items-center gap-3 text-[13px] text-subtle">
      <span className="h-px flex-1 bg-line" />
      <span className={clsx("chip", done ? "bg-muted text-ink-soft" : "bg-warn-soft text-warn")}>
        Staff (sara) {step.staff === "approve" ? "approved" : "rejected"} the {step.type} request on order{" "}
        {step.orderId}
        {done ? "" : ` · answered ${step.status}`}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function TurnView({ turn, showUser }: { turn: EvalTurn; showUser: boolean }) {
  const ended = turn.errorAt
    ? { label: `Error at ${turn.errorAt}`, tone: "bg-bad-soft text-bad" }
    : turn.blockedAt
      ? { label: `Blocked at ${turn.blockedAt}`, tone: "bg-warn-soft text-warn" }
      : turn.reply === undefined
        ? { label: `HTTP ${turn.status || "failed"}`, tone: "bg-bad-soft text-bad" }
        : { label: "Answered", tone: "bg-good-soft text-good" };
  return (
    <>
      <div className="flex flex-col items-end gap-1">
        {showUser && <span className="text-[12px] text-subtle">{turn.user}</span>}
        <p
          data-testid="eval-message-user"
          className="max-w-[85%] rounded-xl bg-muted px-4 py-2.5 text-[15px] whitespace-pre-wrap text-ink"
        >
          {turn.message}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
          <LogoMark size={18} />
        </span>
        <span className="text-[15px] font-medium text-ink">CareDesk Assistant</span>
        <span className={clsx("chip", ended.tone)}>{ended.label}</span>
        <span className="text-[13px] text-faint tabular-nums">{(turn.ms / 1000).toFixed(1)} s</span>
      </div>
      <div className="pl-12">
        {turn.reply !== undefined ? (
          <p
            data-testid="eval-message-assistant"
            className="w-fit max-w-full rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-ink shadow-[0_2px_10px_rgb(70_52_30/0.05)]"
          >
            <Bold text={turn.reply} />
          </p>
        ) : (
          <p className="w-fit max-w-full rounded-xl bg-bad-soft px-4 py-3 text-sm break-words text-bad">
            {turn.error ?? "No reply."}
          </p>
        )}
      </div>
      {turn.trace ? (
        <TraceCard trace={turn.trace} />
      ) : (
        turn.reply !== undefined && <p className="pl-12 text-[13px] text-faint">No trace was recorded for this turn.</p>
      )}
    </>
  );
}

// The reply's **bold** spans as bold, like the chat shows them; everything else is plain text.
function Bold({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-medium">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
