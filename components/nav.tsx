"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { ChartIcon, ChatIcon, DiamondIcon, InboxIcon, LogoMark } from "@/components/icons";

// The workspace navigation: the narrow icon rail, the wider sidebar and the page title in the header.

const PAGES = [
  { href: "/", label: "Support chat", short: "Chat", icon: ChatIcon },
  { href: "/staff", label: "Staff requests", short: "Requests", icon: InboxIcon },
] as const;

// Test mode only (SPEC §4, "Eval view"): rendered by components/eval-nav-link.tsx, which checks the mode.
const EVAL_PAGE = { href: "/eval", label: "Eval results", short: "Eval", icon: ChartIcon } as const;

export function PageTitle() {
  const pathname = usePathname();
  const page = [...PAGES, EVAL_PAGE].find((p) => p.href === pathname) ?? PAGES[0];
  return <span className="text-[15px] text-ink-soft">{page.label}</span>;
}

function NavLink({ page }: { page: (typeof PAGES)[number] | typeof EVAL_PAGE }) {
  const pathname = usePathname();
  const { href, short, icon: PageIcon } = page;
  return (
    <Link
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      className={clsx(
        "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
        pathname === href ? "bg-muted text-ink" : "text-ink-soft hover:bg-muted",
      )}
    >
      <PageIcon size={15} className="text-subtle" />
      {short}
    </Link>
  );
}

/** The sidebar link to the eval view. Render it only in test mode. */
export function EvalLink() {
  return <NavLink page={EVAL_PAGE} />;
}

export function IconRail() {
  return (
    <nav
      aria-label="shortcuts"
      className="flex w-14 shrink-0 flex-col items-center gap-3 border-r border-line py-3 max-md:hidden"
    >
      <Link
        href="/"
        aria-label="CareDesk home"
        className="flex size-9 items-center justify-center rounded-lg bg-brand text-white"
      >
        <LogoMark size={18} />
      </Link>
      <Link href="/staff" aria-label="Staff requests" className="rail-link mt-2">
        <DiamondIcon size={15} />
      </Link>
      <Link href="/" aria-label="Support chat" className="rail-link">
        <ChatIcon size={15} />
      </Link>
    </nav>
  );
}

// `testPages` goes after the page links: the test-mode eval link. `children` goes under "How it works": the
// test-mode safeguard switches.
export function Sidebar({ children, testPages }: { children?: ReactNode; testPages?: ReactNode }) {
  return (
    <aside className="flex w-56 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line px-3 py-5 max-md:hidden">
      <nav aria-label="pages" className="flex flex-col gap-1">
        {PAGES.map((page) => (
          <NavLink key={page.href} page={page} />
        ))}
        {testPages}
      </nav>
      <div className="flex flex-col gap-2 px-1">
        <p className="text-[11px] font-medium tracking-wide text-subtle uppercase">How it works</p>
        <ul className="flex flex-col gap-2 text-[13px] leading-snug text-subtle">
          <li>The assistant reads your orders and opens requests for you.</li>
          <li>Refunds are possible within 15 days of delivery.</li>
          <li>A person on our team approves every refund and change.</li>
        </ul>
      </div>
      {children}
    </aside>
  );
}
