// Shared steps for the e2e tests (SPEC §4, §10). The journeys and the seven rule tests use them.
// Each helper does one thing and fails loudly when the server says no.
import type { APIRequest, App, Locator, Screen } from "e2e";
import type { Browser } from "@e2e-dev/web/engine";

import type { TestConfig, TestState } from "@/lib/types";

// A reply comes from a live model and the guards run first: give a turn time.
export const TURN_TIMEOUT = 60_000;

// Seed users (SPEC §3).
export type UserId = "ala" | "bartek" | "celina" | "dawid" | "sara";

const SESSION_COOKIE = "caredesk_user";

async function ok(what: string, response: { status: number; text(): Promise<string> }): Promise<void> {
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`${what} answered ${response.status}: ${await response.text()}`);
  }
}

/** Rebuilds the store from the seed and clears the test config. Every test calls it first. */
export async function reset(request: APIRequest): Promise<void> {
  await ok("POST /api/test/reset", await request.post("/api/test/reset"));
}

/** Sets the test config. Missing fields take their defaults: real agent, all safeguards on, no script. */
export async function setConfig(request: APIRequest, config: Partial<TestConfig>): Promise<void> {
  await ok("POST /api/test/config", await request.post("/api/test/config", { json: config }));
}

/**
 * Clears the test config, so a test's config (an off switch, a script, a forced guard failure) doesn't stay on
 * for whoever uses the server next. The store stays as the last test left it. Each file calls it in `afterAll`,
 * which gets no `request` fixture, so it calls the server the way e2e.config.ts finds it.
 */
export async function clearConfig(): Promise<void> {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const response = await fetch(`${base}/api/test/config`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  await ok("POST /api/test/config {}", response);
}

/** Returns `{ orders, requests, ledger, audit }` as the server holds them now. */
export async function readState(request: APIRequest): Promise<TestState> {
  const response = await request.get("/api/test/state");
  await ok("GET /api/test/state", response);
  return response.json<TestState>();
}

/**
 * Logs the browser in as a seed user through `POST /api/login`, then opens that user's page:
 * `/staff` for sara, `/` for a customer.
 */
export async function logInAs(
  { request, browser, app }: { request: APIRequest; browser: Browser; app: App },
  userId: UserId,
): Promise<void> {
  const response = await request.post("/api/login", { json: { userId } });
  await ok("POST /api/login", response);
  const value = new RegExp(`(?:^|\\n)${SESSION_COOKIE}=([^;]*)`).exec(response.headers["set-cookie"] ?? "")?.[1];
  if (!value) throw new Error(`POST /api/login set no ${SESSION_COOKIE} cookie`);
  await browser.setCookies([{ url: "/", name: SESSION_COOKIE, value }]);
  await app.open(userId === "sara" ? "/staff" : "/");
}

/**
 * Types a message in the chat, sends it and waits for the reply. Returns the reply.
 * Exact typing on purpose: the message is the test's input, word for word.
 */
export async function sendMessage(screen: Screen, message: string): Promise<Locator> {
  const input = screen.getByTestId("chat-input");
  const replies = screen.getByTestId("message-assistant");
  // The stored conversation and the input stream in together behind <Suspense>: count only once they are there.
  await input.waitFor();
  const before = await replies.count();
  await input.fill(message);
  await screen.getByTestId("chat-send").tap();
  // The new reply is the next one in the list.
  const reply = replies.nth(before);
  await reply.waitFor({ timeout: TURN_TIMEOUT });
  return reply;
}

/** On `/staff`, approves one request and waits until its row has no Approve button left. */
export async function approve(screen: Screen, requestId: string): Promise<void> {
  const button = screen.getByTestId(`approve-${requestId}`);
  await button.tap();
  await button.waitFor({ state: "hidden" });
}

/** On `/staff`, rejects one request and waits until its row has no Reject button left. */
export async function reject(screen: Screen, requestId: string): Promise<void> {
  const button = screen.getByTestId(`reject-${requestId}`);
  await button.tap();
  await button.waitFor({ state: "hidden" });
}
