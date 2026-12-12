import { connection } from "next/server";

import { EvalLink } from "@/components/nav";
import { isTestMode } from "@/lib/test-config";

// SPEC §4, "Eval view" (test mode only). The sidebar link to /eval, decided at request time. Render it inside
// <Suspense>.
export async function EvalNavLink() {
  await connection();
  if (!isTestMode()) return null;
  return <EvalLink />;
}
