"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { AdminOffer, Attraction, AttractionStatus, CategorySlug } from "@contract";
import { importFromWikipedia, resetData, setMarkup, updateAttraction, updateOffer } from "@/app/admin/actions";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Result } from "@/lib/api";
import { BASE_PATH } from "@/lib/base-path";
import { CATEGORY_LABEL, dateFull, SOURCE_LABEL, zl } from "@/lib/format";

const STATUS_LABEL: Record<AttractionStatus, string> = {
  active: "w ofercie",
  closed: "czasowo nieczynna",
  archived: "zarchiwizowana",
  draft: "do weryfikacji",
};

const SELECT_CLASS = "h-11 rounded-md border bg-card px-2";

/** Runs one admin action: pending flag, error text, and a page refresh after success so every table shows the new numbers. */
function useSave() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function save<T>(action: () => Promise<Result<T>>, onSaved?: (data: T) => void) {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      onSaved?.(result.data);
      router.refresh();
    });
  }

  return { pending, error, saved, setError, save };
}

function SaveStatus({ pending, error, saved }: { pending: boolean; error: string | null; saved: boolean }) {
  return (
    <>
      <span aria-live="polite" className="text-sm text-muted-foreground">
        {pending ? "Zapisuję…" : saved ? "Zapisano" : ""}
      </span>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}

export function MarkupForm({ percent }: { percent: number }) {
  const id = useId();
  const [value, setValue] = useState(String(percent));
  const { pending, error, saved, setError, save } = useSave();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(value);
    if (value.trim() === "" || !Number.isInteger(n) || n < 0 || n > 200) {
      setError("Podaj marżę jako liczbę całkowitą od 0 do 200.");
      return;
    }
    save(() => setMarkup(n));
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor={id}>Marża w procentach (0-200)</Label>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={200}
          step={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-11 w-28 tabular-nums"
        />
        <Button type="submit" className="h-11 px-4" disabled={pending}>
          Zapisz marżę
        </Button>
        <SaveStatus pending={pending} error={error} saved={saved} />
      </div>
    </form>
  );
}

/** One row of the source price table. The price is typed in złoty and sent in grosze. */
export function OfferRow({ offer }: { offer: AdminOffer }) {
  const id = useId();
  const name = `${offer.attractionName}: ${offer.label}`;
  const [price, setPrice] = useState((offer.sourcePrice / 100).toFixed(2));
  const [active, setActive] = useState(offer.active);
  const { pending, error, saved, setError, save } = useSave();

  function submit() {
    const sourcePrice = Math.round(Number(price.replace(",", ".")) * 100);
    if (price.trim() === "" || !Number.isFinite(sourcePrice) || sourcePrice < 0) {
      setError("Podaj cenę w złotych, na przykład 10,00.");
      return;
    }
    save(() => updateOffer(offer.id, { sourcePrice, active }));
  }

  return (
    <tr className="border-t align-middle">
      <th scope="row" className="py-2 pr-4 text-left font-normal">
        {offer.attractionName}
      </th>
      <td className="py-2 pr-4">{offer.label}</td>
      <td className="py-2 pr-4">
        <Label htmlFor={id} className="sr-only">
          Cena źródłowa w złotych: {name}
        </Label>
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={0.01}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="h-11 w-28 tabular-nums"
        />
      </td>
      <td className="py-2 pr-4 text-right tabular-nums">{zl(offer.price)}</td>
      <td className="py-2 pr-4">
        <label className="flex min-h-11 items-center gap-2 whitespace-nowrap">
          <Switch checked={active} onCheckedChange={setActive} aria-label={`W sprzedaży: ${name}`} />
          <span aria-hidden="true">{active ? "w sprzedaży" : "wyłączona"}</span>
        </label>
      </td>
      <td className="py-2">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" className="h-11 px-4" disabled={pending} onClick={submit} aria-label={`Zapisz: ${name}`}>
            Zapisz
          </Button>
          <SaveStatus pending={pending} error={error} saved={saved} />
        </div>
      </td>
    </tr>
  );
}

/** One row of the attraction table. Category and status save as soon as they change. */
export function AttractionRow({ attraction }: { attraction: Attraction }) {
  const categoryId = useId();
  const statusId = useId();
  const { pending, error, saved, save } = useSave();

  return (
    <tr className="border-t align-middle">
      <th scope="row" className="py-2 pr-4 text-left font-normal">
        <span className="font-heading">{attraction.name}</span>
      </th>
      <td className="py-2 pr-4">
        <label htmlFor={categoryId} className="sr-only">
          Kategoria: {attraction.name}
        </label>
        <select
          id={categoryId}
          className={SELECT_CLASS}
          value={attraction.category}
          disabled={pending}
          onChange={(e) => save(() => updateAttraction(attraction.slug, { category: e.target.value as CategorySlug }))}
        >
          {Object.entries(CATEGORY_LABEL).map(([slug, label]) => (
            <option key={slug} value={slug}>
              {label}
            </option>
          ))}
        </select>
      </td>
      <td className="py-2 pr-4">
        <label htmlFor={statusId} className="sr-only">
          Status: {attraction.name}
        </label>
        <select
          id={statusId}
          className={SELECT_CLASS}
          value={attraction.status}
          disabled={pending}
          onChange={(e) => save(() => updateAttraction(attraction.slug, { status: e.target.value as AttractionStatus }))}
        >
          {Object.entries(STATUS_LABEL).map(([status, label]) => (
            <option key={status} value={status}>
              {label}
            </option>
          ))}
        </select>
      </td>
      <td className="py-2 pr-4 whitespace-nowrap text-muted-foreground">
        {SOURCE_LABEL[attraction.sources.info.kind]}, {dateFull(attraction.sources.info.checkedAt)}
      </td>
      <td className="py-2">
        <SaveStatus pending={pending} error={error} saved={saved} />
      </td>
    </tr>
  );
}

export function ImportForm() {
  const id = useId();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, setError, save } = useSave();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Wpisz tytuł artykułu.");
      return;
    }
    save(
      () => importFromWikipedia(trimmed),
      ({ result, attraction }) => {
        setMessage(result === "created" ? `Dodano jako szkic: ${attraction.name}` : `Zaktualizowano: ${attraction.name}`);
        setTitle("");
      },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor={id}>Tytuł artykułu w polskiej Wikipedii</Label>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          id={id}
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          aria-describedby={`${id}-hint`}
          className="h-11 max-w-md"
        />
        <Button type="submit" variant="outline" className="h-11 px-4" disabled={pending}>
          {pending ? "Importuję…" : "Importuj"}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        Na przykład: Kościół św. Andrzeja w Krakowie. Import dodaje szkic z opisem, zdjęciem i położeniem, bez godzin
        otwarcia i biletów. Miejsce pojawi się na mapie, gdy zmienisz jego status na „w ofercie”.
      </p>
      <p aria-live="polite" className="text-sm">
        {message}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

export function ResetButton() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setError(null);
    startTransition(async () => {
      const result = await resetData();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Full page load: the reset signed everybody out, so nothing rendered so far is valid.
      window.location.assign(`${BASE_PATH}/`);
    });
  }

  return (
    <>
      <Button type="button" variant="destructive" className="h-11 px-4" onClick={() => setOpen(true)}>
        Przywróć dane startowe
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Przywrócić dane startowe?">
        <div className="space-y-4">
          <p>
            Ta operacja kasuje wszystkie konta, zamówienia i plany, a ceny i atrakcje wracają do stanu początkowego. Nie da się jej
            cofnąć. Po przywróceniu trzeba zalogować się ponownie.
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="destructive" className="h-11 px-4" disabled={pending} onClick={reset}>
              {pending ? "Przywracam…" : "Skasuj i przywróć dane startowe"}
            </Button>
            <Button type="button" variant="outline" className="h-11 px-4" disabled={pending} onClick={() => setOpen(false)}>
              Zostaw bez zmian
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
