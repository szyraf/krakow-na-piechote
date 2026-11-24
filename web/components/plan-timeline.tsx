"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import type { Attraction, Plan, PlanItem, PlanRequest } from "@contract";
import { planAlternatives } from "@/app/plan/actions";
import { Modal } from "@/components/modal";
import { PlaceImage } from "@/components/place-image";
import { PlacePicker } from "@/components/place-picker";
import { PlacesMap, type MapPoint } from "@/components/places-map";
import { settle } from "@/components/tour-tickets";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Result } from "@/lib/api";
import { dateLong, km, placeFacts, plural, walkingDirectionsUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

type Visit = Extract<PlanItem, { kind: "visit" }>;
/** Called with the new order of places on every day. `removedName` is set when a visit was removed, for "Cofnij". */
type ChangeDays = (days: string[][], removedName?: string) => void;

const MAX_STOPS_PER_DAY = 15;
const ACTION = "h-11 w-full px-4";

/** The order of places on each day: the part of a plan the visitor edits. */
export function stopsOf(plan: Plan): string[][] {
  return plan.days.map((day) => day.stops);
}

const dayLabel = (plan: Plan, index: number) => `Dzień ${index + 1}, ${dateLong(plan.days[index].date)}`;

/** Start over end in the narrow left column of the timeline. */
function Hours({ start, end }: { start: string; end: string }) {
  return (
    <span className="w-14 shrink-0 text-sm tabular-nums text-muted-foreground">
      {start}
      <span className="sr-only"> do </span>
      <br />
      {end}
    </span>
  );
}

/** Everything that can be done with one visit. Each action builds the new order of places and hands it to the editor. */
function VisitActions({
  plan,
  request,
  dayIndex,
  index,
  visit,
  onChangeDays,
}: {
  plan: Plan;
  request: PlanRequest;
  dayIndex: number;
  index: number;
  visit: Visit;
  onChangeDays: ChangeDays;
}) {
  const [alternatives, setAlternatives] = useState<Result<Attraction[]> | null>(null);
  const [searching, startSearching] = useTransition();
  const days = stopsOf(plan);
  const stops = days[dayIndex];

  const changeDay = (next: string[], removedName?: string) =>
    onChangeDays(
      days.map((day, i) => (i === dayIndex ? next : day)),
      removedName,
    );
  const without = stops.filter((_, i) => i !== index);

  function swapWith(other: number) {
    const next = [...stops];
    [next[index], next[other]] = [next[other], next[index]];
    changeDay(next);
  }

  function findAlternatives() {
    startSearching(async () => {
      setAlternatives(await settle(planAlternatives(request, days, visit.slug)));
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className={ACTION} disabled={index === 0} onClick={() => swapWith(index - 1)}>
          Wcześniej
        </Button>
        <Button variant="outline" className={ACTION} disabled={index === stops.length - 1} onClick={() => swapWith(index + 1)}>
          Później
        </Button>
      </div>

      {plan.days.length > 1 && (
        <div className="space-y-2">
          <h3 className="text-base">Przenieś na inny dzień</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {plan.days.map(
              (day, target) =>
                target !== dayIndex && (
                  <Button
                    key={day.date}
                    variant="outline"
                    className={ACTION}
                    disabled={days[target].length >= MAX_STOPS_PER_DAY}
                    onClick={() => onChangeDays(days.map((d, i) => (i === dayIndex ? without : i === target ? [...d, visit.slug] : d)))}
                  >
                    {dayLabel(plan, target)}
                  </Button>
                ),
            )}
          </div>
        </div>
      )}

      <div className="space-y-2" aria-live="polite">
        {!alternatives ? (
          <Button variant="outline" className={ACTION} disabled={searching} onClick={findAlternatives}>
            {searching ? "Szukam podobnych miejsc…" : "Zamień na podobne"}
          </Button>
        ) : !alternatives.ok ? (
          <p role="alert" className="text-sm text-destructive">
            Nie udało się znaleźć podobnych miejsc. {alternatives.error}
          </p>
        ) : alternatives.data.length === 0 ? (
          <p>Nie ma podobnych miejsc spełniających ustawienia.</p>
        ) : (
          <>
            <h3 className="text-base">Zamień na podobne</h3>
            <ul className="space-y-2">
              {alternatives.data.map((place) => (
                <li key={place.slug}>
                  <button
                    type="button"
                    onClick={() => changeDay(stops.map((slug, i) => (i === index ? place.slug : slug)))}
                    className="flex min-h-11 w-full flex-col items-start rounded-md border px-3 py-2 text-left hover:bg-accent active:bg-accent"
                  >
                    <span className="font-heading">{place.name}</span>
                    <span className="text-sm text-muted-foreground">{placeFacts(place).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <a
        href={walkingDirectionsUrl(visit.lat, visit.lng)}
        target="_blank"
        rel="noopener"
        className={buttonVariants({ variant: "outline", className: ACTION })}
      >
        Prowadź w Mapach Google
        <span className="sr-only"> (otwiera nową kartę)</span>
      </a>

      <Button variant="destructive" className={ACTION} onClick={() => changeDay(without, visit.name)}>
        Usuń
      </Button>
    </div>
  );
}

type Props = {
  plan: Plan;
  /** Slugs of visits whose place is no longer on offer (saved trips keep them as they were). */
  archivedStops?: string[];
} & (
  | { readOnly: true }
  | {
      readOnly?: false;
      /** Settings of the plan, needed to look for similar places. */
      request: PlanRequest;
      /** A change is being computed: actions wait until it lands. */
      busy: boolean;
      onChangeDays: ChangeDays;
    }
);

/**
 * A plan day by day: the timeline of the chosen day next to its map, with the same gold numbers on both.
 * With `readOnly` it only shows the plan (shared link). Otherwise each visit gets a "Zmień" button.
 * The component never changes the plan itself: every action reports the new order of places through `onChangeDays`.
 */
export function PlanTimeline(props: Props) {
  const { plan, archivedStops = [] } = props;
  const [chosenDay, setChosenDay] = useState(0);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  // A change can leave the plan with fewer days than before.
  const dayIndex = Math.min(chosenDay, plan.days.length - 1);
  const day = plan.days.at(dayIndex);
  const visits = useMemo(() => (day?.items ?? []).filter((item): item is Visit => item.kind === "visit"), [day]);
  // Stable while the plan is the same, so the map does not redraw on every render.
  const points = useMemo<MapPoint[]>(
    () =>
      visits.map((visit, i) => ({
        slug: visit.slug,
        name: visit.name,
        lat: visit.lat,
        lng: visit.lng,
        label: String(i + 1),
        image: visit.photo?.src,
      })),
    [visits],
  );

  if (!day) return <p>Ten plan nie ma jeszcze żadnego dnia. Zmień ustawienia i ułóż go ponownie.</p>;

  const edit = props.readOnly ? null : props;
  const menuVisit = menuFor === null ? undefined : visits.at(menuFor);

  return (
    <div className="space-y-4">
      {plan.days.length > 1 && (
        <div role="group" aria-label="Dzień planu" className="flex flex-wrap gap-2">
          {plan.days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              aria-pressed={i === dayIndex}
              onClick={() => setChosenDay(i)}
              className={cn(
                "min-h-11 rounded-md border px-3 text-sm hover:bg-accent active:bg-accent",
                i === dayIndex && "border-primary font-semibold text-primary",
              )}
            >
              {dayLabel(plan, i)}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {/* Side margins on phones leave room for a finger to scroll the page past the map. */}
        <PlacesMap
          points={points}
          route
          className="mx-4 h-[40vh] overflow-hidden rounded-lg border lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:order-2 lg:mx-0 lg:h-[calc(100dvh-var(--header-h)-2rem)] lg:self-start"
        />

        <div className="min-w-0 space-y-6">
          <div className="space-y-1">
            {/* With several days the pressed button above already names the day on screen. */}
            <h2 className={cn(plan.days.length > 1 && "sr-only")}>{dayLabel(plan, dayIndex)}</h2>
            <p className="text-sm text-muted-foreground">
              {plural(visits.length, "miejsce", "miejsca", "miejsc")} · {km(day.walkKm)} pieszo
            </p>
          </div>

          {visits.length === 0 ? (
            <p>
              W tym dniu nie ma jeszcze żadnego miejsca.
              {edit && " Dodaj je przyciskiem poniżej albo przenieś z innego dnia."}
            </p>
          ) : (
            <ol className="divide-y border-y">
              {day.items.map((item, i) =>
                item.kind === "walk" ? (
                  <li key={i} className="py-2 pl-[4.25rem] text-sm text-muted-foreground">
                    przejście ok. {item.minutes} min
                    {item.km >= 0.1 && `, ${km(item.km)}`}
                  </li>
                ) : item.kind === "break" ? (
                  <li key={i} className="flex gap-3 py-3">
                    <Hours start={item.start} end={item.end} />
                    <span>{item.label}</span>
                  </li>
                ) : (
                  <li key={i} className="flex gap-3 py-3">
                    <Hours start={item.start} end={item.end} />
                    <div className="relative shrink-0 self-start">
                      <PlaceImage photo={item.photo} alt="" sizes="64px" className="size-16 rounded-md" />
                      <span className="pin absolute -top-1 -left-1">{visits.indexOf(item) + 1}</span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base">
                        <Link href={`/miejsca/${item.slug}`} className="-my-3 block py-3 underline-offset-4 hover:underline">
                          {item.name}
                        </Link>
                      </h3>
                      <p className="text-sm text-muted-foreground">{item.short}</p>
                      {item.warning && (
                        <p role="note" className="text-sm font-semibold">
                          Uwaga: {item.warning}
                        </p>
                      )}
                      {item.freeEntry && <p className="text-sm">wstęp bezpłatny w tym dniu</p>}
                      {item.event && <p className="text-sm">{item.event}</p>}
                      {archivedStops.includes(item.slug) && (
                        <p role="note" className="text-sm font-semibold">
                          Tej atrakcji nie ma już w ofercie
                        </p>
                      )}
                      {edit && (
                        <Button
                          variant="outline"
                          className="mt-1 h-11 px-4"
                          aria-label={`Zmień: ${item.name}`}
                          disabled={edit.busy}
                          onClick={() => setMenuFor(visits.indexOf(item))}
                        >
                          Zmień
                        </Button>
                      )}
                    </div>
                  </li>
                ),
              )}
            </ol>
          )}

          {edit && (
            <Button
              variant="outline"
              className="h-11 px-4"
              disabled={edit.busy || day.stops.length >= MAX_STOPS_PER_DAY}
              onClick={() => setAdding(true)}
            >
              Dodaj miejsce do tego dnia
            </Button>
          )}

          {plan.skipped.length > 0 && (
            <section aria-labelledby="plan-pominiete" className="space-y-2">
              <h2 id="plan-pominiete">Nie zmieściło się</h2>
              <ul className="space-y-1">
                {plan.skipped.map((skipped, i) => (
                  <li key={i} className="flex min-h-11 flex-wrap items-center gap-x-1">
                    <Link href={`/miejsca/${skipped.slug}`} className="inline-flex min-h-11 items-center font-heading underline underline-offset-4">
                      {skipped.name}
                    </Link>
                    <span className="text-muted-foreground">({skipped.reason})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {plan.notes.length > 0 && (
            <ul aria-label="Uwagi do planu" className="space-y-1 text-xs text-muted-foreground">
              {plan.notes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {edit && (
        <>
          <Modal open={menuVisit !== undefined} onClose={() => setMenuFor(null)} title={menuVisit?.name ?? ""} sheet>
            {menuVisit && menuFor !== null && (
              <VisitActions
                plan={plan}
                request={edit.request}
                dayIndex={dayIndex}
                index={menuFor}
                visit={menuVisit}
                onChangeDays={(days, removedName) => {
                  setMenuFor(null);
                  edit.onChangeDays(days, removedName);
                }}
              />
            )}
          </Modal>
          <PlacePicker
            open={adding}
            onClose={() => setAdding(false)}
            title="Dodaj miejsce do tego dnia"
            exclude={plan.days.flatMap((d) => d.stops)}
            skipComplexes
            onPick={(place) => {
              setAdding(false);
              edit.onChangeDays(stopsOf(plan).map((stops, i) => (i === dayIndex ? [...stops, place.slug] : stops)));
            }}
          />
        </>
      )}
    </div>
  );
}
