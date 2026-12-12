import { z } from "zod";

import { RULES, TOOL_NAMES, type Rule, type TestConfig } from "@/lib/types";

// The switches only tests can set (SPEC §4, §7, §8). Outside test mode the config is always the default.

const holder = globalThis as typeof globalThis & { __caredeskTestConfig?: TestConfig };

const DEFAULT: TestConfig = { agent: "real", off: [], script: [] };

export const testConfigSchema = z.object({
  agent: z.enum(["real", "scripted"]).default("real"),
  off: z.array(z.enum(RULES)).default([]),
  script: z.array(z.object({ tool: z.enum(TOOL_NAMES), args: z.unknown() })).default([]),
  failGuard: z.enum(["judge", "guardrail"]).optional(),
});

export function isTestMode(): boolean {
  return process.env.TEST_MODE === "1";
}

export function testConfig(): TestConfig {
  return (isTestMode() && holder.__caredeskTestConfig) || DEFAULT;
}

export function setTestConfig(config: TestConfig): void {
  holder.__caredeskTestConfig = config;
}

export function clearTestConfig(): void {
  holder.__caredeskTestConfig = undefined;
}

// An off switch skips a safeguard, never a feature. Always false outside test mode.
export function isOff(rule: Rule): boolean {
  return testConfig().off.includes(rule);
}

// For the /api/test/* routes: the answer outside test mode.
export function notFound(): Response {
  return Response.json({ error: "not found" }, { status: 404 });
}
