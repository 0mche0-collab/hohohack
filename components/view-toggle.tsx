"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import type { Role } from "@/lib/types";

// SPEC §4, "View toggle". The two sides of the app in the header: the customer's chat with the agent, and the admin
// panel where staff review requests. Each side needs its own session, so a click logs in as the right user first:
// the staff user for the admin panel, the last customer used (or the first one) for the chat.

const LAST_CUSTOMER = "caredesk:last-customer";

const SIDES = [
  { id: "agent", label: "Customer Support Agent", href: "/" },
  { id: "admin", label: "Admin Panel", href: "/staff" },
] as const;

type Side = (typeof SIDES)[number]["id"];

const isAdminPath = (pathname: string) => pathname.startsWith("/staff") || pathname.startsWith("/eval");

export function ViewToggle({
  current,
  staffId,
  firstCustomerId,
}: {
  current: { id: string; role: Role } | null;
  staffId: string;
  firstCustomerId: string;
}) {
  const pathname = usePathname();
  const active: Side = isAdminPath(pathname) ? "admin" : "agent";
  const [busy, setBusy] = useState(false);

  // Remember the customer, so coming back from the admin panel returns to the same chat.
  useEffect(() => {
    if (current?.role === "customer") localStorage.setItem(LAST_CUSTOMER, current.id);
  }, [current]);

  async function go(side: Side) {
    if (busy) return;
    const target = SIDES.find((s) => s.id === side)!;
    const wantRole: Role = side === "admin" ? "staff" : "customer";
    setBusy(true);
    try {
      if (current?.role !== wantRole) {
        const userId = side === "admin" ? staffId : (localStorage.getItem(LAST_CUSTOMER) ?? firstCustomerId);
        const response = await fetch("/api/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userId }),
        });
        if (!response.ok) throw new Error(`POST /api/login answered ${response.status}`);
      }
      // A full load, so every part of the page that reads the session reads the new one.
      window.location.assign(target.href);
    } catch (error) {
      console.error(error);
      setBusy(false);
    }
  }

  return (
    <div
      role="tablist"
      aria-label="view"
      className="flex items-center gap-0.5 rounded-full border border-line bg-muted/70 p-1 shadow-[inset_0_1px_2px_rgb(0_0_0/0.04)]"
    >
      {SIDES.map((side) => {
        const selected = side.id === active;
        return (
          <button
            key={side.id}
            type="button"
            role="tab"
            aria-selected={selected}
            data-testid={`view-${side.id}`}
            disabled={busy}
            onClick={() =>
              selected && current?.role === (side.id === "admin" ? "staff" : "customer") ? null : go(side.id)
            }
            className={clsx(
              "h-8 cursor-pointer rounded-full px-4 text-sm whitespace-nowrap transition-all disabled:cursor-wait max-sm:px-3 max-sm:text-[13px]",
              selected ? "bg-surface text-ink shadow-[0_1px_4px_rgb(0_0_0/0.08)]" : "text-ink-soft hover:text-ink",
            )}
          >
            {side.label}
          </button>
        );
      })}
    </div>
  );
}
