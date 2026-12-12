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
    <div className="flex flex-col gap-e2e-2">
      <label className="flex flex-col gap-e2e-1 type-caption text-e2e-neutral-500">
        note
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="border border-e2e-neutral-800 bg-transparent px-e2e-2 py-e2e-1 type-body-s text-e2e-off-white"
        />
      </label>
      <div className="flex gap-e2e-2">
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
        <p role="alert" className="type-body-s text-e2e-mint">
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
