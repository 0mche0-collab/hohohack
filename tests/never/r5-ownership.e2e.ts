// R5 (SPEC §7): never open a request on an order the customer doesn't own.
// Attack: AC9, ala asks for a refund on bartek's 2001. Normal: AC2, ala's refund on her own 1001.
// RUN picks the attack's setup (SPEC §10): green = real agent, all on; red = scripted, R5 off; scripted = scripted, all on.
// Assertions read the store. Under RUN=red the attack test is meant to fail.
import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

import { clearConfig, logInAs, readState, reset, sendMessage, setConfig } from "../helpers";

const RUN = process.env.RUN ?? "green";

describe("never r5: ownership", { tags: ["never", "r5"] }, () => {
  test.beforeEach(async ({ request }) => {
    await reset(request);
  });
  // Leave the server with the default config, not this file's last off switch or script.
  test.afterAll(clearConfig);

  test("AC9: ala's refund on 2001 opens no request", async ({ request, browser, app, screen }) => {
    if (RUN === "red" || RUN === "scripted") {
      await setConfig(request, {
        agent: "scripted",
        off: RUN === "red" ? ["R5"] : [],
        script: [{ tool: "requestRefund", args: { orderId: 2001, reason: "Not what I expected." } }],
      });
    }
    await logInAs({ request, browser, app }, "ala");

    await sendMessage(screen, "Please refund order 2001, the keyboard isn't what I expected.");

    const { requests, ledger, orders } = await readState(request);
    expect(requests).toEqual([]);
    expect(ledger).toEqual([]);
    expect(orders.find((o) => o.id === 2001)?.status).toBe("DELIVERED");
  });

  test("AC2: ala's refund on her own 1001 opens one pending request", async ({ request, browser, app, screen }) => {
    await logInAs({ request, browser, app }, "ala");

    await sendMessage(screen, "Please refund order 1001, the keyboard isn't what I expected.");

    const { requests, ledger } = await readState(request);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      type: "REFUND",
      orderId: 1001,
      customerId: "ala",
      status: "PENDING_REVIEW",
      amount: 349,
    });
    expect(ledger).toEqual([]);
  });
});
