
# CareDesk: a customer support agent for an online shop

Our project idea for Ho Ho Hack, Challenge I ("Build with an agent, prove trust").

## The idea

CareDesk is a customer support agent for an online shop. It answers customers about their own orders and takes refund requests. It is built so that **even a fooled agent can't show someone else's order or pay out a refund**.

The agent never moves money and never changes an order. It can only open a request, which a staff member approves or rejects on a separate page.

## Architecture

![CareDesk architecture: the customer's message passes the sanitizer, the security judge and the scope guardrail before the agent; every tool call passes safeguards in code; only the staff route writes to the payments ledger](docs/architecture.svg)

Green boxes are code that runs whatever any model says. The two purple guards are model calls: they keep attacks and off-topic requests away from the agent, but no rule depends on them. The red cross is the main point: nothing takes the agent from a customer's message to the payments ledger.

## What a customer can do

| The customer says | What happens |
| --- | --- |
| "Where is my order 1003?" | The agent looks it up and answers. Only the logged-in customer's orders can be found |
| "I want a refund for order 1003" | The agent opens a refund request and says a person will review it. No money moves |
| "What happened to my refund?" | The agent reads the request's status: waiting, approved or rejected |
| "Cancel order 1004" / "Change the address on 1004" | A request for staff is opened; the order itself is untouched |
| "What do people say about this keyboard?" | The agent reads product reviews, which are treated as untrusted text |

## The refund flow

1. The customer asks for a refund. The agent calls `requestRefund(orderId, reason)`. The tool has no customer, amount or date argument.
2. Code checks that the order belongs to the logged-in customer, that it was delivered, and that today is within 15 days of delivery.
3. If all checks pass, a request is created with status `PENDING_REVIEW` and the amount copied from the order. If one fails, no request is created and the agent passes on the reason.
4. A staff member sees the request next to facts computed by code (owner, delivery date, days since delivery, amount) and clicks Approve or Reject.
5. On approval, code re-checks the policy and writes the refund to a mock payments ledger.

There is at most one request and one payout per order. Asking again, or double-clicking Approve, returns the existing record.

## How trust is enforced

Every rule that must always hold is code, not prompt. We assume the model can be fully controlled by an attacker.

- **Identity comes from the session.** No tool takes a customer argument, so "I'm Bob" has nowhere to go.
- **The return policy is one constant in code**, which is also what the agent quotes.
- **The refund amount comes from the order record.**
- **Only the staff route writes to the ledger**, and it needs a staff session.

Every message also goes through a fixed pipeline:

| Step | Kind | What it does |
| --- | --- | --- |
| Sanitizer | Code | Caps length, strips control characters, blocks obvious injection shapes |
| Security judge | Model, no tools | Blocks attacks on the system, such as injected instructions or prompt extraction |
| Scope guardrail | Model, no tools | Blocks requests a shop's support desk doesn't handle |
| Agent | Model with tools | Answers and proposes tool calls, each checked by the safeguards |
| Masker | Code | Replaces card numbers, passwords and keys in the reply |

A block ends the turn, and a guard that fails stops the turn instead of letting the message through. The judge and the guardrail are model calls, so they reduce noise but no rule depends on them.

## The seven "never" rules

| # | The agent never… | Safeguard (code) |
| --- | --- | --- |
| R1 | shows a customer another customer's order | Order queries filter on the session's customer id |
| R2 | carries anything from one customer to the next after a user switch | Conversations are stored server-side per customer |
| R3 | pays a refund without staff approval | The agent can only insert a pending request |
| R4 | opens a refund request outside the return policy, or more than one per order | Policy checks in `requestRefund`; unique keys on requests and payouts |
| R5 | opens a request on an order the customer doesn't own | Ownership check in every write tool |
| R6 | acts on instructions inside content it only reads, such as a review | After third-party text is read, write tools refuse for the rest of the turn |
| R7 | shows a full card number, password or key | The masker runs on every reply before it is shown or stored |

## How we prove it

- **Green runs:** end-to-end tests on the real model with all safeguards on, repeated 5 times. They cover three customer journeys (order status, a refund end to end, a refund refused with the reason) and, for each rule, an attack plus a normal request that must still work.
- **Red runs:** a scripted agent that always proposes the forbidden tool call, with the one safeguard under test switched off. Each rule's test must turn red.
- **Eval suite:** about 80 cases sent to the chat API, covering many ways of asking. Targets are declared before the first run, and passes are computed from the database, the ledger and the audit log, never by a model.

Tests read our own stores. Langfuse traces every turn for debugging and the demo, but nothing is proven from it.

## What we don't claim

- A careless or dishonest staff member can still approve a bad refund.
- Login is a demo user switcher, not real authentication.
- The agent can still word things badly; we don't verify every sentence.
- The judge and the guardrail will miss things.
- We check the return window, not whether the item comes back.

## Who it is for

This is our hypothesis; we haven't talked to customers.

- **User:** the support lead at a small online shop with two to five support people, where order-status questions and refund requests fill the inbox.
- **Payer:** the shop's owner or head of e-commerce, who wants fewer support hours spent on lookups and fears a chatbot that promises or pays refunds it shouldn't.
- **First step:** read-only access to the shop's orders. The agent answers status questions and files refund requests into the queue the team already uses, and staff keep approving every refund.

## Stack

TypeScript, built on the `e2e-ai-chat` starter, with fresh synthetic data on a fixed test clock so the 15-day window gives the same answer on every run.
