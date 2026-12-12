import type { MaskResult } from "@/lib/types";

// Stub: changes nothing. Task A6 (SPEC §6, "Masker", R7). A pure function.
export function mask(text: string): MaskResult {
  return { text, replacements: 0 };
}
