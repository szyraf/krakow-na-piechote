"use client";

import { useEffect, useId, useState } from "react";
import type { Attraction } from "@contract";
import { Modal } from "@/components/modal";
import { settle } from "@/components/tour-tickets";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { allPlaces } from "@/lib/actions";
import type { Result } from "@/lib/api";
import { CATEGORY_LABEL, plural } from "@/lib/format";

/** Lowercase without Polish diacritics, so "kosciol" finds "Kościół". NFD does not split "ł", hence the last step. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ł/g, "l");
}

// ponytail: the list is loaded once and kept until the page is reloaded.
let loading: Promise<Result<Attraction[]>> | null = null;

/** Every place on offer, parts of complexes included. `null` while loading. Shared by the picker and lists that show names for slugs. */
export function usePlaces(): Result<Attraction[]> | null {
  const [places, setPlaces] = useState<Result<Attraction[]> | null>(null);
  useEffect(() => {
    let active = true;
    const current = (loading ??= settle(allPlaces()));
    current.then((result) => {
      // A failed load is forgotten, so opening the picker again retries it.
      if (!result.ok && loading === current) loading = null;
      if (active) setPlaces(result);
    });
    return () => {
      active = false;
    };
  }, []);
  return places;
}

function PlaceSearch({
  exclude,
  skipComplexes,
  onPick,
}: {
  exclude: string[];
  skipComplexes: boolean;
  onPick: (place: Attraction) => void;
}) {
  const places = usePlaces();
  const [query, setQuery] = useState("");
  const inputId = useId();

  if (!places) {
    return (
      <p role="status" className="text-muted-foreground">
        Wczytuję listę miejsc…
      </p>
    );
  }
  if (!places.ok) {
    return (
      <p role="alert" className="text-destructive">
        Nie udało się wczytać listy miejsc. {places.error} Zamknij to okno i otwórz je ponownie.
      </p>
    );
  }

  const complexes = new Set(places.data.map((p) => p.parentSlug));
  const available = places.data.filter((p) => !exclude.includes(p.slug) && !(skipComplexes && complexes.has(p.slug)));
  const wanted = normalize(query.trim());
  const found = available.filter((p) => normalize(p.name).includes(wanted));

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor={inputId}>Szukaj miejsca</Label>
        <Input
          id={inputId}
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11"
        />
      </div>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {available.length === 0
          ? "Wszystkie miejsca są już wybrane."
          : found.length === 0
            ? "Żadne miejsce nie pasuje do tej nazwy. Skróć ją albo wpisz inną."
            : `Do wyboru: ${plural(found.length, "miejsce", "miejsca", "miejsc")}.`}
      </p>
      <ul className="-mx-2">
        {found.map((place) => (
          <li key={place.slug}>
            <button
              type="button"
              onClick={() => onPick(place)}
              className="flex min-h-11 w-full flex-col items-start rounded-md px-2 py-2 text-left hover:bg-accent active:bg-accent"
            >
              <span className="font-heading">{place.name}</span>
              <span className="text-sm text-muted-foreground">{CATEGORY_LABEL[place.category]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Window with a search field for choosing one place.
 * - `exclude`: slugs already chosen, left out of the list.
 * - `skipComplexes`: leaves out places that consist of parts (Wawel), for lists where only something visitable fits.
 * The caller closes the window in `onPick`.
 */
export function PlacePicker({
  open,
  onClose,
  title,
  exclude,
  skipComplexes = false,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  exclude: string[];
  skipComplexes?: boolean;
  onPick: (place: Attraction) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} sheet>
      <PlaceSearch exclude={exclude} skipComplexes={skipComplexes} onPick={onPick} />
    </Modal>
  );
}
