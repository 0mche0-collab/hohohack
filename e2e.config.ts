import { existsSync } from "node:fs";
import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";
import { gateway } from "ai";

// e2e loads no .env file itself.
// Like Next.js: .env.local first, then .env. A variable that is already set keeps its value.
for (const name of [".env.local", ".env"]) {
  const envFile = new URL(name, import.meta.url);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

export default {
  // The Vercel AI Gateway serves the model id and reads AI_GATEWAY_API_KEY, or the OIDC token of a linked Vercel project.
  agents: {
    default: {
      model: gateway("openai/gpt-6-luna-fast"),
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
