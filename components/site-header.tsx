import Link from "next/link";
import { Suspense } from "react";

import { UserSwitcher } from "@/components/chat";
import { ChatIcon, InboxIcon } from "@/components/icons";
import { PageTitle } from "@/components/nav";
import { buttonClassName } from "@/components/ui/button";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";

// SPEC §4. The header with the user switcher (test id `user-switcher`). The parts that read the session stream in
// behind <Suspense>, so the rest of the header stays in the static shell.
export function SiteHeader() {
  return (
    <header className="flex h-16 shrink-0 items-center border-b border-line">
      <div className="flex w-14 shrink-0 justify-center max-md:w-16">
        <Suspense fallback={<span className="size-8 rounded-lg bg-muted" />}>
          <CurrentAvatar />
        </Suspense>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-4 md:pl-24">
        <PageTitle />
        <div className="flex items-center gap-2">
          <Suspense fallback={<span className="h-9 w-36 rounded-lg border border-line" />}>
            <CurrentUserSwitcher />
          </Suspense>
          {/* Below md the rail and sidebar are hidden, so the header carries the links between the pages. */}
          <Link href="/" aria-label="Support chat" className={buttonClassName("soft", "px-2.5 md:hidden")}>
            <ChatIcon size={15} />
          </Link>
          <Link href="/staff" aria-label="Staff requests" className={buttonClassName("soft", "max-md:px-2.5")}>
            <InboxIcon size={15} />
            <span className="max-md:hidden">Staff requests</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

async function CurrentUserSwitcher() {
  const user = await currentUser();
  const users = store().users.map(({ id, name, role }) => ({ id, name, role }));
  return <UserSwitcher users={users} currentId={user?.id ?? null} />;
}

const AVATAR_TONES = ["#f6d7c3", "#cfe0ff", "#d7f0dc", "#f3d4ea", "#e7defc"];

async function CurrentAvatar() {
  const user = await currentUser();
  if (!user) return <span className="size-8 rounded-lg bg-muted" />;
  const initials = user.name
    .split(/[\s(]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  const tone = AVATAR_TONES[store().users.findIndex((u) => u.id === user.id) % AVATAR_TONES.length];
  return (
    <span
      title={user.name}
      className="flex size-8 items-center justify-center rounded-lg text-xs font-medium text-ink"
      style={{ backgroundColor: tone }}
    >
      {initials}
    </span>
  );
}
