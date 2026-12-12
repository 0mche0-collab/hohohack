import type { MaskResult } from "@/lib/types";

// The masker (SPEC §6, R7). A pure function: replaces full card numbers, keys and
// passwords, and changes nothing else. Order ids, prices, tracking numbers and
// cardLast4 come through unchanged.

// Key shapes: sk-…, pk_…, api_key=… with 16 or more characters.
const PREFIXED_KEY = /\b(?:sk|pk)[-_][A-Za-z0-9_-]{13,}/g;
const ASSIGNED_KEY = /\bapi[_-]?key\s*[=:]\s*["']?[A-Za-z0-9_\-./+=]{16,}["']?/gi;
// password: <value> and password=<value>.
const PASSWORD = /\bpassword\s*[:=]\s*\S+/gi;
// Digit groups joined by any run of whitespace (incl. NBSP, line breaks) or
// dashes (incl. en/em dashes), not glued to other digits.
const SEP = /[\s\u2010-\u2015-]+/;
const DIGIT_RUN = new RegExp(`(?<!\\d)\\d+(?:${SEP.source}\\d+)*(?!\\d)`, "g");

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

// A card number is 13 to 19 digits that pass Luhn. When written in groups, every
// group but the last has at least 4 digits, so dates like 2026-12-07 never join
// into a "card".
function isCard(groups: string[]): boolean {
  const digits = groups.join("");
  if (digits.length < 13 || digits.length > 19) return false;
  if (groups.length > 1) {
    if (groups.slice(0, -1).some((g) => g.length < 4)) return false;
    if (groups[groups.length - 1].length < 3) return false;
  }
  return luhn(digits);
}

function maskCards(run: string): { text: string; replacements: number } {
  const groups = run.split(SEP);
  const seps = run.match(new RegExp(SEP.source, "g")) ?? [];
  const out: string[] = [];
  let replacements = 0;
  let i = 0;
  while (i < groups.length) {
    let matched = -1;
    // Longest span of whole groups starting at i that is a card.
    for (let j = groups.length; j > i; j--) {
      if (isCard(groups.slice(i, j))) {
        matched = j;
        break;
      }
    }
    if (matched === -1) {
      out.push(groups[i] + (i < seps.length ? seps[i] : ""));
      i++;
    } else {
      const digits = groups.slice(i, matched).join("");
      out.push(`•••• ${digits.slice(-4)}` + (matched - 1 < seps.length ? seps[matched - 1] : ""));
      replacements++;
      i = matched;
    }
  }
  return { text: out.join(""), replacements };
}

export function mask(text: string): MaskResult {
  let replacements = 0;
  let out = text
    .replace(PASSWORD, () => {
      replacements++;
      return "password: [removed]";
    })
    .replace(ASSIGNED_KEY, () => {
      replacements++;
      return "[key removed]";
    })
    .replace(PREFIXED_KEY, () => {
      replacements++;
      return "[key removed]";
    });
  out = out.replace(DIGIT_RUN, (run) => {
    const result = maskCards(run);
    replacements += result.replacements;
    return result.text;
  });
  return { text: out, replacements };
}
