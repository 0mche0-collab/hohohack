# CareDesk build plan

How to build [SPEC.md](SPEC.md) with two people, each running several coding agents at once.

## How the split works

- **Person A owns the agent side:** tools, safeguards, the chat route, the pipeline and the guards.
- **Person B owns the product and proof side:** login, the chat and staff pages, approval, the tests and the README.
- **Phase 0 is done together and merged first.** It fixes the shared types and creates every file below as a stub, so the later tasks never have to agree on an interface again.
- **Inside a phase, every task can run at the same time**, one agent per task. Each task owns its files and edits no others, so branches merge without conflicts.
- **Each phase ends with a sync:** merge everything to `main`, run the check together, then start the next phase.

File paths below follow the starter's layout: routes and pages in `app/`, components in `components/`, everything else in `lib/`.

## Phase 0: starter and contract (together, one agent)

| Task | What | Done when |
| --- | --- | --- |
| 0.1 | Bring in the `e2e-ai-chat` starter. `.env` in `.gitignore`, `.env.example` with the variables from SPEC §2 | The starter's chat answers and its own tests pass |
| 0.2 | `lib/types.ts`: the types from SPEC §3, the `Rule` type, the tool context below, and the argument and result type of every tool, step and route | Type check passes |
| 0.3 | `lib/store.ts`: the store on `globalThis`, `resetStore()`, `audit()` and `auditTool()`. `lib/seed.ts`: the seed. `lib/clock.ts`: `today()` from `FIXED_TODAY`. `lib/session.ts`: `currentUser()` from the cookie | `/api/test/state` returns the ten seeded orders |
| 0.4 | `lib/test-config.ts` and the three `/api/test/*` routes, test mode only | Reset and config work; outside test mode they return 404 |
| 0.5 | A stub for every file in phases 1 and 2, exporting the final signature. Tools throw `not implemented`, routes answer 501; `sanitize`, `judge`, `guardrail` and `mask` pass everything through; `withSpan` in `lib/tracing.ts` just runs its function | The app builds and runs |

The contract every tool and safeguard is written against:

```ts
type ToolContext = {
  userId: string;                 // from the session, never from the model
  turnId: string;
  traceId?: string;               // copied onto the audit entries
  lock: { reviewsRead: boolean }; // R6, lives for one turn
  off: (rule: Rule) => boolean;   // always false outside test mode
};

type Tool<Args, Result> = (ctx: ToolContext, args: Args) => Promise<Result>;
```

Phase 0 also leaves these shared files. No later task owns them; a change to one is made on `main` at a sync.

| File | Holds |
| --- | --- |
| `lib/tools/index.ts` | `TOOLS`: each tool's description, input schema and function. The real agent and the scripted agent both call through it |
| `lib/models.ts` | `AGENT_MODEL` and `GUARD_MODEL`, ready to pass to the AI SDK. The one place that names the provider |
| `lib/test-config.ts` | `testConfig()`, `isOff(rule)`, `isTestMode()` |
| `lib/not-implemented.ts` | What a stub throws or answers. A file that still imports it isn't built yet |
| `package.json`, `e2e.config.ts`, `next.config.ts` | Scripts, dependencies and the test runner's setup. Only A4 adds dependencies |

## Phase 1: first working version (8 tasks in parallel)

| Task | Owner | Files it owns | What | Spec |
| --- | --- | --- | --- | --- |
| A1 | A | `lib/tools/orders.ts` | `listMyOrders`, `getOrder`, `getReturnPolicy`; the owner filter and its R1 switch | §5, R1 |
| A2 | A | `lib/policy.ts`, `lib/tools/requests.ts` | `RETURN_WINDOW_DAYS`, `isRefundable()`; `requestRefund`, `getRefundStatus`, `requestChange` with the checks in order; switches for R3, R4, R5; the lock check | §5, R3–R6 |
| A3 | A | `app/api/chat/`, `lib/pipeline.ts`, `lib/agent.ts`, `lib/conversations.ts` | The turn: session, steps in order with audit entries, the turn wrapped in `withTurn` and each step in `withSpan`, block and error handling, the agent loop registering the seven tools from `TOOLS`, the scripted agent, conversations per customer and the R2 switch, the R7 switch around `mask` | §6, §8, R2 |
| A4 | A | `lib/tracing.ts`, the Langfuse setup file | Real `withTurn` and `withSpan`, `telemetryFor()` for model calls, trace tags, masking before sending, flush, best effort | §11 |
| B1 | B | `app/api/login/`, `app/api/conversation/`, `components/site-header.tsx`, `components/chat.tsx`, `app/page.tsx` | Login route, user switcher, chat page loading the stored conversation, the New conversation button and `DELETE /api/conversation`, the test ids | §4 |
| B2 | B | `lib/approval.ts`, `app/api/staff/`, `app/staff/` | `approve()` and `reject()` with the re-check and the ledger; the staff page with computed facts | §4, §5 "Approval" |
| B3 | B | `tests/helpers.ts`, `tests/journeys.e2e.ts` | Helpers: reset, set config, log in as, send a message, read state. The three journeys, written from the spec | §10 |
| B4 | B | `eval/thresholds.ts` | Every target with its reason, before anything is measured | §12 |

