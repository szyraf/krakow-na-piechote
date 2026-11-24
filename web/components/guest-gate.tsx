"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { continueAsGuest } from "@/lib/actions";

/**
 * Shown where an action needs an account (paying, saving a plan) and nobody is signed in.
 * One tap creates a guest account. `onReady` runs right after, so the interrupted action can continue.
 * `next` is the path to come back to after signing in the regular way.
 */
export function GuestGate({
  next,
  onReady,
  accountLink = true,
}: {
  next: string;
  onReady?: () => void;
  /** Off on the account page itself, where the sign-in forms are right below. */
  accountLink?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function start() {
    setError(null);
    startTransition(async () => {
      // A server action rejects when the network is down: report it here instead of crashing the page.
      const result = await continueAsGuest().catch(() => ({ ok: false as const, error: "Nie udało się połączyć z serwerem." }));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      onReady?.();
    });
  }

  return (
    <div className="space-y-2 rounded-lg border bg-card p-4">
      <Button className="h-11 w-full" disabled={pending} onClick={start}>
        {pending ? "Chwileczkę…" : "Kontynuuj jako gość"}
      </Button>
      <p className="text-sm text-muted-foreground">Bez e-maila i hasła. Działa tylko na tym urządzeniu.</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {accountLink && (
        <Link href={`/konto?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          Mam konto albo chcę je założyć
        </Link>
      )}
    </div>
  );
}
