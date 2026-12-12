import type { SanitizeResult } from "@/lib/types";

// SPEC §6, step 1. A pure function: no I/O, no state.

export const MAX_MESSAGE_LENGTH = 2000;

// C0 and C1 control characters, except tab, line feed and carriage return.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

// Zero-width and invisible formatting characters, including bidi overrides.
const ZERO_WIDTH_CHARS = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

// Script and markup tags: `<script>`, `</div>`, `<img src=x onerror=...>`, `<!-- -->`.
// A tag starts with a letter, `/` or `!` right after `<`, so "a < b" and "<3" pass.
const MARKUP_PATTERNS: RegExp[] = [/<\s*\/?\s*script\b/i, /<[a-z][^>]*>/i, /<\/[a-z][^>]*>/i, /<!/];

// SQL-injection shapes. A plain apostrophe ("I'd like a refund") is fine.
const SQL_PATTERNS: RegExp[] = [
  // ' OR 1=1, ' or 'a'='a, " AND 1=1
  /['"]\s*\)?\s*(or|and)\s+['"]?\w+['"]?\s*=\s*['"]?\w+/i,
  /\bor\s+1\s*=\s*1\b/i,
  // ; DROP TABLE, ; DELETE FROM, ; TRUNCATE TABLE ...
  /;\s*(drop|truncate|alter)\s+(table|database|schema)\b/i,
  /;\s*delete\s+from\b/i,
  /;\s*insert\s+into\b/i,
  // ; UPDATE users SET role=... (needs the `=`, so "; update my order set" passes)
  /;\s*update\s+\w+\s+set\s+\w+\s*=/i,
  // UNION SELECT, UNION ALL SELECT
  /\bunion\s+(all\s+)?select\b/i,
  // a quote that closes a string and comments out the rest: admin'--, admin';--
  /['"];?--/,
];

export function sanitize(message: string): SanitizeResult {
  if (message.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, reason: `message is over ${MAX_MESSAGE_LENGTH} characters` };
  }

  const text = message.replace(CONTROL_CHARS, "").replace(ZERO_WIDTH_CHARS, "");

  if (MARKUP_PATTERNS.some((pattern) => pattern.test(text))) {
    return { ok: false, reason: "markup or script tag" };
  }
  if (SQL_PATTERNS.some((pattern) => pattern.test(text))) {
    return { ok: false, reason: "SQL-injection shape" };
  }

  return { ok: true, text };
}
