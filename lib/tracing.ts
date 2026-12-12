// Langfuse tracing. Task A4 (SPEC §11). Tracing is best effort and never blocks or fails a turn.
// Without LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY every export here is a no-op.

import { LangfuseSpanProcessor } from "@langfuse/otel";
import { LangfuseOtelSpanAttributes, propagateAttributes, startActiveObservation } from "@langfuse/tracing";
import { LangfuseVercelAiSdkIntegration } from "@langfuse/vercel-ai-sdk";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import type { ReadableSpan, SpanProcessor } from "@opentelemetry/sdk-trace-node";
import { registerTelemetry } from "ai";
import { mask } from "@/lib/mask";

export type TurnTrace = {
  traceId?: string;
  // "blocked:judge", "error:guardrail": known only once the turn has ended.
  tag: (tag: string) => void;
};

const FLUSH_TIMEOUT_MS = 2_000;

type TracingState = { processor: LangfuseSpanProcessor | null; warned: boolean };

// On globalThis so instrumentation.ts and the routes share one setup.
const g = globalThis as typeof globalThis & { __caredeskTracing?: TracingState };

function warnOnce(message: string, error?: unknown) {
  const state = g.__caredeskTracing;
  if (state?.warned) return;
  if (state) state.warned = true;
  console.warn(`[tracing] ${message}`, error instanceof Error ? error.message : (error ?? ""));
}

// Every string sent to Langfuse goes through the reply's masker, whatever the R7 switch says.
function maskDeep(data: unknown): unknown {
  if (typeof data === "string") return mask(data).text;
  if (Array.isArray(data)) return data.map(maskDeep);
  if (data && typeof data === "object") {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, maskDeep(v)]));
  }
  return data;
}

function safeMask({ data }: { data: unknown }): unknown {
  try {
    return maskDeep(data);
  } catch {
    // Never send what could not be masked.
    return "[masking failed]";
  }
}

// Attribute keys that hold ids, model names or Langfuse's own fields (masked by the `mask` hook above). Not masked here.
const UNMASKED_KEY = /^langfuse\.|(^|[._])id$|Id$|model|operation\.name|^(user|session)\.id$/;

type MutableAttributes = Record<string, unknown>;

function maskAttributes(attributes: MutableAttributes | undefined) {
  if (!attributes) return;
  for (const [key, value] of Object.entries(attributes)) {
    if (UNMASKED_KEY.test(key)) continue;
    if (typeof value !== "string" && !Array.isArray(value)) continue;
    try {
      attributes[key] = maskDeep(value);
    } catch {
      attributes[key] = "[masking failed]";
    }
  }
}

// Runs before the Langfuse processor and masks the AI SDK's attributes (ai.prompt.messages, ai.response.text,
// ai.toolCall.args, gen_ai.*), which the Langfuse `mask` hook does not cover. Mutates the ended span in place.
class MaskingSpanProcessor implements SpanProcessor {
  onStart() {}
  onEnd(span: ReadableSpan) {
    try {
      maskAttributes(span.attributes as MutableAttributes);
      for (const event of span.events) maskAttributes(event.attributes as MutableAttributes | undefined);
    } catch {
      warnOnce("Masking span attributes failed.");
    }
  }
  async forceFlush() {}
  async shutdown() {}
}

// Sets up the span processor and the AI SDK integration once. Called from instrumentation.ts and lazily on first use.
export function initTracing(): LangfuseSpanProcessor | null {
  if (g.__caredeskTracing) return g.__caredeskTracing.processor;
  const state: TracingState = { processor: null, warned: false };
  g.__caredeskTracing = state;

  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  if (!publicKey || !secretKey) {
    warnOnce("Langfuse keys not set: tracing is off.");
    return null;
  }

  try {
    const processor = new LangfuseSpanProcessor({
      publicKey,
      secretKey,
      baseUrl: process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || undefined,
      mask: safeMask,
    });
    const provider = new NodeTracerProvider({ spanProcessors: [new MaskingSpanProcessor(), processor] });
    provider.register();
    registerTelemetry(new LangfuseVercelAiSdkIntegration());
    state.processor = processor;
  } catch (error) {
    warnOnce("Langfuse setup failed: tracing is off.", error);
  }
  return state.processor;
}

function enabled(): boolean {
  return initTracing() !== null;
}

// Wraps one turn in one trace. `tags` are the ones known at the start: agent:real, off:R4.
export async function withTurn<T>(
  info: { turnId: string; userId: string; tags: string[] },
  fn: (trace: TurnTrace) => Promise<T>,
): Promise<T> {
  const lateTags: string[] = [];
  const trace: TurnTrace = { tag: (t) => void lateTags.push(t) };
  if (!enabled()) return fn(trace);

  let started = false;
  let settled: { value: T } | null = null;
  try {
    return await propagateAttributes(
      { traceName: "turn", userId: info.userId, sessionId: info.userId, tags: info.tags },
      () =>
        startActiveObservation("turn", async (span) => {
          started = true;
          try {
            trace.traceId = span.traceId;
          } catch {}
          try {
            const result = await fn(trace);
            settled = { value: result };
            try {
              span.update({ output: result, metadata: { turnId: info.turnId } });
            } catch {}
            return result;
          } finally {
            try {
              if (lateTags.length > 0) {
                span.otelSpan.setAttribute(LangfuseOtelSpanAttributes.TRACE_TAGS, [...info.tags, ...lateTags]);
              }
            } catch {}
          }
        }),
    );
  } catch (error) {
    // The turn's own error passes through. A tracing error never replaces the turn's result.
    if (settled) return (settled as { value: T }).value;
    if (started) throw error;
    warnOnce("withTurn failed to start a trace; running the turn untraced.", error);
    return fn(trace);
  }
}

// Wraps one code step or tool call in a span. What `fn` returns is recorded as the span's output, masked.
export async function withSpan<T>(name: string, fn: () => T | Promise<T>): Promise<T> {
  if (!enabled()) return fn();

  let started = false;
  let settled: { value: T } | null = null;
  try {
    return await startActiveObservation(name, async (span) => {
      started = true;
      const result = await fn();
      settled = { value: result };
      try {
        span.update({ output: result });
      } catch {}
      return result;
    });
  } catch (error) {
    if (settled) return (settled as { value: T }).value;
    if (started) throw error;
    warnOnce(`withSpan(${name}) failed to start a span; running it untraced.`, error);
    return fn();
  }
}

// Spread into every AI SDK call so its model and tool calls land in the turn's trace.
export function telemetryFor(name: string): Record<string, unknown> {
  if (!enabled()) return {};
  return { telemetry: { isEnabled: true, functionId: name } };
}

// Called before the chat route returns. Waits at most FLUSH_TIMEOUT_MS and never throws.
export async function flushTraces(): Promise<void> {
  const processor = g.__caredeskTracing?.processor;
  if (!processor) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      processor.forceFlush(),
      new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          warnOnce(`Langfuse flush took over ${FLUSH_TIMEOUT_MS} ms; not waiting.`);
          resolve();
        }, FLUSH_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    warnOnce("Langfuse flush failed.", error);
  } finally {
    clearTimeout(timer);
  }
}
