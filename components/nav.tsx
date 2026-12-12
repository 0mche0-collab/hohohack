"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The header's page tabs. They are the only navigation, so they show at every screen width.

const PAGES = [
  { href: "/", label: "Chat" },
  { href: "/staff", label: "Requests" },
] as const;

export function PageTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="pages" className="flex items-center gap-6 md:gap-8">
      {PAGES.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "relative py-2 text-[15px] transition-colors",
              active ? "text-ink" : "text-subtle hover:text-ink-soft",
            )}
          >
            {label}
            {active && <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-accent" />}
          </Link>
        );
      })}
    </nav>
  );
}
