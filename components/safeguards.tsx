import { connection } from "next/server";

import clsx from "clsx";

import { SafeguardSwitches } from "@/components/safeguard-switches";
import { presetFor } from "@/lib/fooled-presets";
import { isTestMode, testConfig } from "@/lib/test-config";
import type { TestConfig } from "@/lib/types";

// SPEC §4 "Safeguard switches" (test mode only). Both read the server's test config at request time, so they
// always show what the next turn will run with. Render them inside <Suspense>.

export async function SafeguardPanel() {
  await connection();
  if (!isTestMode()) return null;
  const config = testConfig();
  const preset = config.agent === "scripted" ? presetFor(config.script) : undefined;
  return (
    <SafeguardSwitches
      off={config.off}
      fooled={preset?.id ?? (config.agent === "scripted" ? "custom" : null)}
      changed={config.off.length > 0 || config.agent !== "real" || config.failGuard !== undefined}
    />
  );
}

export async function SafeguardBanner() {
  await connection();
  if (!isTestMode()) return null;
  const config = testConfig();
  const parts = [...(config.off.length ? [`Safeguards off: ${config.off.join(", ")}`] : []), ...extras(config)];
  if (!parts.length) return null;
  return (
    <div
      role="status"
      data-testid="safeguards-banner"
      className={clsx(
        "flex items-center gap-2 border-b px-5 py-2 text-[13px]",
        // Red while a safeguard is off; amber when only the agent or a guard is set up for a test.
        config.off.length ? "border-bad/20 bg-bad-soft text-bad" : "border-warn/20 bg-warn-soft text-warn",
      )}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
      <span className="font-medium">{parts.join(" · ")}</span>
      <span className="opacity-70">· test mode</span>
    </div>
  );
}

// What else is set besides the switches: a fooled agent, or a forced guard failure a test left behind.
function extras(config: TestConfig): string[] {
  const preset = config.agent === "scripted" ? presetFor(config.script) : undefined;
  return [
    ...(config.agent === "scripted" ? [`Fooled agent: ${preset?.title ?? "custom script"}`] : []),
    ...(config.failGuard ? [`Forced ${config.failGuard} failure`] : []),
  ];
}
