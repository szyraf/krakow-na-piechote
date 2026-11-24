import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { User } from "@contract";
import { BASE_PATH } from "@/lib/base-path";

// Server side only. The browser never talks to the API: pages and server actions call it from here.
const API_URL = process.env.API_URL ?? "http://localhost:4000/api";
// Named after the app: other applications on the same host may have a "session" cookie of their own.
export const SESSION_COOKIE = "knp_session";

/** What every server action called from a client component returns. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the API with the visitor's session and address. Throws `ApiError` with the API's message on a non-2xx answer. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const [jar, incoming] = await Promise.all([cookies(), headers()]);
  const token = jar.get(SESSION_COOKIE)?.value;
  const forwardedFor = incoming.get("x-forwarded-for");
  const res = await fetch(API_URL + path, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
    const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
    throw new ApiError(res.status, typeof message === "string" ? message : `Serwer odpowiedział błędem ${res.status}.`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

/** Request options for sending JSON. */
export function json(method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): RequestInit {
  return body === undefined ? { method } : { method, body: JSON.stringify(body) };
}

/** Runs an API call for a client component: errors come back as a message instead of an exception. */
export async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Nie udało się połączyć z serwerem." };
  }
}

/** The signed-in user or null. Asked once per request, however many components need it. */
export const currentUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  try {
    return await api<User>("/auth/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
});

/**
 * Address the app is reachable at, with the path it lives under. Used in QR codes and share links.
 * Only the scheme and host are taken from PUBLIC_URL: a path typed there by mistake cannot double the prefix.
 */
export function publicUrl(): string {
  return `${new URL(process.env.PUBLIC_URL ?? "http://localhost:3000").origin}${BASE_PATH}`;
}
