import type { SanitizeResult } from "@/lib/types";

// Stub: lets everything through. Task A7 (SPEC §6, step 1). A pure function.
export function sanitize(message: string): SanitizeResult {
  return { ok: true, text: message };
}
