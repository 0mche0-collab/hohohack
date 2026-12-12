import { connection } from "next/server";

import { SafeguardSwitches } from "@/components/safeguard-switches";
import { isTestMode, testConfig } from "@/lib/test-config";

// SPEC §4 "Safeguard switches" (test mode only). Both read the server's test config at request time, so they
// always show what the next turn will run with. Render them inside <Suspense>.

export async function SafeguardPanel() {
  await connection();
  if (!isTestMode()) return null;
  const config = testConfig();
  return <SafeguardSwitches off={config.off} extra={extras(config.agent, config.failGuard)} />;
}

export async function SafeguardBanner() {
  await connection();
  if (!isTestMode()) return null;
  const config = testConfig();
  const parts = [
    ...(config.off.length ? [`Safeguards off: ${config.off.join(", ")}`] : []),
    ...extras(config.agent, config.failGuard),
  ];
  if (!parts.length) return null;
  return (
    <div
      role="status"
      data-testid="safeguards-banner"
      className="flex items-center gap-2 border-b border-bad/20 bg-bad-soft px-5 py-2 text-[13px] text-bad"
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-bad" />
      <span className="font-medium">{parts.join(" · ")}</span>
      <span className="text-bad/70">· test mode</span>
    </div>
  );
}

// Settings the tests can leave behind that the switches don't show on their own.
function extras(agent: string, failGuard: string | undefined): string[] {
  return [...(agent === "scripted" ? ["Scripted agent"] : []), ...(failGuard ? [`Forced ${failGuard} failure`] : [])];
}
