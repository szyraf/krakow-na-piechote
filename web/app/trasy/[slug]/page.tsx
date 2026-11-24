import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Money, Tour } from "@contract";
import { DemoNote } from "@/components/demo-note";
import { PlaceCard } from "@/components/place-card";
import { PlacesMap, type MapPoint } from "@/components/places-map";
import { TourTickets } from "@/components/tour-tickets";
import { buttonVariants } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { duration, km } from "@/lib/format";

const getTour = cache(async (slug: string): Promise<Tour> => {
  try {
    return await api<Tour>(`/tours/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

type Point = { lat: number; lng: number };

/** The same estimate the API uses for the tour totals: straight line times 1.3 at 4.5 km/h, rounded up to 5 minutes. */
// ponytail: straight-line estimate, not real walking times.
function walkMinutes(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  const walkKm = 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3;
  return Math.max(5, Math.ceil(((walkKm / 4.5) * 60) / 5) * 5);
}

export async function generateMetadata({ params }: PageProps<"/trasy/[slug]">): Promise<Metadata> {
  const tour = await getTour((await params).slug);
  return { title: tour.name, description: tour.description };
}

export default async function TourPage({ params }: PageProps<"/trasy/[slug]">) {
  const { slug } = await params;
  const [tour, prices] = await Promise.all([getTour(slug), api<Record<string, Money>>("/tickets/prices")]);
  const points: MapPoint[] = tour.stops.map((stop, i) => ({
    slug: stop.slug,
    name: stop.name,
    lat: stop.lat,
    lng: stop.lng,
    label: String(i + 1),
    image: stop.photo?.src,
  }));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 py-6">
      <header className="space-y-2">
        <Link href="/trasy" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">
          Gotowe trasy
        </Link>
        <h1>{tour.name}</h1>
        <p className="text-muted-foreground">{tour.audience}</p>
        <p className="max-w-prose">{tour.description}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Side margins on phones leave room for a finger to scroll the page past the map. */}
        <PlacesMap
          points={points}
          route
          className="mx-4 h-[45vh] overflow-hidden rounded-lg border lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:order-2 lg:mx-0 lg:h-[calc(100dvh-var(--header-h)-2rem)] lg:self-start"
        />

        <div className="min-w-0 space-y-8">
          <section aria-labelledby="przystanki" className="space-y-3">
            <h2 id="przystanki">Przystanki</h2>
            <ol>
              {tour.stops.map((stop, i) => (
                <li key={stop.slug}>
                  {i > 0 && (
                    <p className="py-2 pl-3 text-sm text-muted-foreground">przejście ok. {walkMinutes(tour.stops[i - 1], stop)} min</p>
                  )}
                  <PlaceCard a={stop} number={String(i + 1)} priceFrom={prices[stop.slug]} layout="row" />
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="podsumowanie" className="space-y-3">
            <h2 id="podsumowanie">Podsumowanie</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 tabular-nums">
              <dt className="text-muted-foreground">Zwiedzanie</dt>
              <dd>ok. {duration(tour.visitMin)}</dd>
              <dt className="text-muted-foreground">Przejścia</dt>
              <dd>
                ok. {duration(tour.walkMin)}, {km(tour.walkKm)}
              </dd>
              <dt className="text-muted-foreground">Razem</dt>
              <dd className="font-semibold">ok. {duration(tour.totalMin)}</dd>
            </dl>
            <DemoNote>Czasy przejść liczymy w linii prostej z zapasem, bez prawdziwych tras. Czasy zwiedzania są orientacyjne.</DemoNote>
          </section>

          <section aria-labelledby="bilety" className="space-y-4">
            <h2 id="bilety">Bilety na trasę</h2>
            <TourTickets stops={tour.stops.map((stop) => stop.slug)} />
          </section>

          <section aria-labelledby="planer" className="space-y-3">
            <h2 id="planer">Chcesz coś zmienić?</h2>
            <p className="text-muted-foreground">
              Planer ułoży dzień z tych samych miejsc z godzinami i przerwą na obiad. Potem możesz je przestawiać, usuwać i dodawać inne.
            </p>
            <Link href={`/plan?trasa=${tour.slug}`} className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
              Dostosuj w planerze
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
