import clsx from "clsx";
import { Suspense } from "react";

import { AdminTabs } from "@/components/admin-tabs";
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
      <div className="mx-auto w-full max-w-[640px] px-5 pt-6 pb-16">
        <Suspense fallback={<div className="h-10 border-b border-line" />}>
          <AdminTabs active="requests" />
        </Suspense>
        <p className="mt-8 text-[15px] text-subtle">Review queue</p>
        <h1 className="mt-1 text-2xl text-ink">Requests</h1>
        <Suspense fallback={<p className="mt-6 text-[15px] text-subtle">Loading…</p>}>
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
      <p role="alert" className="mt-6 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">
        403: staff only.
      </p>
    );
  }

  const requests = [...store().requests].reverse(); // newest first; requests are only ever appended
  if (requests.length === 0) {
    return (
      <div className="mt-6 flex items-center justify-center rounded-xl bg-muted px-6 py-10 text-sm text-subtle">
        No requests yet. New ones show up here as soon as the assistant opens them.
      </div>
    );
  }

  const pending = requests.filter((r) => r.status === "PENDING_REVIEW").length;
  return (
    <>
      <p className="mt-2 text-sm text-subtle">
        {pending} waiting for review · {requests.length} in total
      </p>
      <ol className="mt-6 flex flex-col gap-4">
        {requests.map((request) => (
          <RequestRow key={request.id} request={request} />
        ))}
      </ol>
    </>
  );
}

const STATUS: Record<string, { label: string; tone: string; bar: string }> = {
  PENDING_REVIEW: { label: "Pending review", tone: "bg-warn-soft text-warn", bar: "w-1/2 bg-warn" },
  APPROVED: { label: "Approved", tone: "bg-good-soft text-good", bar: "w-full bg-good" },
  REJECTED: { label: "Rejected", tone: "bg-bad-soft text-bad", bar: "w-full bg-bad" },
};

const TYPE_LABEL: Record<string, string> = {
  REFUND: "Refund",
  UPDATE_ADDRESS: "Address change",
  CANCEL_ORDER: "Cancellation",
};

function RequestRow({ request }: { request: SupportRequest }) {
  const s = store();
  const order = s.orders.find((o) => o.id === request.orderId);
  const owner = s.users.find((u) => u.id === order?.customerId);
  const days = order ? daysSinceDelivery(order) : null;
  const amount = request.amount ?? order?.amount;
  const check = order ? isRefundable(order) : undefined;
  const policy = policyFact(request, check, order?.status);
  const status = STATUS[request.status] ?? { label: request.status, tone: "bg-muted text-subtle", bar: "w-0" };

  const facts: [string, string, string?][] = [
    ["Type", request.type, "bg-accent-soft text-accent"],
    ["Order", String(request.orderId)],
    ["Owner", owner ? `${owner.name} (${owner.id})` : "unknown"],
    ["Delivered", order?.deliveredOn ?? "—"],
    ["Days since delivery", days === null ? "—" : String(days)],
    ["Amount", amount === undefined ? "—" : `${amount.toFixed(2)} PLN`],
    ["Policy", policy.text, policy.ok ? "bg-good-soft text-good" : "bg-bad-soft text-bad"],
    ["Status", request.status],
  ];

  return (
    <li
      data-testid={`request-row-${request.id}`}
      className="animate-rise overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.03)]"
    >
      <div className="flex items-start justify-between gap-4 px-5 pt-4">
        <div>
          <h2 className="text-[17px] text-ink">
            {TYPE_LABEL[request.type] ?? request.type} · Order {request.orderId}
          </h2>
          <p className="mt-0.5 text-[13px] text-subtle">
            {request.id} · {request.createdAt}
          </p>
        </div>
        <span className={clsx("chip shrink-0", status.tone)}>{status.label}</span>
      </div>
      <div className="mx-5 mt-4 h-1 rounded-full bg-muted">
        <div className={clsx("h-full rounded-full", status.bar)} />
      </div>

      <dl className="mt-3">
        {facts.map(([label, value, chip], index) => (
          <div key={label} className="flex items-center gap-3 border-b border-line px-5 py-2.5 last:border-b-0">
            <dt className="flex flex-1 items-center gap-3 text-sm text-ink-soft">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs text-subtle">
                {index + 1}
              </span>
              {label}
            </dt>
            <dd className={clsx("text-right text-sm text-ink", chip && clsx("chip", chip))}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-line bg-[#fafafa] px-5 py-4">
        <p className="text-[11px] font-medium tracking-wide text-subtle uppercase">Customer&apos;s words</p>
        <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{request.text}</p>
        {request.staffNote && <p className="mt-3 text-sm text-subtle">Staff note: {request.staffNote}</p>}
        {request.status === "PENDING_REVIEW" && <RequestActions id={request.id} />}
      </div>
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