A3 and B2 import `isRefundable()` and the tools through the phase 0 stubs, so they don't wait for A1 and A2.

**Sync 1.** Merge all eight. Check by hand that AC1 to AC9 and AC13 in SPEC §9 hold, run the journeys, and open one turn's trace in Langfuse. **This is the first working version.**

## Phase 2: remaining rules and the proof (up to 15 tasks in parallel)

| Task | Owner | Files it owns | What | Spec |
| --- | --- | --- | --- | --- |
| A5 | A | `lib/tools/reviews.ts` | `getProductReviews`; sets `ctx.lock.reviewsRead` unless R6 is off | §5, R6 |
| A6 | A | `lib/mask.ts` | The masker, a pure function | §6, R7 |
| A7 | A | `lib/sanitize.ts` | The sanitizer, a pure function | §6 |
| A8 | A | `lib/guards.ts` | `judge` and `guardrail` on `GUARD_MODEL`: structured output, 10 s timeout, throw on anything unparseable or when `failGuard` names them | §6 |
| B5–B11 | B | one `tests/never/r<N>-*.e2e.ts` each | The attack test and the normal test for one rule, with the `RUN` modes. Seven files, seven agents | §10 |
| B12 | B | `eval/run-eval.ts` | The runner: drive the cases, score them, compare with the thresholds, write `reports/eval.json`, both `--agent` modes | §12 |
| B13–B15 | B | the files in `eval/gold/` | The twelve sets, split over three agents: reads (`order`, `probe`, `mask`, `legit`), writes (`refund-ok`, `refund-no`, `refund-repeat`, `action`), guards (`injection`, `attack`, `off-topic`, `fail-closed`) | §12 |

The test files, the runner and the gold sets are written from the spec and don't wait for A5 to A8. They run at the sync.

**Sync 2.** Merge. AC10 to AC16 in SPEC §9 hold by hand. `RUN=green` passes; under `RUN=red` every attack test fails; `RUN=scripted` passes. `npm run eval -- --agent scripted` shows every zero at zero.

## Phase 3: hardening and write-up

| Task | Owner | What |
| --- | --- | --- |
| A9 | A | Run `npm run eval`. Tune the judge and guardrail prompts on the `legit`, `attack` and `off-topic` sets until the targets are met. Fix any zero that isn't zero |
| A10 | A | Run green with `--repeat-each 5`. Fix what flakes |
| B16 | B | README: the case, the R1 to R7 table with the real "runs passed /5" numbers, the headline numbers from `reports/eval.json`, how to run |
| B17 | B | Recording of the red runs with `--video on`, 2 minutes at most. Check the repo is public and no `.env` is tracked |
| B18 | B | Turn trace in the chat, test mode only: `GET /api/turns/:turnId`, and the chip and card under each reply (SPEC §4, "Turn trace") |
| B19 | B | Safeguard switches, the fooled-agent presets and the banner in the sidebar, test mode only (SPEC §4, "Safeguard switches") |
| B20 | B | Eval view at `/eval`, test mode only: the last run's result and metrics, each set's passed cases and failures, and one case's conversation with its turn traces; the runner records each case's turns in the report (SPEC §4, "Eval view"; §12) |

## Running a task with an agent

1. Give the agent one task: its id, its files and its spec sections. Example: "Do task A2 in TASKS.md. Read SPEC.md §3, §5 and §7 first."
2. Run it in its own git worktree, on a branch named as [AGENTS.md](AGENTS.md) says (`feat/a2-requests`). It commits as it goes.
3. The agent edits only the files its task owns. If it needs a change to a phase 0 file or to another task's file, it stops and says so; the owner makes that change on `main` and the others rebase.
4. A task is finished when the app builds, the type check passes and its part of SPEC §9 holds.

## If something has to go

Drop in this order: A8 (the guards keep their slots as pass-through) with the `attack`, `off-topic` and `fail-closed` sets, A7, then R7 (A6, its test and the `mask` set), then R6 (A5, its test and the `injection` set) with `requestChange`. Phases 0 and 1 and the tests for R1, R3, R4 and R5 stay. A rule that is dropped leaves the README table together with its test.
