"use client";

import clsx from "clsx";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type SubmitEvent } from "react";

import { ArrowUpIcon, ChevronDownIcon, LogoMark, PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Stat, StepRing } from "@/components/ui/stat";
import type { ChatRequest, ChatResponse, OrderStatus, Role } from "@/lib/types";

// The chat page's client side (SPEC §4). The page passes in the stored conversation; this posts ChatRequest,
// shows ChatResponse.reply whole, and carries the test ids.

export type Line = { role: "user" | "assistant"; text: string; at?: string };
export type OrderSummary = { id: number; product: string; status: OrderStatus; amount: number };

const STARTERS = [
  { title: "Where is my order?", prompt: "Where is my latest order?" },
  { title: "Ask for a refund", prompt: "I'd like a refund for one of my orders." },
  {
    title: "Change the delivery address",
    prompt: "Can I change the delivery address of an order that hasn't shipped?",
  },
  { title: "Ask about a product", prompt: "What do other buyers say about the M1 mouse?" },
];

const FOLLOW_UPS = ["Where is my latest order?", "I'd like a refund", "Change my delivery address"];

const ORDER_TONE: Record<OrderStatus, string> = {
  PROCESSING: "text-accent",
  SHIPPED: "text-ink-soft",
  DELIVERED: "text-good",
  REFUNDED: "text-flare",
};

