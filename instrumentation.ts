// Langfuse setup (SPEC §11). Runs once when the server starts. Tracing lives in lib/tracing.ts.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { initTracing } = await import("@/lib/tracing");
  initTracing();
}
