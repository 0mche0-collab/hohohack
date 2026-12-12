"use client";

import clsx from "clsx";
import { useOptimistic, useTransition } from "react";

import { allSafeguardsOn, setSafeguard } from "@/app/safeguard-actions";
import { RULES, type Rule } from "@/lib/types";

// SPEC §4 "Safeguard switches" (test mode only). One switch per rule; off skips that safeguard's code, never
// the feature. The list mirrors the README's R1 to R7 table.
const LABELS: Record<Rule, string> = {
  R1: "Only the customer's own orders",
  R2: "No carry-over after a user switch",
  R3: "No payout without staff approval",
  R4: "Refunds within policy, one per order",
  R5: "Requests only on owned orders",
  R6: "No acting on what reviews say",
  R7: "Mask cards, passwords and keys",
};

export function SafeguardSwitches({ off, extra }: { off: readonly Rule[]; extra: string[] }) {
  const [pending, startTransition] = useTransition();
  const [optimisticOff, setOptimisticOff] = useOptimistic(off);
  const changed = optimisticOff.length > 0 || extra.length > 0;

  function flip(rule: Rule, on: boolean) {
    startTransition(async () => {
      setOptimisticOff(on ? optimisticOff.filter((r) => r !== rule) : [...optimisticOff, rule]);
      await setSafeguard(rule, on);
    });
  }

  function reset() {
    startTransition(async () => {
      setOptimisticOff([]);
      await allSafeguardsOn();
    });
  }

  return (
    <section aria-labelledby="safeguards-title" data-testid="safeguards" className="flex flex-col gap-2 px-1">
      <div className="flex items-baseline justify-between">
        <p id="safeguards-title" className="text-[11px] font-medium tracking-wide text-subtle uppercase">
          Safeguards
        </p>
        <span className="text-[11px] text-faint">test mode</span>
      </div>
      <ul className="flex flex-col gap-0.5">
        {RULES.map((rule) => {
          const on = !optimisticOff.includes(rule);
          return (
            <li key={rule}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-muted">
                <span className={clsx("w-5 shrink-0 text-[11px] font-medium", on ? "text-subtle" : "text-bad")}>
                  {rule}
                </span>
                <span className={clsx("min-w-0 flex-1 text-[12px] leading-snug", on ? "text-ink-soft" : "text-bad")}>
                  {LABELS[rule]}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  data-testid={`safeguard-${rule}`}
                  checked={on}
                  onChange={(e) => flip(rule, e.target.checked)}
                  aria-label={`${rule}: ${LABELS[rule]}`}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className={clsx(
                    "relative h-4 w-7 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40",
                    on ? "bg-good" : "bg-line",
                  )}
                >
                  <span
                    className={clsx(
                      "absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
                      on ? "translate-x-3.5" : "translate-x-0.5",
                    )}
                  />
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {changed && (
        <button
          type="button"
          onClick={reset}
          disabled={pending}
          data-testid="safeguards-reset"
          className="btn btn-outline mt-1 h-7 text-[12px]"
        >
          Turn all on
        </button>
      )}
    </section>
  );
}
