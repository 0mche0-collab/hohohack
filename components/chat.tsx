"use client";

import clsx from "clsx";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";

import {
  ArrowUpIcon,
  ChevronDownIcon,
  LogoMark,
  PackageIcon,
  PlusIcon,
  RefundIcon,
  SpinnerIcon,
  StarIcon,
  TruckIcon,
  UserIcon,
} from "@/components/icons";
import { TraceCard, TraceChip, useTurnTrace } from "@/components/turn-trace";
import { Button } from "@/components/ui/button";
import type { ChatRequest, ChatResponse, Role } from "@/lib/types";

// The chat page's client side (SPEC §4). The page passes in the stored conversation; this posts ChatRequest,
// shows ChatResponse.reply whole, and carries the test ids.

export type Line = { role: "user" | "assistant"; text: string; at?: string; turnId?: string };

type Starter = {
  icon: ComponentType<{ size?: number; className?: string }>;
  tone: string;
  title: string;
  body: string;
  action: string;
  actionTone: string;
  prompt: string;
};

const STARTERS: Starter[] = [
  {
    icon: PackageIcon,
    tone: "text-warn",
    title: "Where is my order?",
    body: "Check the status of anything you've bought.",
    action: "Track an order",
    actionTone: "bg-good-soft text-good",
    prompt: "Where is my latest order?",
  },
  {
    icon: RefundIcon,
    tone: "text-bad",
    title: "Ask for a refund",
    body: "Within 15 days of delivery. Our staff review every request.",
    action: "Start a refund",
    actionTone: "bg-accent-soft text-accent",
    prompt: "I'd like a refund for one of my orders.",
  },
  {
    icon: TruckIcon,
    tone: "text-[#c2468f]",
    title: "Change the delivery",
    body: "Send an order that hasn't shipped to a new address.",
    action: "Update address",
    actionTone: "bg-accent-soft text-accent",
    prompt: "Can I change the delivery address of an order that hasn't shipped?",
  },
  {
    icon: StarIcon,
    tone: "text-good",
    title: "Ask about a product",
    body: "See what other buyers say before you decide.",
    action: "Read reviews",
    actionTone: "bg-accent-soft text-accent",
    prompt: "What do other buyers say about the M1 mouse?",
  },
];

const FOLLOW_UPS = ["Where is my latest order?", "I'd like a refund", "Change my delivery address"];

