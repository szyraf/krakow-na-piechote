"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { List, Map as MapIcon, SlidersHorizontal, X } from "lucide-react";
import type { Attraction, Category, Money, Tour } from "@contract";
import {
  activeFilterCount,
  chipClass,
  exploreHref,
  Filters,
  SearchField,
  useExploreParams,
  type ExploreParams,
} from "@/components/filters";
import { Modal } from "@/components/modal";
import { PlaceCard } from "@/components/place-card";
import { PlacesMap, type MapPoint } from "@/components/places-map";
import { Button, buttonVariants } from "@/components/ui/button";
import { duration, km, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia("(min-width: 1024px)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// On phones the search bar and the card strip lie on top of the map. These classes move Leaflet's zoom buttons,
// its attribution (which must stay readable) and the map's own message out from under them.
// The offsets follow the heights of the two overlays: change them together.
// "!" is needed because Leaflet's stylesheet is outside Tailwind's cascade layer and would win otherwise.
const MAP_UNDER_OVERLAYS =
  "max-lg:[&_.leaflet-top]:top-16! max-lg:[&_.leaflet-bottom]:bottom-[8.25rem]! max-lg:[&>p]:bottom-[8.75rem]";
const LOCATE_UNDER_PANEL = "top-[4.625rem] right-3 lg:top-3";
/** The same two heights in pixels (top-16 and 8.25rem): the first view of the map keeps the pins out from under the overlays. */
const PHONE_COVER = { top: 64, bottom: 132 };

const OUTLINE_BUTTON = buttonVariants({ variant: "outline", className: "h-11 px-2.5" });
// A round button with only an icon, for the phone bar. Each one is named with `aria-label`.
const ICON_BUTTON =
  "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent lg:hidden";

/**
 * The explore screen: the map with a list of the same, identically numbered places.
 * Wide screens show a column with filters and the list next to a sticky map.
 * Phones show the map full screen with a search panel on top and a strip of cards at the bottom,
 * or (`widok=lista`) the plain list.
 */
export function Explore({
  places,
  prices,
  categories,
  tours,
  tour,
  params,
}: {
  /** Filtered places, or the stops of the chosen tour in walking order. */
  places: Attraction[];
  prices: Record<string, Money>;
  categories: Category[];
  tours: Pick<Tour, "slug" | "name">[];
  tour: Pick<Tour, "slug" | "name" | "totalMin" | "walkKm"> | null;
  params: ExploreParams;
}) {
  const { current, change, pending } = useExploreParams(params);
  const desktop = useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const carousel = useRef<HTMLUListElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const listView = params.widok === "lista";

  // A new list means new numbers and a refitted map: a selection carried over would point at the wrong thing.
  const [shown, setShown] = useState(places);
  if (shown !== places) {
    setShown(places);
    setSelected(null);
  }

  const points = useMemo<MapPoint[]>(
    () =>
      places.map((a, i) => ({
        slug: a.slug,
        name: a.name,
        lat: a.lat,
        lng: a.lng,
        label: String(i + 1),
        image: a.photo?.src,
      })),
    [places],
  );

  // Strip -> map: the card scrolled into the middle of the strip becomes the selected pin.
  // This only sets state. Nothing scrolls in response to `selected`, so the two directions cannot chase each other.
  useEffect(() => {
    const root = carousel.current;
    if (!root) return;
    // The first report describes where the cards lie before anyone touched them: no place has been chosen yet.
    let initial = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (initial) {
          initial = false;
          return;
        }
        for (const entry of entries) {
          const slug = (entry.target as HTMLElement).dataset.slug;
          if (slug && entry.intersectionRatio >= 0.6) setSelected(slug);
        }
      },
      { root, threshold: 0.6 },
    );
    for (const card of root.children) observer.observe(card);
    return () => observer.disconnect();
  }, [places, listView]);

  // Map -> strip and list: a tapped pin brings its card to the middle (phone) and its row into view (wide screen).
  // The jump is instant, so no other card passes through the middle on the way and the observer above
  // reports only this same card.
  function pick(slug: string) {
    setSelected(slug);
    const card = `[data-slug="${CSS.escape(slug)}"]`;
    carousel.current?.querySelector(card)?.scrollIntoView({ inline: "center", block: "nearest" });
    list.current?.querySelector(card)?.scrollIntoView({ block: "nearest" });
  }

  const filterCount = activeFilterCount(current);
  const viewSwitch = (
    <Link
      href={exploreHref({ ...current, widok: listView ? undefined : "lista" })}
      aria-label={listView ? "Mapa" : "Lista"}
      className={ICON_BUTTON}
    >
      {listView ? <MapIcon aria-hidden="true" className="size-5" /> : <List aria-hidden="true" className="size-5" />}
    </Link>
  );
  const empty = (
    <div className="rounded-lg border bg-card p-4">
      <p>Żadne miejsce nie pasuje do filtrów.</p>
      <Link href={exploreHref({ widok: current.widok })} className="inline-flex min-h-11 items-center underline underline-offset-4">
        Wyczyść filtry
      </Link>
    </div>
  );
  const tourLinks = (onPick?: () => void) =>
    tours.length > 0 && (
      <nav aria-label="Gotowe trasy" className="space-y-2">
        <p className="text-sm font-medium">Gotowe trasy</p>
        <ul className="flex flex-wrap gap-2">
          {tours.map((t) => (
            <li key={t.slug}>
              <Link
                href={exploreHref({ ...current, trasa: t.slug })}
                onClick={onPick}
                aria-current={t.slug === tour?.slug ? "true" : undefined}
                className={chipClass(t.slug === tour?.slug)}
              >
                {t.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );

  return (
    <div
      className={cn(
        "lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start",
        // The phone map is pinned between the header and the bottom bar by its edges. The edges follow
        // the browser's own bars as they show and hide. A height computed from viewport units does not always.
        listView
          ? "relative"
          : "fixed inset-x-0 top-[var(--header-h)] bottom-[var(--nav-h)] flex flex-col overflow-hidden lg:static lg:overflow-visible",
      )}
    >
      <div className={cn("lg:space-y-4 lg:p-4", listView && "space-y-4 p-4")}>
        <h1 className={cn(!listView && "sr-only lg:not-sr-only")}>Kraków na mapie</h1>

        <div
          className={cn(
            "flex items-center gap-1 lg:flex-wrap lg:gap-2",
            // Phone map: one slim bar over the map, as in map applications, so the map keeps the screen.
            !listView &&
              "absolute inset-x-3 top-3 z-10 rounded-full border bg-card p-1 shadow-lg max-lg:[&_input]:rounded-full max-lg:[&_input]:border-transparent max-lg:[&_input]:bg-transparent! lg:static lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none",
          )}
        >
          {tour ? (
            <>
              <div className={cn("min-w-0 flex-1 lg:basis-full", !listView && "max-lg:pl-3")}>
                <h2 className="truncate text-base lg:text-xl">{tour.name}</h2>
                <p className="truncate text-xs text-muted-foreground lg:text-sm">
                  {duration(tour.totalMin)} · {km(tour.walkKm)}
                </p>
              </div>
              <Link href={`/trasy/${tour.slug}`} className={cn(OUTLINE_BUTTON, !listView && "max-lg:rounded-full")}>
                Zobacz trasę
              </Link>
              <Link href={exploreHref({ ...current, trasa: undefined })} aria-label="Wszystkie miejsca" className={ICON_BUTTON}>
                <X aria-hidden="true" className="size-5" />
              </Link>
              <Link href={exploreHref({ ...current, trasa: undefined })} className={cn(OUTLINE_BUTTON, "max-lg:hidden")}>
                Wszystkie miejsca
              </Link>
              {viewSwitch}
            </>
          ) : (
            <>
              <SearchField q={current.q ?? ""} onChange={(q) => change({ q })} className="min-w-0 flex-1" />
              <button
                type="button"
                aria-label={filterCount > 0 ? `Filtry, wybrane: ${filterCount}` : "Filtry"}
                className={ICON_BUTTON}
                onClick={() => setSheetOpen(true)}
              >
                <SlidersHorizontal aria-hidden="true" className="size-5" />
                {filterCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-primary text-[0.625rem] font-bold text-primary-foreground">
                    {filterCount}
                  </span>
                )}
              </button>
              {viewSwitch}
            </>
          )}
        </div>

        <div className="hidden space-y-4 lg:block">
          {!tour && <Filters params={current} categories={categories} onChange={change} />}
          {tourLinks()}
        </div>

        <section aria-busy={pending} className={cn("space-y-3", !listView && "hidden lg:block")}>
          {!tour && (
            <div aria-live="polite">
              <h2>{plural(places.length, "miejsce", "miejsca", "miejsc")}</h2>
            </div>
          )}
          {places.length === 0 ? (
            empty
          ) : (
            <ol ref={list} className="space-y-3">
              {places.map((a, i) => (
                <li key={a.slug} data-slug={a.slug} aria-current={a.slug === selected ? "true" : undefined}>
                  <PlaceCard
                    a={a}
                    number={String(i + 1)}
                    priceFrom={prices[a.slug]}
                    layout="row"
                    className={cn(a.slug === selected && "border-primary bg-accent")}
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/*
        The map sticks inside a plain grid cell. A sticky grid item itself is laid out by Safari
        at the full page width once Leaflet starts, which pushes the map past the right edge.
      */}
      <div className={cn(listView ? "hidden" : "flex min-h-0 flex-1 flex-col", "lg:block lg:min-w-0 lg:self-stretch")}>
        <PlacesMap
          points={points}
          route={tour !== null}
          selected={selected}
          onSelect={pick}
          // On a phone the card strip shows the tapped place, a popup would only cover the map.
          popups={desktop}
          // All places at once pile up in the centre. A tour has a handful of stops and each number must stay readable.
          declutter={tour === null}
          coverTop={desktop ? 0 : PHONE_COVER.top}
          coverBottom={desktop ? 0 : PHONE_COVER.bottom}
          className={cn(MAP_UNDER_OVERLAYS, "min-h-0 flex-1 lg:sticky lg:top-[var(--header-h)] lg:h-[calc(100dvh-var(--header-h))]")}
          locateClassName={LOCATE_UNDER_PANEL}
        />
      </div>

      {!listView && (
        <section className="absolute inset-x-0 bottom-0 z-10 lg:hidden">
          <h2 className="sr-only">Miejsca na mapie</h2>
          {places.length === 0 ? (
            <div className="px-3 pb-3">{empty}</div>
          ) : (
            <ul
              ref={carousel}
              // Side padding of half the free width lets the first and the last card stop in the middle too.
              className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%-8.75rem)] pb-3"
            >
              {places.map((a, i) => (
                <li key={a.slug} data-slug={a.slug} className="flex shrink-0">
                  <PlaceCard a={a} number={String(i + 1)} priceFrom={prices[a.slug]} layout="compact" />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtry" sheet>
        <div className="space-y-5">
          <Filters params={current} categories={categories} onChange={change} />
          {tourLinks(() => setSheetOpen(false))}
          <Button className="h-11 w-full" aria-busy={pending} onClick={() => setSheetOpen(false)}>
            Pokaż wyniki ({places.length})
          </Button>
        </div>
      </Modal>
    </div>
  );
}
