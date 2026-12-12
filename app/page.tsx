import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Chat } from "@/components/chat";
import { today } from "@/lib/clock";
import { loadConversation } from "@/lib/conversations";
import { currentUser } from "@/lib/session";
import { isTestMode } from "@/lib/test-config";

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
        <Link href="/staff" className="text-accent underline underline-offset-2">
          staff requests
        </Link>{" "}
        page.
      </Notice>
    );
  }

  const lines = loadConversation(user.id).map(({ role, text, at, turnId }) => ({ role, text, at, turnId }));
  // Keyed by user, so a switch never carries one customer's lines into the next customer's chat (R2).
  return (
    <Chat
      key={user.id}
      initialLines={lines}
      firstName={user.name.split(" ")[0]!}
      dateLabel={dateLabel()}
      showTrace={isTestMode()}
    />
  );
}

// "Saturday, Dec 12": the shop's "today". The chat adds the time of day once it runs in the browser.
function dateLabel(): string {
  const day = new Date(`${today()}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return day;
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[600px] px-5 pt-14">
      <h1 className="text-2xl text-ink">{title}</h1>
      <p className="mt-2 text-[15px] text-subtle">{children}</p>
    </main>
  );
}
