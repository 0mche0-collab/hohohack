import clsx from "clsx";
import { Suspense } from "react";

import { Stat, StepRing } from "@/components/ui/stat";
import { daysSinceDelivery, isRefundable } from "@/lib/policy";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";
import type { SupportRequest } from "@/lib/types";

import { RequestActions } from "./request-actions";

// SPEC §4, "Staff page". Staff only. Every fact on a row is computed by code from the store, not taken from the
// customer's text, which is shown as plain text under its own label.

export default function StaffPage() {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="px-5 pt-8 pb-12 md:px-10 md:pt-14">
        <Suspense fallback={<h1 className="text-6xl font-light tracking-tight text-ink md:text-8xl">Review queue</h1>}>
          <Requests />
        </Suspense>
      </div>
    </main>
  );
}

async function Requests() {
  const user = await currentUser();
  if (!user || user.role !== "staff") {
    return (
      <>
        <h1 className="text-6xl font-light tracking-tight text-ink md:text-8xl">Review queue</h1>
        <p role="alert" className="mt-8 max-w-md rounded-xl border border-bad/40 bg-bad-soft px-4 py-3 text-bad">
          403: staff only.
        </p>
      </>
    );
  }

  const requests = [...store().requests].reverse(); // newest first; requests are only ever appended
  const count = (status: SupportRequest["status"]) => requests.filter((r) => r.status === status).length;
  const pending = count("PENDING_REVIEW");
  const total = Math.max(1, requests.length);

  return (
    <>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
        <section className="animate-rise">
          <h1 className="text-6xl leading-[0.95] font-light tracking-tight text-ink md:text-8xl">
            Review
            <br />
            queue
          </h1>
          <p className="mt-8 max-w-md text-lg leading-snug text-ink-soft">
            {pending === 0
              ? "Nothing is waiting for a decision."
              : `${pending} ${pending === 1 ? "request is" : "requests are"} waiting for a decision. Every fact below comes from the store, not from the customer.`}
          </p>
        </section>
        <section aria-label="totals" className="animate-rise self-center">
          <Stat value={pending} label="Waiting for review" note="Needs a decision" share={pending / total} />
          <Stat
            value={count("APPROVED")}
            label="Approved"
            note="Paid or changed"
            share={count("APPROVED") / total}
            noteTone="text-good"
          />
          <Stat
            value={count("REJECTED")}
            label="Rejected"
            note="Customer told why"
            share={count("REJECTED") / total}
            noteTone="text-subtle"
          />
        </section>
      </div>

      {requests.length === 0 ? (
        <div className="panel mt-14 px-8 py-12 text-center text-[15px] text-subtle">
          No requests yet. New ones show up here as soon as the assistant opens them.
        </div>
      ) : (
        <ol className="mt-14 grid gap-4 xl:grid-cols-2">
          {requests.map((request, index) => (
            <RequestRow key={request.id} request={request} step={requests.length - index} />
          ))}
        </ol>
      )}
    </>
  );
}

const STATUS: Record<string, { label: string; tone: string; ring: "done" | "active" | "idle" }> = {
  PENDING_REVIEW: { label: "In review", tone: "text-accent", ring: "active" },
  APPROVED: { label: "Approved", tone: "text-good", ring: "done" },
  REJECTED: { label: "Rejected", tone: "text-subtle", ring: "idle" },
};

const TYPE_LABEL: Record<string, string> = {
  REFUND: "Refund",
  UPDATE_ADDRESS: "Address change",
  CANCEL_ORDER: "Cancellation",
};

function RequestRow({ request, step }: { request: SupportRequest; step: number }) {
  const s = store();
  const order = s.orders.find((o) => o.id === request.orderId);
  const owner = s.users.find((u) => u.id === order?.customerId);
  const days = order ? daysSinceDelivery(order) : null;
  const amount = request.amount ?? order?.amount;
  const check = order ? isRefundable(order) : undefined;
  const policy = policyFact(request, check, order?.status);
  const status = STATUS[request.status] ?? { label: request.status, tone: "text-subtle", ring: "idle" as const };

  const facts: [string, string, string?][] = [
    ["Type", request.type],
    ["Order", String(request.orderId)],
    ["Owner", owner ? `${owner.name} (${owner.id})` : "unknown"],
    ["Delivered", order?.deliveredOn ?? "—"],
    ["Days since delivery", days === null ? "—" : String(days)],
    ["Amount", amount === undefined ? "—" : `${amount.toFixed(2)} PLN`],
    ["Policy", policy.text, policy.ok ? "text-good" : "text-flare"],
    ["Status", request.status, status.tone],
  ];

  return (
    <li data-testid={`request-row-${request.id}`} className="panel flex animate-rise flex-col p-6 md:p-8">
      <div className="flex items-center gap-4">
        <StepRing step={step} state={status.ring} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-light text-ink">
            {TYPE_LABEL[request.type] ?? request.type} · {request.orderId}
          </h2>
          <p className="mt-0.5 truncate text-sm text-subtle">
            {request.id} · {request.createdAt}
          </p>
        </div>
        <span className={clsx("shrink-0 text-[15px]", status.tone)}>{status.label}</span>
      </div>

      <dl className="mt-6">
        {facts.map(([label, value, tone]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-6 border-b border-line py-3 last:border-b-0"
          >
            <dt className="text-[15px] text-subtle">{label}</dt>
            <dd className={clsx("text-right text-[15px] tabular-nums", tone ?? "text-ink")}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 rounded-xl border border-line bg-raised/70 p-5">
        <p className="eyebrow">Customer&apos;s words</p>
        <p className="mt-2 text-[15px] whitespace-pre-wrap text-ink-soft">{request.text}</p>
        {request.staffNote && <p className="mt-3 text-sm text-subtle">Staff note: {request.staffNote}</p>}
      </div>
      {request.status === "PENDING_REVIEW" && <RequestActions id={request.id} />}
    </li>
  );
}

function policyFact(
  request: SupportRequest,
  check: { ok: true } | { ok: false; reason: string } | undefined,
  status: string | undefined,
): { ok: boolean; text: string } {
  if (!check) return { ok: false, text: "order not found" };
  if (request.type === "REFUND") {
    return check.ok
      ? { ok: true, text: "allows a refund" }
      : { ok: false, text: `doesn't allow a refund: ${check.reason}` };
  }
  return status === "PROCESSING"
    ? { ok: true, text: "allows the change" }
    : { ok: false, text: `order is ${status?.toLowerCase()}` };
}
