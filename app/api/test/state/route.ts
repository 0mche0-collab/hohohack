import { connection } from "next/server";

import { store } from "@/lib/store";
import { isTestMode, notFound } from "@/lib/test-config";
import type { TestState } from "@/lib/types";

export async function GET() {
  // Read at request time: without this, the build would prerender the answer.
  await connection();
  if (!isTestMode()) return notFound();
  const { orders, requests, ledger, audit } = store();
  return Response.json({ orders, requests, ledger, audit } satisfies TestState);
}
