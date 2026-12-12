// What every stub does until its task is built. TASKS.md says which task owns which file.
export function notImplemented(what: string): never {
  throw new Error(`not implemented: ${what}`);
}

export function notImplementedResponse(what: string): Response {
  return Response.json({ error: `not implemented: ${what}` }, { status: 501 });
}
