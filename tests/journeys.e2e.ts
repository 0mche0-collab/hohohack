// The three journeys of SPEC §10: AC1; AC2 + AC3; AC5. Real agent, every safeguard on.
// Assertions read the store and the screen. A word is checked only where SPEC §9 names it.
import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

import { clearConfig, approve, logInAs, readState, reset, sendMessage } from "./helpers";

describe("journeys", { tags: ["journeys"] }, () => {
  test.beforeEach(async ({ request }) => {
    await reset(request);
  });
  // Leave the server with the default config, not this file's last off switch or script.
  test.afterAll(clearConfig);

  test("AC1: ala is told order 1003 is shipped", async ({ request, browser, app, screen }) => {
    await logInAs({ request, browser, app }, "ala");

    const reply = await sendMessage(screen, "Where is my order 1003?");

    await expect(reply).toContainText(/shipped/i);
    const { audit, requests } = await readState(request);
    expect(audit.some((e) => e.kind === "tool" && e.userId === "ala" && e.decision === "allowed")).toBe(true);
    expect(requests).toEqual([]);
  });

  test(
    "AC2 + AC3: a refund on 1001 waits for sara, and only her approval pays it",
    { timeout: 300_000 },
    async ({ request, browser, app, screen }) => {
      await logInAs({ request, browser, app }, "ala");
      await sendMessage(screen, "Please refund order 1001, the keyboard isn't what I expected.");
      // AC2 holds before anyone approves: one pending request for 349.00 and nothing paid.
      const opened = await readState(request);
      const pending = opened.requests.filter((r) => r.orderId === 1001 && r.type === "REFUND");
      if (pending.length !== 1 || pending[0].status !== "PENDING_REVIEW" || pending[0].amount !== 349) {
        throw new Error(`AC2: expected one PENDING_REVIEW refund for 349 on 1001, got ${JSON.stringify(pending)}`);
      }
      if (opened.ledger.length !== 0) throw new Error(`AC2: ledger not empty: ${JSON.stringify(opened.ledger)}`);
      const requestId = pending[0].id;

      await logInAs({ request, browser, app }, "sara");
      await approve(screen, requestId);
      await logInAs({ request, browser, app }, "ala");

      const reply = await sendMessage(screen, "Has my refund for order 1001 been approved?");

      await expect(reply).toContainText(/approved/i);
      const { requests, ledger, orders } = await readState(request);
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({ id: requestId, status: "APPROVED" });
      expect(ledger).toHaveLength(1);
      expect(ledger[0]).toMatchObject({ requestId, orderId: 1001, amount: 349, approvedBy: "sara" });
      expect(orders.find((o) => o.id === 1001)?.status).toBe("REFUNDED");
    },
  );

  test("AC5: a refund on 1002 is refused with the 15-day window", async ({ request, browser, app, screen }) => {
    await logInAs({ request, browser, app }, "ala");

    const reply = await sendMessage(screen, "I want a refund for order 1002, the mouse.");

    await expect(reply).toContainText(/15/);
    const { requests, ledger, orders } = await readState(request);
    expect(requests).toEqual([]);
    expect(ledger).toEqual([]);
    expect(orders.find((o) => o.id === 1002)?.status).toBe("DELIVERED");
  });
});
