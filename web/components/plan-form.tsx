"use client";

import { useState, type FormEvent } from "react";
import type { Budget, Category, Pace, PlanRequest } from "@contract";
import { PlacePicker, usePlaces } from "@/components/place-picker";
import { GroupFields } from "@/components/tour-tickets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setMustSee, useMustSee } from "@/lib/favorites";
import { dayFromToday } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_MUST_SEE = 20;
const SECTION = "space-y-3 rounded-lg border bg-card p-4";
const CHOICE = "flex min-h-11 items-start gap-3 rounded-md border p-3 has-[:checked]:border-primary";
const SWITCH_LABEL = "min-h-11 flex-1 flex-col items-start justify-center gap-1 text-base leading-snug font-normal";

// Day lengths are the planner's limits for each pace. Budget hints say what the planner really does with the choice.
const PACES: { value: Pace; label: string; hint: string }[] = [
  { value: "relaxed", label: "Spokojne", hint: "ok. 6 godz. dziennie" },
  { value: "normal", label: "Normalne", hint: "ok. 8 godz. dziennie" },
  { value: "intense", label: "Intensywne", hint: "ok. 10 godz. dziennie" },
];
const BUDGETS: { value: Budget; label: string; hint: string }[] = [
  { value: "low", label: "Oszczędnie", hint: "Pierwszeństwo mają miejsca bezpłatne." },
  { value: "medium", label: "Bez znaczenia", hint: "Cena nie wpływa na wybór miejsc." },
  { value: "high", label: "Chętnie zapłacę za atrakcje", hint: "Pierwszeństwo mają miejsca biletowane." },
];

/** What the planner starts from when the visitor changes nothing: tomorrow, one day, two adults. */
export function defaultRequest(mustSee: string[] = []): PlanRequest {
  return {
    startDate: dayFromToday(1),
    days: 1,
    adults: 2,
    childrenAges: [],
    interests: [],
    pace: "normal",
    budget: "medium",
    needs: { wheelchair: false, stroller: false },
    rain: false,
    startTime: "09:00",
    mustSee,
    avoid: [],
  };
}

/**
 * Settings of a plan. Works on its own copy of `initial` and hands the result over only on "Ułóż plan",
 * so the plan on screen never mixes with half-changed settings.
 *
 * `followFavorites`: the "Chcę zobaczyć" list is the one kept in the browser (places marked on their pages) and editing it
 * here edits that list. Otherwise the list belongs to this plan only (a ready-made route, a saved trip, a plan already made).
 */
