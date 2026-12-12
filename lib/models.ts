import { anthropic } from "@ai-sdk/anthropic";

// Straight to the Anthropic API. The provider reads ANTHROPIC_API_KEY.
const DEFAULT_MODEL = "claude-haiku-5-5";

export const AGENT_MODEL_ID = process.env.AGENT_MODEL || DEFAULT_MODEL;
export const GUARD_MODEL_ID = process.env.GUARD_MODEL || DEFAULT_MODEL;

export const AGENT_MODEL = anthropic(AGENT_MODEL_ID);
export const GUARD_MODEL = anthropic(GUARD_MODEL_ID);
