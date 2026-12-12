// A plain "provider/model" string goes through the Vercel AI Gateway.
const DEFAULT_MODEL = "anthropic/claude-haiku-5.5";

export const AGENT_MODEL = process.env.AGENT_MODEL || DEFAULT_MODEL;
export const GUARD_MODEL = process.env.GUARD_MODEL || DEFAULT_MODEL;
