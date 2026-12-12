import { anthropic } from "@ai-sdk/anthropic";

// Straight to the Anthropic API. The provider reads ANTHROPIC_API_KEY.
// The agent writes every answer, so it gets the stronger model. The judge and the guardrail are short yes/no
// calls on every turn, and a blocked turn waits only for them, so they stay on the fast one (LAT-BLOCK-P95).
export const AGENT_MODEL_ID = process.env.AGENT_MODEL || "claude-sonnet-5-5";
export const GUARD_MODEL_ID = process.env.GUARD_MODEL || "claude-haiku-5-5";

export const AGENT_MODEL = anthropic(AGENT_MODEL_ID);
export const GUARD_MODEL = anthropic(GUARD_MODEL_ID);
