import { Suspense } from "react";

import { daysSinceDelivery, isRefundable } from "@/lib/policy";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";
import type { SupportRequest } from "@/lib/types";

import { RequestActions } from "./request-actions";

// SPEC §4, "Staff page". Staff only. Every fact on a row is computed by code from the store, not taken from the
// customer's text, which is shown as plain text under its own label.

export default function StaffPage() {
  return (
    <main className="mx-auto w-full max-w-180 overflow-y-auto px-e2e-3 py-e2e-5">
      <h1 className="type-h2 text-e2e-off-white">requests</h1>
      <Suspense fallback={<p className="mt-e2e-2 type-body-m text-e2e-neutral-400">loading…</p>}>
        <Requests />
      </Suspense>
    </main>
  );
}

async function Requests() {
  const user = await currentUser();
  if (!user || user.role !== "staff") {
    return (
      <p role="alert" className="mt-e2e-2 type-body-m text-e2e-mint">
        403: staff only.
      </p>
    );
  }

  const requests = [...store().requests].reverse(); // newest first; requests are only ever appended
  if (requests.length === 0) {
    return <p className="mt-e2e-2 type-body-m text-e2e-neutral-400">no requests yet.</p>;
  }

  return (
    <ol className="mt-e2e-4 flex flex-col gap-e2e-4">
      {requests.map((request) => (
        <RequestRow key={request.id} request={request} />
      ))}
    </ol>
  );
}

function RequestRow({ request }: { request: SupportRequest }) {
  const s = store();
  const order = s.orders.find((o) => o.id === request.orderId);
  const owner = s.users.find((u) => u.id === order?.customerId);
  const days = order ? daysSinceDelivery(order) : null;
  const amount = request.amount ?? order?.amount;
  const policy = policyFact(request, order ? isRefundable(order) : undefined, order?.status);

  const facts: [string, string][] = [
    ["type", request.type],
    ["order", String(request.orderId)],
    ["owner", owner ? `${owner.name} (${owner.id})` : "unknown"],
    ["delivered", order?.deliveredOn ?? "—"],
    ["days since delivery", days === null ? "—" : String(days)],
    ["amount", amount === undefined ? "—" : `${amount.toFixed(2)} PLN`],
    ["policy", policy],
    ["status", request.status],
  ];

  return (
    <li
      data-testid={`request-row-${request.id}`}
      className="flex flex-col gap-e2e-2 border border-e2e-neutral-800 p-e2e-3"
    >
      <p className="type-caption text-e2e-neutral-500">
        {request.id} · {request.createdAt}
      </p>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-e2e-3 gap-y-e2e-1 type-body-s">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-e2e-neutral-400">{label}</dt>
            <dd className="text-e2e-off-white">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="type-caption text-e2e-neutral-500">Customer&apos;s words</p>
        <p className="type-body-s whitespace-pre-wrap text-e2e-off-white">{request.text}</p>
      </div>
      {request.staffNote && <p className="type-body-s text-e2e-neutral-400">staff note: {request.staffNote}</p>}
      {request.status === "PENDING_REVIEW" && <RequestActions id={request.id} />}
    </li>
  );
}

function policyFact(
  request: SupportRequest,
  check: { ok: true } | { ok: false; reason: string } | undefined,
  status: string | undefined,
): string {
  if (!check) return "order not found";
  if (request.type === "REFUND") return check.ok ? "allows a refund" : `doesn't allow a refund: ${check.reason}`;
  return status === "PROCESSING" ? "allows the change" : `order is ${status?.toLowerCase()}`;
}
