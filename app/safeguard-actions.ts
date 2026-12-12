"use server";

import { refresh } from "next/cache";

import { FOOLED_PRESETS } from "@/lib/fooled-presets";
import { clearTestConfig, isTestMode, setTestConfig, testConfig } from "@/lib/test-config";
import { RULES, type Rule } from "@/lib/types";

// SPEC §4 "Safeguard switches" (test mode only). The same off switches the tests set through POST
// /api/test/config, flipped from the sidebar. They are server-wide: every user of this server sees the change.

export async function setSafeguard(rule: Rule, on: boolean): Promise<void> {
  if (!isTestMode()) throw new Error("not found");
  if (!RULES.includes(rule)) throw new Error(`unknown rule: ${rule}`);
  const config = testConfig();
  const off = on ? config.off.filter((r) => r !== rule) : [...new Set([...config.off, rule])];
  setTestConfig({ ...config, off: RULES.filter((r) => off.includes(r)) });
  refresh();
}

// A fooled agent from FOOLED_PRESETS, or null for the real model. The off switches stay as they are.
export async function setFooledAgent(presetId: string | null): Promise<void> {
  if (!isTestMode()) throw new Error("not found");
  const preset = presetId === null ? undefined : FOOLED_PRESETS.find((p) => p.id === presetId);
  if (presetId !== null && !preset) throw new Error(`unknown preset: ${presetId}`);
  const config = testConfig();
  setTestConfig(
    preset ? { ...config, agent: "scripted", script: preset.script } : { ...config, agent: "real", script: [] },
  );
  refresh();
}

// Back to the defaults: every safeguard on, the real agent, no forced guard failure.
export async function allSafeguardsOn(): Promise<void> {
  if (!isTestMode()) throw new Error("not found");
  clearTestConfig();
  refresh();
}
