import Link from "next/link";
import { Suspense } from "react";

import { UserSwitcher } from "@/components/chat";
import { currentUser } from "@/lib/session";
import { store } from "@/lib/store";

// SPEC §4. The header with the user switcher (test id `user-switcher`). The switcher reads the session, so it
// streams in behind <Suspense> and the rest of the header stays in the static shell.
export function SiteHeader() {
  const link =
    "type-caption text-e2e-off-white hover:text-e2e-green focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-e2e-green";
  return (
    <header className="border-b border-e2e-neutral-800">
      <div className="mx-auto flex h-e2e-8 w-full max-w-312 items-center justify-between gap-e2e-3 px-e2e-3 md:px-e2e-6">
        <Link href="/" className={link}>
          caredesk
        </Link>
        <div className="flex items-center gap-e2e-3">
          <Suspense fallback={<span className="type-caption text-e2e-neutral-500">…</span>}>
            <CurrentUserSwitcher />
          </Suspense>
          <Link href="/staff" className={link}>
            [ staff ]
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
