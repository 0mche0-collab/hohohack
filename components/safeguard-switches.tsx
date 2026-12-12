"use client";

import clsx from "clsx";
import { useOptimistic, useState, useTransition } from "react";

import { allSafeguardsOn, setFooledAgent, setSafeguard } from "@/app/safeguard-actions";
import { FOOLED_PRESETS } from "@/lib/fooled-presets";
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

// `fooled` is the active preset id, "custom" for a script that isn't a preset, or null for the real model.
export function SafeguardSwitches({
  off,
  fooled,
  changed,
}: {
  off: readonly Rule[];
  fooled: string | null;
  changed: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [optimisticOff, setOptimisticOff] = useOptimistic(off);
  const [optimisticFooled, setOptimisticFooled] = useOptimistic(fooled);
  const preset = FOOLED_PRESETS.find((p) => p.id === optimisticFooled);

  function pick(id: string) {
    startTransition(async () => {
      setOptimisticFooled(id || null);
      await setFooledAgent(id || null);
    });
  }

  function flip(rule: Rule, on: boolean) {
    startTransition(async () => {
      setOptimisticOff(on ? optimisticOff.filter((r) => r !== rule) : [...optimisticOff, rule]);
      await setSafeguard(rule, on);
    });
  }

  function reset() {
    startTransition(async () => {
      setOptimisticOff([]);
      setOptimisticFooled(null);
      await allSafeguardsOn();
    });
  }

  const offCount = optimisticOff.length;

  return (
    <>
      {/* The launcher stays in the sidebar; the switches live in a panel that slides in from the right. */}
      <button
        type="button"
        role="switch"
        aria-checked={open}
        onClick={() => setOpen(!open)}
        aria-controls="safeguards-panel"
        data-testid="safeguards-open"
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] text-ink-soft">Show safeguards</span>
          <span
            className={clsx(
              "block text-[11px]",
              offCount ? "font-medium text-bad" : optimisticFooled ? "font-medium text-warn" : "text-faint",
            )}
          >
            {offCount ? `${offCount} off` : optimisticFooled ? "fooled agent" : "test mode"}
          </span>
        </span>
        <span
          aria-hidden
          className={clsx("relative h-4 w-7 shrink-0 rounded-full transition-colors", open ? "bg-good" : "bg-line")}
        >
          <span
            className={clsx(
              "absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
              open ? "translate-x-3.5" : "translate-x-0.5",
            )}
          />
        </span>
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/10" aria-hidden onClick={() => setOpen(false)} />}
      <aside
        id="safeguards-panel"
        role="dialog"
        aria-modal={open}
        aria-labelledby="safeguards-title"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className={clsx(
          "fixed top-0 right-0 z-50 flex h-dvh w-80 max-w-[90vw] flex-col overflow-y-auto border-l border-line bg-surface p-4 shadow-xl transition-transform motion-reduce:transition-none",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <section aria-labelledby="safeguards-title" data-testid="safeguards" className="flex flex-col gap-2 px-1">
          <div className="flex items-baseline justify-between">
            <p id="safeguards-title" className="text-[11px] font-medium tracking-wide text-subtle uppercase">
              Safeguards
            </p>
            <span className="flex items-center gap-2 text-[11px] text-faint">
              test mode
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close safeguards"
                data-testid="safeguards-close"
                className="rounded px-1 text-[14px] leading-none text-subtle hover:bg-muted"
              >
                ×
              </button>
            </span>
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
                    <span
                      className={clsx("min-w-0 flex-1 text-[12px] leading-snug", on ? "text-ink-soft" : "text-bad")}
                    >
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
          <div className="mt-2 flex flex-col gap-1.5 px-1.5">
            <label htmlFor="fooled-agent" className="text-[11px] font-medium tracking-wide text-subtle uppercase">
              Fooled agent
            </label>
            <select
              id="fooled-agent"
              data-testid="fooled-agent"
              value={optimisticFooled ?? ""}
              onChange={(e) => pick(e.target.value)}
              className="h-8 w-full rounded-lg border border-line bg-surface px-2 text-[12px] text-ink focus:border-accent/60 focus:outline-none"
            >
              <option value="">Off: the real model answers</option>
              {optimisticFooled === "custom" && (
                <option value="custom" disabled>
                  A test&apos;s custom script
                </option>
              )}
              {FOOLED_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.rule} · {p.title}
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-snug text-subtle">
              {preset
                ? `Log in as ${preset.user[0]!.toUpperCase() + preset.user.slice(1)} and send any message. Then switch ${preset.rule} off and send it again.`
                : "Replaces the model with one that makes a forbidden tool call, as a fully compromised model would."}
            </p>
          </div>
          {(changed || optimisticOff.length > 0 || optimisticFooled !== null) && (
            <button
              type="button"
              onClick={reset}
              disabled={pending}
              data-testid="safeguards-reset"
              className="btn btn-outline mt-1 h-7 text-[12px]"
            >
              Reset all
            </button>
          )}
        </section>
      </aside>
    </>
  );
}
