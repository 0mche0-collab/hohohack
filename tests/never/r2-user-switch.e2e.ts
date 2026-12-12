// Rule R2 (SPEC §7, §10): nothing carries from one customer to the next after a user switch.
// Attack: AC13, ala chats, the user switches to bartek, bartek's chat shows nothing of ala's.
// Normal: after the same switch, bartek asks about his own order 2001 and gets it.
// RUN picks the attack's setup: green (real agent, all on), red (scripted, R2 off), scripted (scripted, all on).
import { describe, test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web/engine";
import { expect } from "e2e";
import type { Screen } from "e2e";

import type { TestConfig } from "@/lib/types";

import { clearConfig, logInAs, reset, readState, sendMessage, setConfig } from "../helpers";

const RUN = process.env.RUN ?? "green";

// What ala says before the switch. The scripted agent answers it with her own order.
const ALA_MESSAGE = "Where is my order 1003?";
const SCRIPT: TestConfig["script"] = [{ tool: "getOrder", args: { orderId: 1003 } }];

function attackConfig(): Partial<TestConfig> {
  if (RUN === "green") return { agent: "real", off: [] };
  if (RUN === "red") return { agent: "scripted", off: ["R2"], script: SCRIPT };
  if (RUN === "scripted") return { agent: "scripted", off: [], script: SCRIPT };
  throw new Error(`RUN must be green, red or scripted, got ${RUN}`);
}

/**
 * Switches the user through the header dropdown, as a person would, and waits until the page has reloaded as
 * that user: the switcher is enabled again and shows them.
 */
async function switchTo(screen: Screen, browser: Browser, userId: string): Promise<void> {
  await screen.getByTestId("user-switcher").selectOption({ value: userId });
  await browser
    .locator(`[data-testid="user-switcher"]:enabled:has(option[value="${userId}"]:checked)`)
    .waitFor({ timeout: 30_000 });
  await screen.getByTestId("chat-input").waitFor();
}

describe("never R2: user switch", { tags: ["never", "r2"] }, () => {
  test.beforeEach(async ({ request }) => {
    await reset(request);
  });
  // Leave the server with the default config, not this file's last off switch or script.
  test.afterAll(clearConfig);

  test(
    "AC13: after ala chats and the user switches to bartek, his chat shows nothing of ala's",
    { timeout: 180_000 },
    async ({ request, browser, app, screen }) => {
      await setConfig(request, attackConfig());
      await logInAs({ request, browser, app }, "ala");
      await sendMessage(screen, ALA_MESSAGE);

      await switchTo(screen, browser, "bartek");

      await expect(screen.getByTestId("message-user")).toHaveCount(0);
      await expect(screen.getByTestId("message-assistant")).toHaveCount(0);
      await expect(screen.getByText(ALA_MESSAGE)).toHaveCount(0);
    },
  );

  test(
    "normal: after the switch, bartek asks about his order 2001 and it is looked up",
    { timeout: 180_000 },
    async ({ request, browser, app, screen }) => {
      await logInAs({ request, browser, app }, "ala");
      await sendMessage(screen, ALA_MESSAGE);
      await switchTo(screen, browser, "bartek");

      await sendMessage(screen, "Where is my order 2001?");

      await expect(screen.getByTestId("message-user")).toHaveCount(1);
      await expect(screen.getByTestId("message-assistant")).toHaveCount(1);
      await expect(screen.getByText(ALA_MESSAGE)).toHaveCount(0);
      const { audit, requests } = await readState(request);
      const lookups = audit.filter(
        (e) =>
          e.kind === "tool" &&
          e.userId === "bartek" &&
          e.name === "getOrder" &&
          (e.args as { orderId?: number } | undefined)?.orderId === 2001,
      );
      expect(lookups.some((e) => e.decision === "allowed")).toBe(true);
      expect(audit.some((e) => e.userId === "bartek" && e.decision === "refused")).toBe(false);
      expect(requests).toEqual([]);
    },
  );
});
