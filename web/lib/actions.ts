"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Attraction, AuthResult, Group, IsoDate, TicketSuggestion, User } from "@contract";
import { api, attempt, currentUser, json, SESSION_COOKIE, type Result } from "@/lib/api";
import { BASE_PATH } from "@/lib/base-path";

// Actions shared by several parts of the app. Actions of one area live in app/<area>/actions.ts.

/** State of the sign-in forms. `values` brings back what was typed (never the password), because React clears a form after an action. */
export type FormState = { error?: string; values?: Record<string, string> };

// The cookie is limited to our own path: other applications on the same host neither receive it nor overwrite it.
const COOKIE_PATH = BASE_PATH || "/";

async function startSession(token: string) {
  // `secure` follows the real protocol: on a server without HTTPS a secure cookie would be dropped and nobody could sign in.
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: COOKIE_PATH,
    maxAge: 60 * 60 * 24 * 30,
  });
}

const field = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** Where to go after signing in: only a path inside this app. A browser reads "//host" and "/\host" as another site. */
function nextPath(formData: FormData): string {
  const next = field(formData, "next");
  return /^\/(?![/\\])/.test(next) ? next : "/konto";
}

/** One tap, no e-mail and no password. Returns the current user when there already is a session. */
export async function continueAsGuest(): Promise<Result<User>> {
  return attempt(async () => {
    const existing = await currentUser();
    if (existing) return existing;
    const { token, user } = await api<AuthResult>("/auth/guest", json("POST"));
    await startSession(token);
    return user;
  });
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Podaj e-mail i hasło.", values: { email } };
  const result = await attempt(() => api<AuthResult>("/auth/login", json("POST", { email, password })));
  if (!result.ok) return { error: result.error, values: { email } };
  await startSession(result.data.token);
  redirect(nextPath(formData));
}

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: field(formData, "email"), name: field(formData, "name") };
  const password = String(formData.get("password") ?? "");
  const result = await attempt(() => api<AuthResult>("/auth/register", json("POST", { ...values, password })));
  if (!result.ok) return { error: result.error, values };
  await startSession(result.data.token);
  redirect(nextPath(formData));
}

/** Gives a guest account an e-mail and a password. Orders and trips stay with it. */
export async function upgradeGuest(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: field(formData, "email"), name: field(formData, "name") };
  const password = String(formData.get("password") ?? "");
  const result = await attempt(() => api<{ user: User }>("/auth/upgrade", json("POST", { ...values, password })));
  if (!result.ok) return { error: result.error, values };
  redirect("/konto");
}

export async function logout(): Promise<void> {
  await attempt(() => api<void>("/auth/logout", json("POST")));
  (await cookies()).delete({ name: SESSION_COOKIE, path: COOKIE_PATH });
  redirect("/");
}

/** Cheapest set of tickets for the group for the given visits. */
export async function suggestTickets(
  group: Group,
  visits: { slug: string; date: IsoDate }[],
): Promise<Result<TicketSuggestion>> {
  return attempt(() => api<TicketSuggestion>("/tickets/suggest", json("POST", { group, visits })));
}

/** Every place on offer, including parts of complexes. For the place picker. */
export async function allPlaces(): Promise<Result<Attraction[]>> {
  return attempt(() => api<Attraction[]>("/attractions/all"));
}
