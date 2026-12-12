import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Chat, type OrderSummary } from "@/components/chat";
import { today } from "@/lib/clock";
import { loadConversation } from "@/lib/conversations";
import { RETURN_WINDOW_DAYS } from "@/lib/policy";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";

// SPEC §4. Customers only. Shows the logged-in customer's stored conversation. The session is read behind
// <Suspense>, so the page streams in at request time.
export default function HomePage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <CustomerChat />
    </Suspense>
  );
}

async function CustomerChat() {
  const user = await currentUser();
  if (!user) {
    return (
      <Notice title="Welcome to CareDesk">
        Choose who you are with the switcher at the top right to start a conversation.
      </Notice>
    );
  }
  if (user.role !== "customer") {
    return (
      <Notice title="The chat is for customers">
        Staff work on the{" "}
        <Link href="/staff" className="text-accent underline underline-offset-4">
          requests
        </Link>{" "}
        page.
      </Notice>
    );
  }

  const s = store();
  // Only the customer's own orders, and only the fields shown on their dashboard: no note, card or address (R1, R7).
  const orders: OrderSummary[] = s.orders
    .filter((order) => order.customerId === user.id)
    .map(({ id, product, status, amount }) => ({ id, product, status, amount }));
  const openRequests = s.requests.filter(
    (request) => request.status === "PENDING_REVIEW" && orders.some((order) => order.id === request.orderId),
  ).length;

  const lines = loadConversation(user.id).map(({ role, text, at }) => ({ role, text, at }));
  // Keyed by user, so a switch never carries one customer's lines into the next customer's chat (R2).
  return (
    <Chat
      key={user.id}
      initialLines={lines}
      firstName={user.name.split(" ")[0]!}
      dateLabel={dateLabel()}
      orders={orders}
      openRequests={openRequests}
      windowDays={RETURN_WINDOW_DAYS}
    />
  );
}

// "Saturday, Dec 12": the shop's "today". The chat adds the time of day once it runs in the browser.
function dateLabel(): string {
  return new Date(`${today()}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="w-full px-5 pt-16 md:px-10">
      <h1 className="text-5xl font-light tracking-tight text-ink md:text-7xl">{title}</h1>
      <p className="mt-6 max-w-md text-lg text-ink-soft">{children}</p>
    </main>
  );
}
