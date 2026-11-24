"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, register, upgradeGuest } from "@/lib/actions";

const MODES = {
  login: { action: login, submit: "Zaloguj się", pending: "Loguję…" },
  register: { action: register, submit: "Załóż konto", pending: "Zakładam konto…" },
  upgrade: { action: upgradeGuest, submit: "Zapisz e-mail i hasło", pending: "Zapisuję…" },
};

/**
 * Sign-in, sign-up and guest-to-account form. `next` is the path to open after signing in.
 * React clears a form after an action, so the typed values (never the password) come back in the action state.
 */
export function AuthForm({ mode, next }: { mode: keyof typeof MODES; next?: string }) {
  const { action, submit, pending: pendingLabel } = MODES[mode];
  const [state, formAction, pending] = useActionState(action, {});
  const isNew = mode !== "login";
  const errorId = `${mode}-blad`;

  return (
    <form action={formAction} className="space-y-4" aria-describedby={state.error ? errorId : undefined}>
      {next && <input type="hidden" name="next" value={next} />}
      {isNew && (
        <div className="space-y-1.5">
          <Label htmlFor={`${mode}-imie`}>Imię</Label>
          <Input
            id={`${mode}-imie`}
            name="name"
            autoComplete="given-name"
            required
            maxLength={60}
            defaultValue={state.values?.name}
            className="h-11"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${mode}-email`}>E-mail</Label>
        <Input
          id={`${mode}-email`}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          autoCapitalize="none"
          required
          maxLength={120}
          defaultValue={state.values?.email}
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${mode}-haslo`}>Hasło</Label>
        <Input
          id={`${mode}-haslo`}
          name="password"
          type="password"
          autoComplete={isNew ? "new-password" : "current-password"}
          required
          minLength={isNew ? 8 : undefined}
          maxLength={200}
          aria-describedby={isNew ? `${mode}-haslo-pomoc` : undefined}
          className="h-11"
        />
        {isNew && (
          <p id={`${mode}-haslo-pomoc`} className="text-sm text-muted-foreground">
            Co najmniej 8 znaków.
          </p>
        )}
      </div>
      {state.error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      {/* Outline on purpose: the one gold button of the sign-in screen is "Kontynuuj jako gość". */}
      <Button type="submit" variant="outline" className="h-11 w-full px-4" disabled={pending}>
        {pending ? pendingLabel : submit}
      </Button>
    </form>
  );
}
