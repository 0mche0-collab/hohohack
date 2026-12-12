"use client";

import { useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import type { ChatRequest, ChatResponse, Role } from "@/lib/types";

// The chat page's client side (SPEC §4). The page passes in the stored conversation; this posts ChatRequest,
// shows ChatResponse.reply whole, and carries the test ids.

export type Line = { role: "user" | "assistant"; text: string };

export function Chat({ initialLines = [] }: { initialLines?: Line[] }) {
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [input, setInput] = useState("");
  const [answering, setAnswering] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hydrated = useHydrated();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    setInput("");
    setFailed(false);
    setAnswering(true);
    setLines((before) => [...before, { role: "user", text: message }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message } satisfies ChatRequest),
      });
      if (!response.ok) throw new Error(`POST /api/chat answered ${response.status}`);
      const { reply } = (await response.json()) as ChatResponse;
      setLines((before) => [...before, { role: "assistant", text: reply }]);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setAnswering(false);
      inputRef.current?.focus();
    }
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

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-180 shrink-0 justify-end px-e2e-3 pt-e2e-3">
        <Button
          data-testid="new-conversation"
          variant="outline"
          onClick={onNewConversation}
          disabled={!hydrated || answering}
        >
          new conversation
        </Button>
      </div>
      {/* column-reverse keeps the view at the newest message. */}
      <div className="flex flex-1 [scrollbar-gutter:stable_both-edges] flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-180 flex-col gap-e2e-4 px-e2e-3 py-e2e-5">
          <ol aria-label="conversation" className="flex flex-col gap-e2e-4">
            {lines.map((line, index) =>
              line.role === "user" ? (
                <li key={index} className="flex justify-end">
                  <span className="sr-only">you: </span>
                  <p
                    data-testid="message-user"
                    className="max-w-[85%] bg-e2e-neutral-800 px-e2e-2 py-e2e-1 type-body-m whitespace-pre-wrap text-e2e-off-white"
                  >
                    {line.text}
                  </p>
                </li>
              ) : (
                <li key={index} className="flex flex-col gap-e2e-1">
                  <p className="type-caption text-e2e-neutral-500">caredesk</p>
                  <p data-testid="message-assistant" className="type-body-m whitespace-pre-wrap text-e2e-off-white">
                    {line.text}
                  </p>
                </li>
              ),
            )}
          </ol>
          {answering && (
            <p role="status" className="flex items-center gap-e2e-1 type-caption text-e2e-neutral-500">
              <span aria-hidden="true" className="size-1.5 bg-e2e-green motion-safe:animate-pulse" />
              answering…
            </p>
          )}
          {failed && (
            <p role="alert" className="border border-e2e-mint px-e2e-2 py-e2e-1 type-body-s text-e2e-mint">
              something went wrong. the assistant didn&apos;t answer.
            </p>
          )}
        </div>
      </div>

      {/* The same gutters as the conversation, so both center on one line whether or not a scrollbar shows. */}
      <div className="shrink-0 [scrollbar-gutter:stable_both-edges] overflow-hidden pb-e2e-3">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-180 px-e2e-3">
          <div className="flex items-center gap-e2e-1 bg-e2e-neutral-800 p-e2e-1 pl-e2e-2 focus-within:outline-2 focus-within:outline-e2e-green">
            <input
              ref={inputRef}
              data-testid="chat-input"
              aria-label="message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              // A message typed before React hydrates would be lost.
              readOnly={!hydrated}
              placeholder="ask about your orders"
              autoComplete="off"
              className="h-e2e-6 min-w-0 flex-1 bg-transparent type-body-m text-e2e-off-white caret-e2e-green outline-none placeholder:text-e2e-neutral-500"
            />
            <Button data-testid="chat-send" type="submit" disabled={!input.trim() || answering} className="shrink-0">
              send
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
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
    <select
      data-testid="user-switcher"
      aria-label="user"
      value={currentId ?? ""}
      disabled={busy}
      onChange={(event) => onChange(event.target.value)}
      className="h-e2e-5 bg-e2e-neutral-800 px-e2e-1 type-caption text-e2e-off-white focus-visible:outline-2 focus-visible:outline-e2e-green"
    >
      {!currentId && <option value="">log in as…</option>}
      {users.map((user) => (
        <option key={user.id} value={user.id}>
          {user.name}
        </option>
      ))}
    </select>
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