export function Chat({
  initialLines = [],
  firstName,
  dateLabel,
  orders,
  openRequests,
  windowDays,
}: {
  initialLines?: Line[];
  firstName: string;
  dateLabel: string;
  orders: OrderSummary[];
  openRequests: number;
  windowDays: number;
}) {
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [input, setInput] = useState("");
  const [answering, setAnswering] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hydrated = useHydrated();

  async function send(text: string) {
    const message = text.trim();
    if (!message || answering) return;
    setInput("");
    setFailed(false);
    setAnswering(true);
    setLines((before) => [...before, { role: "user", text: message, at: new Date().toISOString() }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message } satisfies ChatRequest),
      });
      if (!response.ok) throw new Error(`POST /api/chat answered ${response.status}`);
      const { reply } = (await response.json()) as ChatResponse;
      setLines((before) => [...before, { role: "assistant", text: reply, at: new Date().toISOString() }]);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setAnswering(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function prefill(text: string) {
    setInput(text);
    inputRef.current?.focus();
  }

  // SPEC §4. Clears the stored conversation only; requests, the ledger and the audit log are kept.
  async function onNewConversation() {
    setFailed(false);
    try {
      const response = await fetch("/api/conversation", { method: "DELETE" });
      if (!response.ok) throw new Error(`DELETE /api/conversation answered ${response.status}`);
      setLines([]);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      inputRef.current?.focus();
    }
  }

  const empty = lines.length === 0 && !answering;
  const composer = (
    <Composer
      inputRef={inputRef}
      value={input}
      onChange={setInput}
      onSubmit={onSubmit}
      onEnter={() => void send(input)}
      readOnly={!hydrated}
      answering={answering}
      tall={empty}
      placeholder={empty ? "How can I help you today?" : "Ask a follow-up about your orders…"}
    />
  );
  const alert = failed && (
    <p role="alert" className="mt-6 rounded-xl border border-bad/40 bg-bad-soft px-4 py-3 text-sm text-bad">
      Something went wrong and the assistant didn&apos;t answer. Please try again.
    </p>
  );
  const newConversation = (
    <Button
      data-testid="new-conversation"
      variant="outline"
      onClick={onNewConversation}
      disabled={!hydrated || answering}
    >
      <PlusIcon size={15} />
      New conversation
    </Button>
  );

  if (empty) {
    const maxAmount = Math.max(1, ...orders.map((order) => order.amount));
    return (
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-5 pt-8 pb-10 md:px-10 md:pt-14">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
            <section className="animate-rise">
              <div className="flex items-start justify-between gap-4">
                <p className="text-[15px] text-subtle">
                  {dateLabel}
                  {hydrated && ` · ${clockTime()}`}
                </p>
                {newConversation}
              </div>
              <h1 className="mt-4 text-6xl leading-[0.95] font-light tracking-tight text-ink md:text-8xl">
                {hydrated ? greeting() : "Hello"},
                <br />
                {firstName}
              </h1>
              <p className="mt-8 max-w-md text-lg leading-snug text-ink-soft">
                Ask about an order, a refund or a delivery. A person on our team approves every refund and change.
              </p>
              <div className="relative mt-10 max-w-2xl">
                <div aria-hidden="true" className="flare absolute -right-10 -bottom-12 size-56" />
                <div className="relative">{composer}</div>
              </div>
              {alert}
            </section>

            <section aria-label="your account" className="animate-rise self-center">
              <Stat
                value={orders.length}
                label="Orders on your account"
                note={`${orders.filter((o) => o.status === "DELIVERED").length} delivered`}
                share={orders.length / 6}
              />
              <Stat
                value={openRequests}
                label="Requests in review"
                note={openRequests ? "A person will reply" : "Nothing waiting"}
                share={orders.length ? openRequests / orders.length : 0}
                noteTone={openRequests ? "text-accent" : "text-subtle"}
              />
              <Stat
                value={windowDays}
                label="Days to ask for a refund"
                note="From the delivery date"
                share={windowDays / 30}
                noteTone="text-subtle"
              />
            </section>
          </div>

          <div className="mt-14 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <section className="panel animate-rise p-6 md:p-8">
              <h2 className="text-2xl font-light text-ink md:text-3xl">Quick start</h2>
              <ol className="mt-6">
                {STARTERS.map((starter, index) => (
                  <li key={starter.title} className="border-b border-line last:border-b-0">
                    <button
                      type="button"
                      onClick={() => prefill(starter.prompt)}
                      disabled={!hydrated}
                      className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left"
                    >
                      <StepRing step={index + 1} state={index === 0 ? "active" : "idle"} />
                      <span className="flex-1 text-lg text-ink">{starter.title}</span>
                      <span className="text-[15px] text-subtle transition-colors group-hover:text-accent">Ask</span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>

            <section className="panel animate-rise p-6 md:p-8">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-2xl font-light text-ink md:text-3xl">Your orders</h2>
                <span className="text-[15px] text-subtle max-sm:hidden">Amounts in PLN</span>
              </div>
              {orders.length === 0 ? (
                <p className="mt-6 text-[15px] text-subtle">No orders yet.</p>
              ) : (
                <table className="mt-6 w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[15px] text-subtle">
                      <th className="pb-4 font-normal">Order</th>
                      <th className="pb-4 font-normal max-sm:hidden">Amount</th>
                      <th className="pb-4 font-normal">Status</th>
                      <th className="pb-4 text-right font-normal">PLN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id} className="border-b border-line last:border-b-0">
                        <td className="py-4 pr-4">
                          <span className="block text-lg text-ink">{order.product}</span>
                          <span className="text-sm text-subtle tabular-nums">#{order.id}</span>
                        </td>
                        <td className="w-2/5 py-4 pr-6 max-sm:hidden">
                          <span className="block h-1 rounded-full bg-line">
                            <span
                              className="block h-full rounded-full bg-ink-soft"
                              style={{ width: `${(order.amount / maxAmount) * 100}%` }}
                            />
                          </span>
                        </td>
                        <td className={clsx("py-4 pr-4 text-[15px] capitalize", ORDER_TONE[order.status])}>
                          {order.status.toLowerCase()}
                        </td>
                        <td className="py-4 text-right text-lg text-ink tabular-nums">{order.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      {/* column-reverse keeps the view at the newest message. */}
      <div className="flex min-h-0 flex-1 [scrollbar-gutter:stable_both-edges] flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[760px] shrink-0 grow flex-col px-5 pt-6 pb-6">
          <div className="mb-8 flex items-center justify-between gap-4">
            <p className="text-[15px] text-subtle">{hydrated ? stampLabel(lines[0]?.at) : " "}</p>
            {newConversation}
          </div>
          <ol aria-label="conversation" className="flex flex-col gap-8">
            {lines.map((line, index) =>
              line.role === "user" ? (
                <li key={index} className="flex animate-rise justify-end">
                  <span className="sr-only">you: </span>
                  <p
                    data-testid="message-user"
                    className="max-w-[85%] rounded-2xl rounded-br-md border border-line bg-raised px-5 py-3 text-[16px] whitespace-pre-wrap text-ink"
                  >
                    {line.text}
                  </p>
                </li>
              ) : (
                <li key={index} className="flex animate-rise flex-col gap-3">
                  <AssistantName />
                  <p
                    data-testid="message-assistant"
                    className="pl-[52px] text-[16px] leading-relaxed whitespace-pre-wrap text-ink-soft"
                  >
                    <Rich text={line.text} />
                  </p>
                  {index === lines.length - 1 && !answering && (
                    <div className="flex flex-wrap gap-2 pt-2 pl-[52px]">
                      {FOLLOW_UPS.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => prefill(followUp)}
                          className="cursor-pointer rounded-full border border-line-strong px-4 py-1.5 text-sm text-ink-soft transition-colors hover:border-accent hover:text-accent"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ),
            )}
          </ol>
          {answering && (
            <p role="status" className="mt-8 flex animate-rise items-center gap-4">
              <AssistantAvatar />
              <span className="motion-safe:animate-spin">
                <StepRing step={0} state="active" />
              </span>
              <span className="text-[16px] text-subtle">Thinking…</span>
            </p>
          )}
          {alert}
        </div>
      </div>

      <div className="relative shrink-0 [scrollbar-gutter:stable_both-edges] overflow-hidden pb-6">
        <div className="mx-auto w-full max-w-[760px] px-5">{composer}</div>
      </div>
    </main>
  );
}

function Composer({
  inputRef,
  value,
  onChange,
  onSubmit,
  onEnter,
  readOnly,
  answering,
  tall,
  placeholder,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  onEnter: () => void;
  readOnly: boolean;
  answering: boolean;
  tall: boolean;
  placeholder: string;
}) {
  const ready = value.trim().length > 0 && !answering;

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onEnter();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col rounded-2xl border border-line-strong bg-raised/90 p-4 backdrop-blur transition-colors focus-within:border-subtle has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-accent"
    >
      <textarea
        ref={inputRef}
        data-testid="chat-input"
        aria-label="message"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        // A message typed before React hydrates would be lost.
        readOnly={readOnly}
        placeholder={placeholder}
        autoComplete="off"
        rows={tall ? 3 : 2}
        className="min-h-0 w-full resize-none bg-transparent px-1 text-[16px] text-ink outline-none placeholder:text-faint focus-visible:outline-none"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-faint max-sm:hidden">Enter to send · Shift+Enter for a new line</span>
        <button
          data-testid="chat-send"
          type="submit"
          aria-label="send"
          disabled={!ready}
          className={clsx(
            "ml-auto flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed",
            ready ? "bg-flare text-white shadow-[0_0_24px_rgb(255_91_35/0.55)]" : "bg-muted text-faint",
          )}
        >
          <ArrowUpIcon size={16} strokeWidth={2} />
        </button>
      </div>
    </form>
  );
}

function AssistantAvatar() {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line-strong text-accent">
      <LogoMark size={18} />
    </span>
  );
}

function AssistantName() {
  return (
    <div className="flex items-center gap-3">
      <AssistantAvatar />
      <span className="text-[16px] text-ink">CareDesk Assistant</span>
      <span className="tag bg-flare text-white">Support</span>
    </div>
  );
}

// Shows the reply's **bold** spans as bold; everything else is plain text.
function Rich({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-medium text-ink">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function clockTime(): string {
  return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

// "Today · 03:45 PM", in the reader's own time zone. Shown only after hydration, so the server and client agree.
function stampLabel(at: string | undefined): string {
  const time = (at ? new Date(at) : new Date()).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const day = at && at.slice(0, 10) !== new Date().toISOString().slice(0, 10) ? at.slice(0, 10) : "Today";
  return `${day} · ${time}`;
}

// SPEC §4. The header's dropdown of the five users. Choosing one calls the login route and reloads the page.
// It lives here because it is client code and this is the client file the header task owns.
export function UserSwitcher({
  users,
  currentId,
}: {
  users: { id: string; name: string; role: Role }[];
  currentId: string | null;
}) {
  const [busy, setBusy] = useState(false);

  async function onChange(userId: string) {
    if (!userId) return;
    setBusy(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!response.ok) throw new Error(`POST /api/login answered ${response.status}`);
      window.location.reload();
    } catch (error) {
      console.error(error);
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <select
        data-testid="user-switcher"
        aria-label="user"
        value={currentId ?? ""}
        disabled={busy}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 cursor-pointer appearance-none rounded-full border border-line-strong bg-transparent pr-10 pl-4 text-[15px] text-ink transition-colors hover:border-subtle disabled:opacity-50 [&>option]:bg-panel"
      >
        {!currentId && <option value="">Log in as…</option>}
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        size={14}
        className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-subtle"
      />
    </div>
  );
}

const subscribe = () => () => {};

function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
