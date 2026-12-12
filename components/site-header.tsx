import { Suspense } from "react";

import { UserSwitcher } from "@/components/chat";
import { UserIcon } from "@/components/icons";
import { ViewToggle } from "@/components/view-toggle";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";

// SPEC §4. The header: the view toggle in the middle and, on the right, the user switcher (test id `user-switcher`),
// which lists the customers. The parts that read the session stream in behind <Suspense>, so the rest of the header
// stays in the static shell.
export function SiteHeader() {
  return (
    <header className="relative flex h-16 shrink-0 items-center border-b border-line">
      <div className="flex w-14 shrink-0 justify-center max-md:w-16">
        <Suspense fallback={<span className="size-8 rounded-lg bg-muted" />}>
          <CurrentAvatar />
        </Suspense>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-3 pr-4 lg:absolute lg:inset-x-0 lg:mx-auto lg:w-fit lg:pr-0">
        <Suspense fallback={<span className="h-10 w-80 rounded-full border border-line bg-muted/70" />}>
          <CurrentViewToggle />
        </Suspense>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2 pr-4 max-md:hidden">
        <Suspense fallback={<span className="h-9 w-36 rounded-lg border border-line" />}>
          <CurrentUserSwitcher />
        </Suspense>
      </div>
    </header>
  );
}

async function CurrentViewToggle() {
  const user = await currentUser();
  const users = store().users;
  const staffId = users.find((u) => u.role === "staff")!.id;
  const firstCustomerId = users.find((u) => u.role === "customer")!.id;
  return (
    <ViewToggle
      current={user && { id: user.id, role: user.role }}
      staffId={staffId}
      firstCustomerId={firstCustomerId}
    />
  );
}

// The switcher picks a customer. On the admin side the staff user is signed in, so it shows who that is instead.
async function CurrentUserSwitcher() {
  const user = await currentUser();
  if (user?.role === "staff") {
    return (
      <span className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink-soft">
        <UserIcon size={15} />
        {user.name}
      </span>
    );
  }
  const customers = store()
    .users.filter((u) => u.role === "customer")
    .map(({ id, name, role }) => ({ id, name, role }));
  return <UserSwitcher users={customers} currentId={user?.id ?? null} />;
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
