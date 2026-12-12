import Link from "next/link";
import { Suspense } from "react";

import { UserSwitcher } from "@/components/chat";
import { LogoMark } from "@/components/icons";
import { PageTabs } from "@/components/nav";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";

// SPEC §4. The header with the user switcher (test id `user-switcher`). The parts that read the session stream in
// behind <Suspense>, so the rest of the header stays in the static shell.
export function SiteHeader() {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 px-5 pt-5 pb-3 md:px-10 md:pt-8">
      <Link href="/" className="flex items-center gap-3">
        <span className="text-2xl font-medium tracking-tight text-ink">CareDesk</span>
        <span className="flex size-8 items-center justify-center rounded-md border border-line-strong text-ink-soft">
          <LogoMark size={15} />
        </span>
      </Link>

      <div className="order-last flex w-full items-center justify-center gap-6 md:order-none md:w-auto md:flex-1">
        <span className="text-[15px] text-ink-soft max-sm:hidden">Shop support</span>
        <span aria-hidden="true" className="h-5 w-px bg-line-strong max-sm:hidden" />
        <PageTabs />
      </div>

      <div className="ml-auto flex items-center gap-4">
        <span className="flex items-center gap-2 text-[15px] text-ink max-lg:hidden">
          <span className="size-1.5 rounded-full bg-accent" />
          Assistant online
        </span>
        <Suspense fallback={<span className="h-10 w-40 rounded-full border border-line" />}>
          <CurrentUserSwitcher />
        </Suspense>
        <Suspense fallback={<span className="size-10 rounded-full bg-muted" />}>
          <CurrentAvatar />
        </Suspense>
      </div>
    </header>
  );
}

async function CurrentUserSwitcher() {
  const user = await currentUser();
  const users = store().users.map(({ id, name, role }) => ({ id, name, role }));
  return <UserSwitcher users={users} currentId={user?.id ?? null} />;
}

async function CurrentAvatar() {
  const user = await currentUser();
  if (!user) return <span className="size-10 rounded-full border border-line-strong" />;
  const initials = user.name
    .split(/[\s(]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return (
    <span
      title={user.name}
      className="flex size-10 items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#ff9a6b,#ff5b23_45%,#5a1c08)] text-xs font-medium text-white ring-1 ring-line-strong"
    >
      {initials}
    </span>
  );
}
