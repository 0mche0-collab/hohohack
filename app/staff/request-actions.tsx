"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

// The Approve and Reject buttons and the note field for one pending request (SPEC §4, §5 "Approval").

export function RequestActions({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Off until React has hydrated, so a click can't land on a button with no handler yet.
  const hydrated = useHydrated();

  async function decide(action: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/staff/requests/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? `failed (${response.status})`);
      }
      router.refresh();
    } catch (cause) {
      console.error(cause);
      setError("failed to reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 flex flex-col gap-3">
      <label className="eyebrow flex flex-col gap-2">
        Note
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional, shown to the customer"
          className="h-11 rounded-xl border border-line-strong bg-transparent px-4 text-[15px] tracking-normal text-ink normal-case outline-none placeholder:text-faint focus:border-subtle"
        />
      </label>
      <div className="flex gap-2">
        <Button data-testid={`approve-${id}`} disabled={!hydrated || busy} onClick={() => decide("approve")}>
          Approve
        </Button>
        <Button
          data-testid={`reject-${id}`}
          variant="outline"
          disabled={!hydrated || busy}
          onClick={() => decide("reject")}
        >
          Reject
        </Button>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad-soft px-4 py-2 text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

const subscribe = () => () => {};

// false on the server and during hydration, true once the client has taken over.
function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
