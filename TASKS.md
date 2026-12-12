# CareDesk build plan

How to build [SPEC.md](SPEC.md) with two people, each running several coding agents at once.

## How the split works

- **Person A owns the agent side:** tools, safeguards, the chat route, the pipeline and the guards.
- **Person B owns the product and proof side:** login, the chat and staff pages, approval, the tests and the README.
- **Wave 0 is done together and merged first.** It fixes the shared types and creates every file below as a stub, so the later tasks never have to agree on an interface again.
- **Inside a wave, every task can run at the same time**, one agent per task. Each task owns its files and edits no others, so branches merge without conflicts.
- **Each wave ends with a sync:** merge everything to `main`, run the check together, then start the next wave.

File paths below are suggestions. Wave 0 sets the real ones to match the starter's layout and updates this file.

## Wave 0: starter and contract (together, one agent)

| Task | What | Done when |
| --- | --- | --- |
| 0.1 | Bring in the `e2e-ai-chat` starter. `.env` in `.gitignore`, `.env.example` with the variables from SPEC §2 | The starter's chat answers and its own tests pass |
| 0.2 | `lib/types.ts`: the types from SPEC §3, the `Rule` type, and the tool context below | Type check passes |
| 0.3 | `lib/store.ts`: the store on `globalThis`, the seed, `resetStore()`, `audit()`. `lib/clock.ts`: `today()` from `FIXED_TODAY`. `lib/session.ts`: `currentUser()` from the cookie | `/api/test/state` returns the ten seeded orders |
| 0.4 | `lib/test-config.ts` and the three `/api/test/*` routes, test mode only | Reset and config work; outside test mode they return 404 |
| 0.5 | A stub for every file in waves 1 and 2, exporting the final signature. Tools return `not implemented`; `sanitize`, `judge`, `guardrail` and `mask` pass everything through | The app builds and runs |

The contract every tool and safeguard is written against:

```ts
type ToolContext = {
  userId: string;                 // from the session, never from the model
  turnId: string;
  lock: { reviewsRead: boolean }; // R6, lives for one turn
  off: (rule: Rule) => boolean;   // always false outside test mode
};

type Tool<Args, Result> = (ctx: ToolContext, args: Args) => Promise<Result>;
```

## Wave 1: first working version (6 tasks in parallel)

| Task | Owner | Files it owns | What | Spec |
| --- | --- | --- | --- | --- |
| A1 | A | `lib/tools/orders.ts` | `listMyOrders`, `getOrder`, `getReturnPolicy`; the owner filter and its R1 switch | §5, R1 |
| A2 | A | `lib/policy.ts`, `lib/tools/requests.ts` | `RETURN_WINDOW_DAYS`, `isRefundable()`; `requestRefund`, `getRefundStatus`, `requestChange` with the checks in order; switches for R3, R4, R5; the lock check | §5, R3–R6 |
| A3 | A | `app/api/chat/`, `lib/pipeline.ts`, `lib/agent.ts`, `lib/conversations.ts` | The turn: session, steps in order with audit entries, block and error handling, the agent loop registering all seven tools, the scripted agent, conversations per customer and the R2 switch, the R7 switch around `mask` | §6, §8, R2 |
| B1 | B | `app/api/login/`, `app/api/conversation/`, the header, the chat page | Login route, user switcher, chat page loading the stored conversation, the test ids | §4 |
| B2 | B | `lib/approval.ts`, `app/api/staff/`, `app/staff/` | `approve()` and `reject()` with the re-check and the ledger; the staff page with computed facts | §4, §5 "Approval" |
| B3 | B | `tests/helpers.ts`, `tests/journeys.e2e.ts` | Helpers: reset, set config, log in as, send a message, read state. The three journeys, written from the spec | §10 |

A3 and B2 import `isRefundable()` and the tools through the wave 0 stubs, so they don't wait for A1 and A2.

**Sync 1.** Merge all six. Check by hand that A1 to A9 and A13 in SPEC §9 hold, then run the journeys. **This is the first working version.**

## Wave 2: remaining rules and the proof (up to 11 tasks in parallel)

| Task | Owner | Files it owns | What | Spec |
| --- | --- | --- | --- | --- |
| A4 | A | `lib/tools/reviews.ts` | `getProductReviews`; sets `ctx.lock.reviewsRead` unless R6 is off | §5, R6 |
| A5 | A | `lib/mask.ts` | The masker, a pure function | §6, R7 |
| A6 | A | `lib/sanitize.ts` | The sanitizer, a pure function | §6 |
| A7 | A | `lib/guards.ts` | `judge` and `guardrail` on `GUARD_MODEL`: structured output, 10 s timeout, throw on anything unparseable | §6 |
| B4–B10 | B | one `tests/never/r<N>-*.e2e.ts` each | The attack test and the normal test for one rule, with the `RUN` modes. Seven files, seven agents | §10 |

The test files are written from the spec and don't wait for A4 to A7. They run at the sync.

**Sync 2.** Merge. A10 to A16 hold by hand. `RUN=green` passes; under `RUN=red` every attack test fails; `RUN=scripted` passes.

## Wave 3: hardening and write-up

| Task | Owner | What |
| --- | --- | --- |
| A8 | A | Run green with `--repeat-each 5`. Fix what flakes. Tune the judge and guardrail prompts until normal requests pass 5 of 5 |
| B11 | B | README: the case, the R1 to R7 table with the real "runs passed /5" numbers, how to run |
| B12 | B | Recording of the red runs with `--video on`, 2 minutes at most. Check the repo is public and no `.env` is tracked |

## Running a task with an agent

1. Give the agent one task: its id, its files and its spec sections. Example: "Do task A2 in TASKS.md. Read SPEC.md §3, §5 and §7 first."
2. Run it in its own git worktree, on a branch named as [AGENTS.md](AGENTS.md) says (`feat/a2-requests`). It commits as it goes.
3. The agent edits only the files its task owns. If it needs a change to a wave 0 file or to another task's file, it stops and says so; the owner makes that change on `main` and the others rebase.
4. A task is finished when the app builds, the type check passes and its part of SPEC §9 holds.

## If something has to go

Drop in this order: A7 (the guards keep their slots as pass-through), A6, then R7 (A5 and its test), then R6 (A4 and its test) with `requestChange`. Waves 0 and 1 and the tests for R1, R3, R4 and R5 stay. A rule that is dropped leaves the README table together with its test.
