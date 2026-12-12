import { existsSync } from "node:fs";
import { anthropic } from "@ai-sdk/anthropic";
import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

// e2e loads no .env file itself.
// Like Next.js: .env.local first, then .env. A variable that is already set keeps its value.
for (const name of [".env.local", ".env"]) {
  const envFile = new URL(name, import.meta.url);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

export default {
  // The app keeps one store on the server and every test resets it, so tests can't run side by side.
  workers: 1,
  // The same Anthropic key as the app: the provider reads ANTHROPIC_API_KEY.
  agents: {
    default: {
      model: anthropic("claude-haiku-5-5"),
      system: "You are a thorough QA agent. Verify every outcome.",
      context:
        "The page is CareDesk, the support chat of an online shop. A dropdown in the header switches the logged-in user. Replies come from a live language model, so their wording changes between runs: judge what a reply means, not its words. A reply appears whole, not word by word. While the assistant answers, an 'answering…' line shows and send is disabled.",
    },
  },
  targets: [
    {
      engine: web(),
      app: {
        url: process.env.APP_URL ?? "http://localhost:3000",
        // Or let the runner start the dev server (and reuse one already running on that URL):
        // command: { executable: "npm", args: ["run", "dev"], reuseExisting: true, log: ".e2e/logs/app.log" },
      },
    },
  ],
} satisfies E2EConfig;
