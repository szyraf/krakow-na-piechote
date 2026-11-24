"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { Plan, PlanRequest, Proposal } from "@contract";
import { askAssistant } from "@/app/plan/actions";
import { settle } from "@/components/tour-tickets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/api";

const PRESETS = ["Będzie padać", "Mniej chodzenia", "Taniej", "Więcej dla dzieci"];

/**
 * Text commands for the plan. The assistant only proposes: the plan changes when the visitor presses "Zastosuj zmiany",
 * which hands the proposed settings and plan to the editor through `onApply`.
 */
export function AssistantPanel({
  request,
  days,
  onApply,
}: {
  request: PlanRequest;
  days: string[][];
  onApply: (request: PlanRequest, plan: Plan) => void;
}) {
  const [message, setMessage] = useState("");
  // The answer remembers which order of places it was made for: after any change of the plan it no longer applies.
  const [answer, setAnswer] = useState<{ days: string[][]; result: Result<Proposal> } | null>(null);
  const [applied, setApplied] = useState(false);
  const [pending, startTransition] = useTransition();
  const shown = !pending && answer?.days === days ? answer.result : null;
  const proposal = shown?.ok ? shown.data : null;

  function apply(nextRequest: PlanRequest, nextPlan: Plan) {
    onApply(nextRequest, nextPlan);
    setAnswer(null);
    setMessage("");
    setApplied(true);
  }

  function ask(text: string) {
    setApplied(false);
    startTransition(async () => {
      setAnswer({ days, result: await settle(askAssistant(request, days, text)) });
    });
  }

  function send(e: FormEvent) {
    e.preventDefault();
    if (message.trim()) ask(message.trim());
  }

  return (
    <section aria-labelledby="asystent" className="space-y-4">
      <div className="space-y-1">
        <h2 id="asystent">Asystent planu</h2>
        <p className="text-sm text-muted-foreground">Wersja demonstracyjna: rozumie proste polecenia, nie jest modelem AI.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <Button key={preset} variant="outline" className="h-11 px-4" disabled={pending} onClick={() => ask(preset)}>
            {preset}
          </Button>
        ))}
      </div>

      <form onSubmit={send} className="space-y-2">
        <Label htmlFor="assistant-message">Polecenie dla asystenta</Label>
        <div className="flex gap-2">
          <Input
            id="assistant-message"
            required
            maxLength={300}
            autoComplete="off"
            enterKeyHint="send"
            aria-describedby="assistant-hint"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="h-11"
          />
          <Button type="submit" variant="outline" className="h-11 px-4" disabled={pending}>
            Wyślij
          </Button>
        </div>
        <p id="assistant-hint" className="text-sm text-muted-foreground">
          Na przykład: Bez muzeów. Dodaj Smoczą Jamę. Najwyżej 5 godzin dziennie.
        </p>
      </form>

      <div aria-live="polite" className="space-y-3">
        {pending && <p className="text-sm text-muted-foreground">Asystent sprawdza plan…</p>}
        {applied && !pending && <p>Zmiany zastosowane. Plan powyżej jest już nowy.</p>}
        {shown && !shown.ok && (
          <p role="alert" className="text-sm text-destructive">
            Asystent nie odpowiedział. {shown.error}
          </p>
        )}
        {proposal && (
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <p>{proposal.reply}</p>
            {proposal.changes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {proposal.changes.map((change, i) => (
                  <li key={i}>{change}</li>
                ))}
              </ul>
            )}
            {/* Nothing to accept when the command was not understood or the plan already fits it. */}
            {proposal.request && proposal.plan && proposal.changes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button className="h-11 px-4" onClick={apply.bind(null, proposal.request, proposal.plan)}>
                  Zastosuj zmiany
                </Button>
                <Button variant="outline" className="h-11 px-4" onClick={() => setAnswer(null)}>
                  Odrzuć
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
