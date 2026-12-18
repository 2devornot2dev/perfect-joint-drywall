// lib/auth/auth-guards.ts
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth, type Session } from "@/lib/auth";

export type UserRole = "ADMIN" | "CLIENT" | "CONTRACTOR";

export const getServerSession = cache(async (): Promise<Session | null> => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

/** Page / layout guard: no session → /sign-in, non-ADMIN → / */
export async function requireAdmin(callbackUrl?: string): Promise<Session> {
  const session = await getServerSession();

  if (!session) {
    const target = callbackUrl
      ? `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/sign-in";
    redirect(target);
  }

  const role = (session.user.role as UserRole | undefined) ?? "CLIENT";
  if (role !== "ADMIN") {
    redirect("/");
  }

  return session;
}

/** Server Action guard: fresh DB check (skips cookie cache) and throws. */
export async function assertAdmin(): Promise<Session> {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });

  const role = (session?.user.role as UserRole | undefined) ?? "CLIENT";

  if (!session || role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  return session;
}