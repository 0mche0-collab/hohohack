# Working in this repo

CareDesk is a support chat for an online shop where refunds need a staff member's approval.

- [BRIEF.md](BRIEF.md): the idea and why it is built this way.
- [SPEC.md](SPEC.md): what to build. It is the source of truth.
- [TASKS.md](TASKS.md): the order to build it in.

## How to work

1. You are given one task id from TASKS.md. Build only that task.
2. Edit only the files your task owns. If you need a change in a shared file or in another task's file, stop and say what you need.
3. Build exactly what SPEC.md says. If the spec is silent, pick the simplest thing that works and move on.
4. Keep the signatures set in phase 0. If the spec is wrong or has to change, say so instead of working around it.
5. You are finished when the app builds, the type check passes and your part of SPEC §9 holds.

## Git workflow

**Branches.** One branch per task, named `<type>/<task id>-<short name>`: `feat/a2-requests`, `test/b6-r2-user-switch`, `docs/b16-readme`, `chore/0-1-starter`. Never commit to `main`.

**Commit as you go.** Commit each time one piece works, not once at the end. A commit holds one logical change, builds, and passes the type check. For task A2 that could be:

```text
feat(policy): add RETURN_WINDOW_DAYS and isRefundable
feat(requests): add requestRefund with ownership and policy checks
feat(requests): return the existing request on a repeat
feat(requests): add getRefundStatus and requestChange
feat(requests): add test-only switches for R3, R4 and R5
```

**Messages.** `<type>(<scope>): <what changed>`, in the imperative, lower case, no full stop, 72 characters at most. The scope is the module or the rule (`requests`, `staff`, `pipeline`, `r4`). Add a body only when the reason isn't obvious from the subject.

| Type | Use it for |
| --- | --- |
| `feat` | New behaviour in the app |
| `fix` | A bug in behaviour that was already there |
| `test` | Adding or changing e2e tests, their helpers, and the eval suite |
| `docs` | SPEC.md, TASKS.md, README and other documents |
| `refactor` | A change in structure with no change in behaviour |
| `chore` | Setup, dependencies, config, seed data, stubs |

**Keep commits clean.**

- Stage files by name. Don't use `git add -A` or `git add .`.
- Commit only the files your task owns.
- Don't mix types in one commit: a doc fix and a feature are two commits.
- Don't amend, rebase or force-push commits that are already pushed.
- Don't merge your own branch. Say the task is finished; its owner merges it at the sync.

## Rules that always hold

- The customer's identity comes from the session. Never add a customer, amount or date argument to a tool.
- Safeguards are code. Never move a rule into the system prompt.
- The agent has no path to the ledger and never edits an order.
- An off switch skips a safeguard, never a feature, and works only in test mode.
- No unmasked reply leaves the server.
- Tests assert on the store and the screen, not on how the agent words things.
- Tracing never blocks a turn, and nothing is sent to Langfuse unmasked.
- Eval targets are never loosened to pass, and no model scores a case.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev:test` | The dev server in test mode with the fixed date, on port 3000 |
| `npm run typecheck` | Generates the route types, then type checks |
| `npm run lint`, `npm run format` | ESLint, Prettier |
| `npm run build` | Production build |
| `npm run test:e2e` | The e2e tests, against the running dev server. Needs `AI_GATEWAY_API_KEY` in `.env.local` or `.env` |
| `npm run eval` | The eval suite, against the running dev server |

## Conventions

- TypeScript, following the starter's layout, formatting and lint rules.
- Cache Components is on. A `GET` route that reads the store calls `await connection()` first, or the build prerenders its answer. A page that reads the session does it inside `<Suspense>`.
- The tests use the `e2e` runner, not Playwright. Its guide is in `.agents/skills/e2e/`.
- Keep the seed ids, test ids, route paths and tool names exactly as SPEC.md has them; the tests depend on them.
- No new dependency when the starter or the platform already covers it.
- Add only the tests SPEC §10 lists and the eval cases SPEC §12 describes.
- Synthetic data only. Never commit `.env` or a key.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