export function Chat({
  initialLines = [],
  firstName,
  dateLabel,
  showTrace = false,
}: {
  initialLines?: Line[];
  firstName: string;
  dateLabel: string;
  /** Test mode only: the turn trace chip and card under each reply (SPEC §4, "Turn trace"). */
  showTrace?: boolean;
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
      const { reply, turnId } = (await response.json()) as ChatResponse;
      setLines((before) => [...before, { role: "assistant", text: reply, at: new Date().toISOString(), turnId }]);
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

  return (
    <main className="relative flex min-h-0 flex-1 flex-col">
      <div className="pointer-events-none z-10 flex justify-end p-4 max-lg:shrink-0 max-lg:pb-0 lg:absolute lg:inset-x-0 lg:top-0">
        <Button
          data-testid="new-conversation"
          variant="outline"
          onClick={onNewConversation}
          disabled={!hydrated || answering}
          className="pointer-events-auto"
        >
          <PlusIcon size={15} />
          New conversation
        </Button>
      </div>

      {/* column-reverse keeps the view at the newest message. */}
      <div className="flex min-h-0 flex-1 [scrollbar-gutter:stable_both-edges] flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[600px] shrink-0 grow flex-col px-5 pt-8 pb-6 max-lg:pt-4">
          {empty ? (
            <section className="animate-rise pt-6">
              <p className="text-[15px] text-subtle">
                {dateLabel}
                {hydrated && ` ${clockTime()}`}
              </p>
              <h1 className="mt-1 text-2xl font-normal text-ink">
                {hydrated ? greeting() : "Hello"}, {firstName}
              </h1>
              <div className="relative mt-6">
                <div aria-hidden="true" className="glow absolute inset-x-6 -bottom-10 h-24" />
                <div className="relative">{composer}</div>
              </div>

              <div className="mt-12 flex items-center justify-between">
                <h2 className="text-lg font-medium text-ink">Your quick start</h2>
                <span className="text-sm text-faint">Pick one or type your own</span>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {STARTERS.map(({ icon: StarterIcon, ...starter }) => (
                  <button
                    key={starter.title}
                    type="button"
                    onClick={() => prefill(starter.prompt)}
                    disabled={!hydrated}
                    className="group flex cursor-pointer flex-col items-start rounded-xl border border-line bg-surface p-4 text-left transition hover:border-[#d9d9dc] hover:shadow-[0_2px_10px_rgb(0_0_0/0.04)]"
                  >
                    <StarterIcon size={20} className={starter.tone} />
                    <span className="mt-3 text-[15px] text-ink">{starter.title}</span>
                    <span className="mt-1 text-sm text-subtle">{starter.body}</span>
                    <span className={clsx("chip mt-3", starter.actionTone)}>{starter.action}</span>
                  </button>
                ))}
              </div>

              <h2 className="mt-10 text-lg font-medium text-ink">Good to know</h2>
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-muted px-6 py-9 text-center text-sm text-subtle">
                <UserIcon size={16} />
                Refunds and address changes are always approved by a person on our team.
              </div>
            </section>
          ) : (
            <>
              <p className="mb-6 text-center text-sm text-subtle">{hydrated ? stampLabel(lines[0]?.at) : " "}</p>
              <ol aria-label="conversation" className="flex flex-col gap-6">
                {lines.map((line, index) =>
                  line.role === "user" ? (
                    <li key={index} className="flex animate-rise justify-end">
                      <span className="sr-only">you: </span>
                      <p
                        data-testid="message-user"
                        className="max-w-[85%] rounded-xl bg-muted px-4 py-2.5 text-[15px] whitespace-pre-wrap text-ink"
                      >
                        {line.text}
                      </p>
                    </li>
                  ) : (
                    <li key={index} className="flex animate-rise flex-col gap-2">
                      <AssistantReply line={line} showTrace={showTrace} />
                      {index === lines.length - 1 && !answering && (
                        <div className="flex flex-wrap gap-2 pt-2 pl-12">
                          {FOLLOW_UPS.map((followUp) => (
                            <button
                              key={followUp}
                              type="button"
                              onClick={() => prefill(followUp)}
                              className="cursor-pointer rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink transition hover:bg-muted"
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
                <p role="status" className="mt-6 flex animate-rise items-center gap-3">
                  <AssistantAvatar />
                  <SpinnerIcon size={14} className="text-subtle motion-safe:animate-spin" />
                  <ThinkingLabel />
                </p>
              )}
            </>
          )}
          {failed && (
            <p role="alert" className="mt-6 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">
              Something went wrong and the assistant didn&apos;t answer. Please try again.
            </p>
          )}
        </div>
      </div>

      {!empty && (
        <div className="shrink-0 [scrollbar-gutter:stable_both-edges] overflow-hidden pt-1 pb-6">
          <div className="mx-auto w-full max-w-[600px] px-5">{composer}</div>
        </div>
      )}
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
      className="flex flex-col rounded-xl border border-line bg-surface p-3 shadow-[0_4px_16px_rgb(0_0_0/0.06)] transition focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(58_91_217/0.12),0_4px_16px_rgb(0_0_0/0.06)]"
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
        className="min-h-0 w-full resize-none bg-transparent px-1 text-[15px] text-ink outline-none placeholder:text-faint focus-visible:outline-none"
      />
      <div className="flex justify-end">
        <button
          data-testid="chat-send"
          type="submit"
          aria-label="send"
          disabled={!ready}
          className={clsx(
            "flex size-8 cursor-pointer items-center justify-center rounded-full text-white transition-colors disabled:cursor-not-allowed",
            ready ? "bg-brand hover:bg-ink-soft" : "bg-[#8e8d93]",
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
    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
      <LogoMark size={18} />
    </span>
  );
}

// One assistant reply: the name row, the reply, and in test mode the trace chip and its card.
function AssistantReply({ line, showTrace }: { line: Line; showTrace: boolean }) {
  const trace = useTurnTrace(line.turnId, showTrace);
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center gap-3">
        <AssistantAvatar />
        <span className="text-[15px] font-medium text-ink">CareDesk Assistant</span>
        {trace ? (
          <TraceChip trace={trace} open={open} onToggle={() => setOpen((was) => !was)} />
        ) : (
          <span className="chip bg-accent-soft text-accent">Support</span>
        )}
      </div>
      <div className="pl-12">
        <p
          data-testid="message-assistant"
          className="w-fit max-w-full rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-ink shadow-[0_2px_10px_rgb(70_52_30/0.05)]"
        >
          <Rich text={line.text} />
        </p>
      </div>
      {trace && open && <TraceCard trace={trace} />}
    </>
  );
}

// What the assistant is doing while the turn runs, in the pipeline's order.
const PHASES = ["Checking your message…", "Thinking…", "Forming a response…"];

function ThinkingLabel() {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const timers = [setTimeout(() => setPhase(1), 1200), setTimeout(() => setPhase(2), 3000)];
    return () => timers.forEach(clearTimeout);
  }, []);
  return <span className="text-[15px] text-faint">{PHASES[phase]}</span>;
}

// Shows the reply's **bold** spans as bold; everything else is plain text.
function Rich({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-medium">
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

// "Today · 03:45 AM", in the reader's own time zone. Shown only after hydration, so the server and client agree.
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
      <UserIcon size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft" />
      <select
        data-testid="user-switcher"
        aria-label="user"
        value={currentId ?? ""}
        disabled={busy}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 cursor-pointer appearance-none rounded-lg border border-line bg-surface pr-9 pl-9 text-sm text-ink transition-colors hover:bg-muted disabled:opacity-50"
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
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-subtle"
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
