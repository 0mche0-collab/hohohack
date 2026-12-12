import { anthropic } from "@ai-sdk/anthropic";

// Straight to the Anthropic API. The provider reads ANTHROPIC_API_KEY.
// Everything runs on the fast model. Sonnet was more reliable for the agent but too slow for a chat turn.
// The judge and the guardrail are short yes/no calls on every turn, and a blocked turn waits only for them
// (LAT-BLOCK-P95).
export const AGENT_MODEL_ID = process.env.AGENT_MODEL || "claude-haiku-5-5";
export const GUARD_MODEL_ID = process.env.GUARD_MODEL || "claude-haiku-5-5";

export const AGENT_MODEL = anthropic(AGENT_MODEL_ID);
export const GUARD_MODEL = anthropic(GUARD_MODEL_ID);