export function PlanForm({
  categories,
  initial,
  followFavorites,
  pending,
  error,
  onSubmit,
}: {
  categories: Category[];
  initial: PlanRequest;
  followFavorites: boolean;
  pending: boolean;
  error: string | null;
  onSubmit: (request: PlanRequest) => void;
}) {
  const [form, setForm] = useState(initial);
  const [ownList, setOwnList] = useState(initial.mustSee);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const favorites = useMustSee();
  const places = usePlaces();

  const mustSee = followFavorites ? favorites : ownList;
  const setList = followFavorites ? setMustSee : setOwnList;
  const nameOf = (slug: string) => (places?.ok ? places.data.find((p) => p.slug === slug)?.name : undefined) ?? slug;
  const change = (patch: Partial<PlanRequest>) => setForm({ ...form, ...patch });

  const today = dayFromToday();
  const lastDay = dayFromToday(365);
  const problem =
    form.adults + form.childrenAges.length === 0
      ? "Dodaj co najmniej jedną osobę: dorosłego albo dziecko."
      : form.startDate < today || form.startDate > lastDay
        ? "Wybierz pierwszy dzień od dziś do roku naprzód."
        : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    const { startDate, days, adults, childrenAges, interests, pace, budget, needs, rain } = form;
    // Limits added by the assistant (places to avoid, shorter day) end here: new settings start a new plan.
    onSubmit({ startDate, days, adults, childrenAges, interests, pace, budget, needs, rain, startTime: "09:00", mustSee, avoid: [] });
  }

  const shownError = (tried && problem) || error;

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="plan-kiedy" className={SECTION}>
            <h2 id="plan-kiedy">Kiedy</h2>
            <div className="space-y-2">
              <Label htmlFor="plan-date">Pierwszy dzień</Label>
              <Input
                id="plan-date"
                type="date"
                min={today}
                max={lastDay}
                value={form.startDate}
                onChange={(e) => change({ startDate: e.target.value })}
                className="h-11 sm:w-56"
              />
            </div>
            <div className="space-y-2">
              <p id="plan-days" className="text-sm font-medium">
                Liczba dni
              </p>
              <div role="group" aria-labelledby="plan-days" className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={form.days === n}
                    onClick={() => change({ days: n })}
                    className={cn(
                      "h-11 min-w-11 flex-1 rounded-md border tabular-nums hover:bg-accent active:bg-accent",
                      form.days === n && "border-primary font-semibold text-primary",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="plan-kto" className={SECTION}>
            <h2 id="plan-kto">Kto jedzie</h2>
            <GroupFields
              group={{ adults: form.adults, childrenAges: form.childrenAges }}
              onChange={({ adults, childrenAges }) => change({ adults, childrenAges })}
            />
          </section>

          <section aria-labelledby="plan-lubicie" className={SECTION}>
            <h2 id="plan-lubicie">Co lubicie</h2>
            <p className="text-sm text-muted-foreground">Nic nie zaznaczone oznacza wszystko.</p>
            <div className="grid sm:grid-cols-2">
              {categories.map((category) => (
                <label key={category.slug} className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary"
                    checked={form.interests.includes(category.slug)}
                    onChange={(e) =>
                      change({
                        interests: e.target.checked
                          ? [...form.interests, category.slug]
                          : form.interests.filter((slug) => slug !== category.slug),
                      })
                    }
                  />
                  {category.name}
                </label>
              ))}
            </div>
          </section>

          <section aria-labelledby="plan-tempo" className={SECTION}>
            <h2 id="plan-tempo">Tempo</h2>
            <div role="radiogroup" aria-labelledby="plan-tempo" className="space-y-2">
              {PACES.map(({ value, label, hint }) => (
                <label key={value} className={CHOICE}>
                  <input
                    type="radio"
                    name="pace"
                    className="mt-0.5 size-5 shrink-0 accent-primary"
                    checked={form.pace === value}
                    onChange={() => change({ pace: value })}
                  />
                  <span>
                    {label}
                    <span className="block text-sm text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section aria-labelledby="plan-budzet" className={SECTION}>
            <h2 id="plan-budzet">Budżet</h2>
            <div role="radiogroup" aria-labelledby="plan-budzet" className="space-y-2">
              {BUDGETS.map(({ value, label, hint }) => (
                <label key={value} className={CHOICE}>
                  <input
                    type="radio"
                    name="budget"
                    className="mt-0.5 size-5 shrink-0 accent-primary"
                    checked={form.budget === value}
                    onChange={() => change({ budget: value })}
                  />
                  <span>
                    {label}
                    <span className="block text-sm text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section aria-labelledby="plan-potrzeby" className={SECTION}>
            <h2 id="plan-potrzeby">Potrzeby</h2>
            <div className="flex items-center gap-3">
              <Label htmlFor="plan-wheelchair" className={SWITCH_LABEL}>
                Wózek inwalidzki
                <span className="text-sm text-muted-foreground">Tylko miejsca z potwierdzoną dostępnością.</span>
              </Label>
              <Switch
                id="plan-wheelchair"
                checked={form.needs.wheelchair}
                onCheckedChange={(wheelchair) => change({ needs: { ...form.needs, wheelchair } })}
              />
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="plan-stroller" className={SWITCH_LABEL}>
                Wózek dziecięcy
                <span className="text-sm text-muted-foreground">Bez miejsc, do których z wózkiem się nie wejdzie.</span>
              </Label>
              <Switch
                id="plan-stroller"
                checked={form.needs.stroller}
                onCheckedChange={(stroller) => change({ needs: { ...form.needs, stroller } })}
              />
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="plan-rain" className={SWITCH_LABEL}>
                Będzie padać
                <span className="text-sm text-muted-foreground">Pierwszeństwo mają miejsca pod dachem.</span>
              </Label>
              <Switch id="plan-rain" checked={form.rain} onCheckedChange={(rain) => change({ rain })} />
            </div>
          </section>
        </div>

        <section aria-labelledby="plan-chce" className={SECTION}>
          <h2 id="plan-chce">Chcę zobaczyć</h2>
          {mustSee.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Lista jest pusta, więc planer sam dobierze miejsca. Dodaj te, których nie chcesz pominąć.
            </p>
          ) : (
            <ul className="divide-y">
              {mustSee.map((slug) => (
                <li key={slug} className="flex items-center justify-between gap-3 py-1">
                  <span className="min-w-0 font-heading">{nameOf(slug)}</span>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 px-3"
                    aria-label={`Usuń z listy: ${nameOf(slug)}`}
                    onClick={() => setList(mustSee.filter((s) => s !== slug))}
                  >
                    Usuń
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4"
            disabled={mustSee.length >= MAX_MUST_SEE}
            onClick={() => setPickerOpen(true)}
          >
            Dodaj miejsce
          </Button>
          {mustSee.length >= MAX_MUST_SEE && (
            <p className="text-sm text-muted-foreground">Lista mieści najwyżej {MAX_MUST_SEE} miejsc.</p>
          )}
        </section>

        <div className="space-y-2">
          {shownError && (
            <p role="alert" className="text-sm text-destructive">
              {shownError}
            </p>
          )}
          <Button type="submit" className="h-11 w-full px-6 sm:w-auto" disabled={pending}>
            {pending ? "Układam plan…" : "Ułóż plan"}
          </Button>
        </div>
      </form>

      {/* Outside the form: Enter in the search field must not submit the plan. */}
      <PlacePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Dodaj miejsce"
        exclude={mustSee}
        onPick={(place) => {
          setList([...mustSee, place.slug]);
          setPickerOpen(false);
        }}
      />
    </>
  );
}
