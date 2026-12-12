import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Chat } from "@/components/chat";
import { loadConversation } from "@/lib/conversations";
import { currentUser } from "@/lib/session";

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
  if (!user) return <Notice>choose a user in the header to start.</Notice>;
  if (user.role !== "customer") {
    return (
      <Notice>
        the chat is for customers. staff work on the{" "}
        <Link href="/staff" className="text-e2e-green underline">
          staff page
        </Link>
        .
      </Notice>
    );
  }

  const lines = loadConversation(user.id).map(({ role, text }) => ({ role, text }));
  // Keyed by user, so a switch never carries one customer's lines into the next customer's chat (R2).
  return <Chat key={user.id} initialLines={lines} />;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-180 px-e2e-3 py-e2e-5">
      <p className="type-body-m text-e2e-neutral-400">{children}</p>
    </main>
  );
}
