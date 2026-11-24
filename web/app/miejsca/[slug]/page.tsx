import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Accessibility, AttractionDetail, IsoDate, Money, Relation, ReviewsResponse, TicketsForDate, Weekday } from "@contract";
import { DemoNote } from "@/components/demo-note";
import { MustSeeButton } from "@/components/must-see-button";
import { PlaceCard } from "@/components/place-card";
import { PlaceImage } from "@/components/place-image";
import { PlacesMap, type MapPoint } from "@/components/places-map";
import { Reviews } from "@/components/reviews";
import { TicketPicker } from "@/components/ticket-picker";
import { buttonVariants } from "@/components/ui/button";
import { api, ApiError, currentUser } from "@/lib/api";
import {
  ACCESSIBILITY_LABEL,
  CATEGORY_LABEL,
  dayFromToday,
  duration,
  km,
  STATUS4_LABEL,
  walkingDirectionsUrl,
  WEEKDAY_LABEL,
  weekdayOf,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const FREE_DAY_LABEL: Record<Weekday, string> = {
  1: "W poniedziałki",
  2: "We wtorki",
  3: "W środy",
  4: "W czwartki",
  5: "W piątki",
  6: "W soboty",
  7: "W niedziele",
};
const RELATION_LABEL: Record<Relation["type"], string> = {
  RECOMMENDED_AFTER: "dobre jako następny punkt",
  SAME_TICKET: "warto zwiedzić razem",
  ALTERNATIVE_TO: "podobne miejsce",
};

const LINK = "underline underline-offset-4";
/** A link standing on its own (not inside a sentence) gets a full-size touch target. */
const TAP_LINK = `inline-flex min-h-11 items-center ${LINK}`;
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" };

// Asked by both the metadata and the page: one request serves both.
const getPlace = cache(async (slug: string): Promise<AttractionDetail> => {
  try {
    return await api<AttractionDetail>(`/attractions/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

/** The `data` parameter when it is a real day inside the sales window, otherwise tomorrow. */
function visitDate(value: string | string[] | undefined, min: IsoDate, max: IsoDate): IsoDate {
  const text = Array.isArray(value) ? value[0] : value;
  if (text && /^\d{4}-\d{2}-\d{2}$/.test(text) && text >= min && text <= max) {
    const parsed = new Date(`${text}T00:00:00Z`);
    // The round trip rejects days like 31 February, which Date would silently move to March.
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text) return text;
  }
  return dayFromToday(1);
}

export async function generateMetadata({ params }: PageProps<"/miejsca/[slug]">): Promise<Metadata> {
  const place = await getPlace((await params).slug);
  return { title: place.name, description: place.short };
}

export default async function PlacePage({ params, searchParams }: PageProps<"/miejsca/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const place = await getPlace(slug);

  const today = dayFromToday(0);
  // Orders are accepted up to a year ahead.
  const lastDay = dayFromToday(365);
  const date = visitDate(query.data, today, lastDay);
  const sellsTickets = place.status === "active" && place.paid;

  const [tickets, { summary, reviews }, prices, user] = await Promise.all([
    sellsTickets ? api<TicketsForDate>(`/tickets?attraction=${place.slug}&date=${date}`) : null,
    api<ReviewsResponse>(`/reviews?attraction=${place.slug}`),
    api<Record<string, Money>>("/tickets/prices"),
    currentUser(),
  ]);

  // A complex shows its parts numbered 1..n (the same numbers as on their cards) and itself as a pale "0".
  const isComplex = place.parts.length > 0;
  const points: MapPoint[] = [
    ...place.parts.map((part, i) => ({
      slug: part.slug,
      name: part.name,
      lat: part.lat,
      lng: part.lng,
      label: String(i + 1),
      image: part.photo?.src,
    })),
    {
      slug: place.slug,
      name: place.name,
      lat: place.lat,
      lng: place.lng,
      label: isComplex ? "0" : "1",
      image: place.photo?.src,
      muted: isComplex,
    },
  ];
  const todayWeekday = weekdayOf(today);
  const { hours, photo } = place;

  return (
    <div className="mx-auto w-full max-w-6xl p-4 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-x-8">
      <div className="space-y-6 lg:col-start-1">
        <nav aria-label="Ścieżka powrotu">
          <ol className="flex flex-wrap items-center gap-x-2 text-sm">
            <li>
              <Link href="/" className={TAP_LINK}>
                Odkrywaj
              </Link>
            </li>
            <li className="flex items-center gap-x-2">
              <span aria-hidden="true">/</span>
              <Link href={`/?category=${place.category}`} className={TAP_LINK}>
                {CATEGORY_LABEL[place.category]}
              </Link>
            </li>
            {place.parent && (
              <li className="flex items-center gap-x-2">
                <span aria-hidden="true">/</span>
                <Link href={`/miejsca/${place.parent.slug}`} className={TAP_LINK}>
                  {place.parent.name}
                </Link>
              </li>
            )}
          </ol>
        </nav>

        {/* Authors and licences of all photos are on the sources page. */}
        <PlaceImage
          photo={photo}
          alt={place.name}
          sizes="(min-width: 1152px) 720px, (min-width: 1024px) 60vw, 100vw"
          hero
          className="aspect-video w-full rounded-lg"
        />

        <div className="space-y-3">
          <h1>{place.name}</h1>
          <p className="text-lg">{place.short}</p>
          {place.status === "closed" && <p className="rounded-lg border border-destructive p-3 font-medium">Czasowo nieczynne</p>}
          {place.status === "archived" && (
            <p className="rounded-lg border border-destructive p-3 font-medium">Tej atrakcji nie ma już w ofercie.</p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {place.status === "active" && <MustSeeButton slug={place.slug} />}
          <a
            href={walkingDirectionsUrl(place.lat, place.lng)}
            className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}
            {...NEW_TAB}
          >
            Prowadź w Mapach Google<span className="sr-only"> (otwiera nową kartę)</span>
          </a>
        </div>

        <p>{place.description}</p>

        <section className="space-y-3">
          <h2>Informacje</h2>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 break-words">
            <dt className="text-muted-foreground">Czas zwiedzania</dt>
            <dd>ok. {duration(place.durationMin)}</dd>
            <dt className="text-muted-foreground">Adres</dt>
            <dd>{place.address}</dd>
            {place.officialUrl && (
              <>
                <dt className="text-muted-foreground">Strona oficjalna</dt>
                <dd>
                  <a href={place.officialUrl} className={TAP_LINK} {...NEW_TAB}>
                    {place.officialUrl.replace(/^https?:\/\//, "")}
                  </a>
                </dd>
              </>
            )}
            {place.wikipediaUrl && (
              <>
                <dt className="text-muted-foreground">Wikipedia</dt>
                <dd>
                  <a href={place.wikipediaUrl} className={TAP_LINK} {...NEW_TAB}>
                    Artykuł o tym miejscu
                  </a>
                </dd>
              </>
            )}
          </dl>
        </section>
      </div>

      <aside className="my-8 space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-0">
        <div className="space-y-3 lg:sticky lg:top-[calc(var(--header-h)+1rem)]">
          <h2>Na mapie</h2>
          <PlacesMap
            points={points}
            // A single pin would only link to the page it is on.
            popups={isComplex}
            scrollPage
            className="h-72 overflow-hidden rounded-lg border lg:h-[min(34rem,calc(100dvh-var(--header-h)-5.5rem))]"
          />
        </div>
      </aside>

      <div className="space-y-8 lg:col-start-1 lg:mt-8">
        <section className="space-y-3">
          <h2>Godziny otwarcia</h2>
          {hours === null ? (
            <p>Teren otwarty całą dobę.</p>
          ) : (
            <table className="w-full max-w-sm tabular-nums">
              <caption className="sr-only">Godziny otwarcia w kolejnych dniach tygodnia</caption>
              <tbody>
                {WEEKDAYS.map((day) => {
                  const range = hours[day];
                  const isToday = day === todayWeekday;
                  // Today stands out by weight and by the word "dziś", not by colour.
                  const weight = isToday ? "font-semibold" : "font-normal";
                  return (
                    <tr key={day} aria-current={isToday ? "date" : undefined} className="border-b last:border-0">
                      <th scope="row" className={cn("py-2 pr-4 text-left first-letter:uppercase", weight)}>
                        {WEEKDAY_LABEL[day]}
                        {isToday && " (dziś)"}
                      </th>
                      <td className={cn("py-2 text-right", weight)}>{range ? `${range[0]}-${range[1]}` : "nieczynne"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {place.freeDays.length > 0 && <p>{place.freeDays.map((day) => `${FREE_DAY_LABEL[day]} wstęp bezpłatny.`).join(" ")}</p>}
          {place.sources.hours.kind === "demo" && (
            <DemoNote>
              Godziny demonstracyjne.{" "}
              {place.officialUrl ? (
                <>
                  Aktualne podaje{" "}
                  <a href={place.officialUrl} className={LINK} {...NEW_TAB}>
                    strona oficjalna
                  </a>
                  .
                </>
              ) : (
                "Sprawdź je przed wyjściem."
              )}
            </DemoNote>
          )}
        </section>

        <section className="space-y-3">
          <h2>Dostępność</h2>
          <dl className="grid max-w-sm grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2">
            {(Object.keys(ACCESSIBILITY_LABEL) as (keyof Accessibility)[]).map((key) => (
              <div key={key} className="contents">
                <dt>{ACCESSIBILITY_LABEL[key]}</dt>
                <dd className="text-right font-medium">{STATUS4_LABEL[place.accessibility[key]]}</dd>
              </div>
            ))}
          </dl>
          {place.sources.accessibility.kind === "demo" && <DemoNote>Dane demonstracyjne. Potwierdź w obiekcie.</DemoNote>}
        </section>

        {isComplex && (
          <section className="space-y-3">
            <h2>Części do zwiedzania</h2>
            <p className="text-sm text-muted-foreground">Każdą część zwiedza się osobno. Numery odpowiadają pinezkom na mapie.</p>
            <ol className="space-y-3">
              {place.parts.map((part, i) => (
                <li key={part.slug}>
                  <PlaceCard a={part} number={String(i + 1)} priceFrom={prices[part.slug]} layout="row" />
                </li>
              ))}
            </ol>
          </section>
        )}

        {place.events.length > 0 && (
          <section className="space-y-3">
            <h2>Wydarzenia</h2>
            <ul className="space-y-3">
              {place.events.map((event) => (
                <li key={event.id} className="space-y-1 rounded-lg border bg-card p-4">
                  <h3 className="text-lg">{event.title}</h3>
                  <p className="text-sm text-muted-foreground tabular-nums first-letter:uppercase">
                    {event.weekday === null ? "codziennie" : WEEKDAY_LABEL[event.weekday]}, godz. {event.start}, {duration(event.durationMin)}
                    {event.demo && <span className="ml-2 rounded-sm border px-1.5 text-xs">DEMO</span>}
                  </p>
                  <p>{event.description}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tickets && (
          <section id="bilety" className="space-y-3">
            <h2>Bilety</h2>
            <TicketPicker attractionName={place.name} date={date} min={today} max={lastDay} tickets={tickets} />
          </section>
        )}

        <section id="opinie" className="space-y-3">
          <h2>Opinie odwiedzających</h2>
          <p className="text-sm text-muted-foreground">To opinie użytkowników, nie informacje od atrakcji.</p>
          <Reviews
            slug={place.slug}
            summary={summary}
            reviews={reviews}
            canAdd={place.status !== "archived"}
            moderator={user?.role === "admin"}
          />
        </section>

        {place.related.length > 0 && (
          <section className="space-y-3">
            <h2>Warto połączyć</h2>
            <ul>
              {place.related.map((relation) => (
                <li key={`${relation.type}-${relation.slug}`} className="flex flex-wrap items-center gap-x-3">
                  <Link href={`/miejsca/${relation.slug}`} className={cn(TAP_LINK, "font-heading")}>
                    {relation.name}
                  </Link>
                  <span className="text-sm text-muted-foreground">{RELATION_LABEL[relation.type]}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {place.nearby.length > 0 && (
          <section className="space-y-3">
            <h2>W pobliżu</h2>
            <ul className="space-y-3">
              {place.nearby.map((near) => (
                <li key={near.slug}>
                  <PlaceCard a={near} priceFrom={prices[near.slug]} layout="row" extra={`${km(near.distanceKm)} stąd`} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
