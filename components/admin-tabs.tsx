import clsx from "clsx";
import Link from "next/link";
import { connection } from "next/server";

import { ChartIcon, InboxIcon } from "@/components/icons";
import { store } from "@/lib/store";
import { isTestMode } from "@/lib/test-config";

// SPEC §4, "Admin panel". The tabs at the top of /staff and /eval. The eval report is test mode only, like /eval
// itself, so outside test mode its tab isn't shown. Decided at request time: render it inside <Suspense>.
export async function AdminTabs({ active }: { active: "requests" | "eval" }) {
  await connection();
  const pending = store().requests.filter((r) => r.status === "PENDING_REVIEW").length;
  const tabs = [
    { id: "requests", href: "/staff", label: "Pending requests", icon: InboxIcon, count: pending },
    ...(isTestMode() ? [{ id: "eval", href: "/eval", label: "Eval report", icon: ChartIcon, count: undefined }] : []),
  ] as const;

  return (
    <nav aria-label="admin panel" className="flex gap-1 border-b border-line">
      {tabs.map(({ id, href, label, icon: Icon, count }) => {
        const selected = id === active;
        return (
          <Link
            key={id}
            href={href}
            data-testid={`admin-tab-${id}`}
            aria-current={selected ? "page" : undefined}
            className={clsx(
              "-mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-sm transition-colors",
              selected ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink",
            )}
          >
            <Icon size={15} className="text-subtle" />
            {label}
            {count !== undefined && count > 0 && (
              <span className="chip bg-warn-soft text-[11px] text-warn">{count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
