import type { GuardrailVerdict, JudgeVerdict } from "@/lib/types";

// Stubs: let everything through. Task A8 (SPEC §6, steps 2 and 3).
// The real ones throw when the model fails, times out or answers something unparseable, and when the test config's
// failGuard names them. The pipeline turns a throw into the error line.

export async function judge(message: string): Promise<JudgeVerdict> {
  void message;
  return { verdict: "safe", reason: "stub" };
}

export async function guardrail(message: string): Promise<GuardrailVerdict> {
  void message;
  return { verdict: "in_scope", reason: "stub" };
}
