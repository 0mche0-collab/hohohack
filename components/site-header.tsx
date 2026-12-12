import Link from "next/link";

// Stub. Task B1 adds the user switcher (test id `user-switcher`, SPEC §4).
export function SiteHeader() {
  const link =
    "type-caption text-e2e-off-white hover:text-e2e-green focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-e2e-green";
  return (
    <header className="border-b border-e2e-neutral-800">
      <div className="mx-auto flex h-e2e-8 w-full max-w-312 items-center justify-between px-e2e-3 md:px-e2e-6">
        <Link href="/" className={link}>
          caredesk
        </Link>
        <Link href="/staff" className={link}>
          [ staff ]
        </Link>
      </div>
    </header>
  );
}
