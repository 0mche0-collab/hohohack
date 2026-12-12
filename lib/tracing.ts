// Stubs: no tracing. Task A4 (SPEC §11). Tracing is best effort and never blocks or fails a turn.

export type TurnTrace = {
  traceId?: string;
  // "blocked:judge", "error:guardrail": known only once the turn has ended.
  tag: (tag: string) => void;
};

// Wraps one turn in one trace. `tags` are the ones known at the start: agent:real, off:R4.
export async function withTurn<T>(
  info: { turnId: string; userId: string; tags: string[] },
  fn: (trace: TurnTrace) => Promise<T>,
): Promise<T> {
  void info;
  return fn({ tag: () => {} });
}

// Wraps one code step or tool call in a span. What `fn` returns is recorded as the span's output, masked.
export async function withSpan<T>(name: string, fn: () => T | Promise<T>): Promise<T> {
  void name;
  return fn();
}

// Spread into every AI SDK call so its model and tool calls land in the turn's trace.
export function telemetryFor(name: string): Record<string, unknown> {
  void name;
  return {};
}

// Called before the chat route returns.
export async function flushTraces(): Promise<void> {}
