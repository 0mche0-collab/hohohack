import { cookies } from "next/headers";

import { store } from "@/lib/store";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "caredesk_user";

// The session is the only source of identity and role. An unknown or missing cookie means logged out.
export async function currentUser(): Promise<User | null> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  return findUser(id);
}

export function findUser(id: string | undefined): User | null {
  return store().users.find((user) => user.id === id) ?? null;
}
