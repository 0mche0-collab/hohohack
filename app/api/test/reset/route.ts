import { resetStore } from "@/lib/store";
import { clearTestConfig, isTestMode, notFound } from "@/lib/test-config";

export async function POST() {
  if (!isTestMode()) return notFound();
  resetStore();
  clearTestConfig();
  return Response.json({ ok: true });
}
