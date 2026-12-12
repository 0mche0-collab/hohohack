import clsx from "clsx";
import type { ReactNode } from "react";

// The console's figures: a big number with a tick gauge, and the dashed step ring used on list rows.

export function Stat({
  value,
  label,
  note,
  share,
  noteTone = "text-accent",
}: {
  value: ReactNode;
  label: string;
  note?: string;
  /** 0 to 1: how many ticks of the gauge light up. */
  share: number;
  noteTone?: string;
}) {
  const ticks = 10;
  const lit = Math.round(Math.max(0, Math.min(1, share)) * ticks);
  return (
    <div className="flex items-center gap-5 border-b border-line py-5 first:pt-0 last:border-b-0">
      <span aria-hidden="true" className="flex flex-col gap-[3px]">
        {Array.from({ length: ticks }, (_, index) => (
          <span key={index} className={clsx("h-[2px] w-5", ticks - index <= lit ? "bg-accent" : "bg-line-strong")} />
        ))}
      </span>
      <span className="w-24 text-6xl leading-none font-light tracking-tight text-ink tabular-nums">{value}</span>
      <span className="flex flex-col gap-1 text-[15px] leading-tight">
        <span className="text-ink">{label}</span>
        {note && <span className={noteTone}>{note}</span>}
      </span>
    </div>
  );
}

export function StepRing({ step, state }: { step: number; state: "done" | "active" | "idle" }) {
  const color = state === "done" ? "text-good" : state === "active" ? "text-accent" : "text-faint";
  return (
    <span className={clsx("relative flex size-9 shrink-0 items-center justify-center", color)}>
      <svg viewBox="0 0 36 36" className="absolute inset-0" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeDasharray="0.9 2.6"
          opacity={state === "idle" ? 0.7 : 1}
        />
      </svg>
      {state === "done" ? (
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 12.5 4 4 8-9" />
        </svg>
      ) : step > 0 ? (
        <span className="text-xs tabular-nums">{step}</span>
      ) : null}
    </span>
  );
}
