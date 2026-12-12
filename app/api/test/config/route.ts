import { isTestMode, notFound, setTestConfig, testConfigSchema } from "@/lib/test-config";

export async function POST(request: Request) {
  if (!isTestMode()) return notFound();
  const parsed = testConfigSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.message }, { status: 400 });
  setTestConfig(parsed.data);
  return Response.json(parsed.data);
}
