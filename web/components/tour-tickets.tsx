"use client";

import { useEffect, useState } from "react";
import type { Group, IsoDate, TicketSuggestion } from "@contract";
import { AddTicketsButton } from "@/components/add-tickets";
import { DemoNote } from "@/components/demo-note";
import { Stepper } from "@/components/stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { suggestTickets } from "@/lib/actions";
import type { Result } from "@/lib/api";
import { dateLong, dayFromToday, zl } from "@/lib/format";

type Visit = { slug: string; date: IsoDate };

/**
 * A server action called from the browser rejects when the network is down.
 * This turns the rejection into the same `Result` the action returns, so callers handle one shape.
 */
export function settle<T>(call: Promise<Result<T>>): Promise<Result<T>> {
  return call.catch((): Result<T> => ({ ok: false, error: "Nie udało się połączyć z serwerem." }));
}

/** Who is going: adults and the age of each child. Used for tickets and by the planner. */
export function GroupFields({ group, onChange }: { group: Group; onChange: (group: Group) => void }) {
  const { adults, childrenAges } = group;
  return (
    <div className="space-y-3">
      <Stepper label="Dorośli" value={adults} min={0} max={10} onChange={(value) => onChange({ adults: value, childrenAges })} />
      {childrenAges.map((age, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Stepper
              label={`Wiek dziecka ${i + 1}`}
              value={age}
              min={0}
              max={17}
              onChange={(value) => onChange({ adults, childrenAges: childrenAges.map((a, j) => (j === i ? value : a)) })}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-3"
            aria-label={`Usuń dziecko ${i + 1}`}
            onClick={() => onChange({ adults, childrenAges: childrenAges.filter((_, j) => j !== i) })}
          >
            Usuń
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-11 px-4"
        disabled={childrenAges.length >= 10}
        onClick={() => onChange({ adults, childrenAges: [...childrenAges, 8] })}
      >
        Dodaj dziecko
      </Button>
    </div>
  );
}

/**
 * The cheapest tickets for the group for the given visits, with one button that puts them all into the cart.
 * Asks the API again 300 ms after the last change, so tapping plus five times sends one request.
 * `empty` is shown when no visit needs a ticket.
 */
export function TicketsSummary({ group, visits, empty }: { group: Group; visits: Visit[]; empty: string }) {
  const people = group.adults + group.childrenAges.length;
  const key = people > 0 && visits.length > 0 ? JSON.stringify([group, visits]) : null;
  const [answer, setAnswer] = useState<{ key: string; result: Result<TicketSuggestion> } | null>(null);
  const [retries, setRetries] = useState(0);

  useEffect(() => {
    if (!key) return;
    let stale = false;
    const [forGroup, forVisits] = JSON.parse(key) as [Group, Visit[]];
    const timer = setTimeout(async () => {
      const result = await settle(suggestTickets(forGroup, forVisits));
      if (!stale) setAnswer({ key, result });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [key, retries]);

  // An answer for an earlier group or date stays visible while the new one loads, but cannot be added to the cart.
  const fresh = answer?.key === key;
  const showDates = new Set(visits.map((v) => v.date)).size > 1;

  return (
    <div aria-live="polite" aria-busy={key !== null && !fresh} className="space-y-3">
      {people === 0 ? (
        <p>Dodaj co najmniej jedną osobę, żeby policzyć bilety.</p>
      ) : !key ? (
        <p>{empty}</p>
      ) : !answer ? (
        <p className="text-sm text-muted-foreground">Liczę ceny biletów…</p>
      ) : !answer.result.ok ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            Nie udało się policzyć biletów. {answer.result.error}
          </p>
          <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setRetries(retries + 1)}>
            Policz ponownie
          </Button>
        </div>
      ) : (
        <>
          {answer.result.data.lines.length === 0 ? (
            <p>{empty}</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {answer.result.data.lines.map((line, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="font-heading">{line.attractionName}</p>
                    <p className="text-sm text-muted-foreground">
                      {line.qty} x {line.label}
                      {showDates && `, ${dateLong(line.visitDate)}`}
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums">{zl(line.qty * line.unitPrice)}</p>
                </li>
              ))}
            </ul>
          )}
          {answer.result.data.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {answer.result.data.notes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          )}
          {answer.result.data.lines.length > 0 && (
            <>
              <p className="flex justify-between gap-3 font-semibold">
                <span>Razem</span>
                <span className="tabular-nums">{zl(answer.result.data.total)}</span>
              </p>
              <DemoNote>Ceny demonstracyjne.</DemoNote>
              {fresh ? (
                <AddTicketsButton suggestion={answer.result.data} />
              ) : (
                <p className="text-sm text-muted-foreground">Przeliczam ceny…</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Tickets for a whole ready-made route: who goes and when, then one button. */
export function TourTickets({ stops }: { stops: string[] }) {
  const [group, setGroup] = useState<Group>({ adults: 2, childrenAges: [] });
  const [date, setDate] = useState(() => dayFromToday(1));
  const today = dayFromToday();
  const lastDay = dayFromToday(365);
  const validDate = date >= today && date <= lastDay;

  return (
    <div className="space-y-4">
      <GroupFields group={group} onChange={setGroup} />
      <div className="space-y-2">
        <Label htmlFor="tour-date">Dzień zwiedzania</Label>
        <Input
          id="tour-date"
          type="date"
          min={today}
          max={lastDay}
          value={date}
          aria-invalid={!validDate}
          aria-describedby={validDate ? undefined : "tour-date-error"}
          onChange={(e) => setDate(e.target.value)}
          className="h-11 sm:w-56"
        />
        {!validDate && (
          <p id="tour-date-error" role="alert" className="text-sm text-destructive">
            Wybierz dzień od dziś do roku naprzód.
          </p>
        )}
      </div>
      {validDate && (
        <TicketsSummary group={group} visits={stops.map((slug) => ({ slug, date }))} empty="Ta trasa nie wymaga biletów." />
      )}
    </div>
  );
}
