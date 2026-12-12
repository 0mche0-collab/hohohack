import Link from "next/link";
import type { ReactNode } from "react";

import { LogoMark } from "@/components/icons";

// The workspace frame: the narrow icon rail and the wider sidebar. Moving between the chat and the admin panel is
// the view toggle in the header (components/view-toggle.tsx); inside the admin panel, its tabs.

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
    </nav>
  );
}

// `children` goes under "How it works": the test-mode safeguard switches.
export function Sidebar({ children }: { children?: ReactNode }) {
  return (
    <aside className="flex w-56 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line px-3 py-5 max-md:hidden">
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
