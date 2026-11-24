"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { Review, ReviewSummary, ReviewTag } from "@contract";
import { addReview, deleteReview } from "@/app/miejsca/actions";
import { DemoNote } from "@/components/demo-note";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { dateTime, plural, REVIEW_CONS, REVIEW_PROS, REVIEW_TAG_LABEL } from "@/lib/format";

const RATINGS = [1, 2, 3, 4, 5] as const;
const MAX_TAGS = 5;
const MAX_TEXT = 500;
const TAG_GROUPS = [
  ["Co było dobre", REVIEW_PROS],
  ["Co było słabe", REVIEW_CONS],
] as const;

const tagCounts = (entries: ReviewSummary["pros"]) =>
  entries.length > 0 ? entries.map((e) => `${REVIEW_TAG_LABEL[e.tag]} (${e.count})`).join(", ") : "brak";

/**
 * Visitors' reviews of one place: the summary, the list and the form.
 * Nobody has to sign in to write one. `canAdd` false (archived place) hides the form.
 * `moderator` (an administrator) may remove any review.
 */
export function Reviews({
  slug,
  summary,
  reviews,
  canAdd,
  moderator,
}: {
  slug: string;
  summary: ReviewSummary;
  reviews: Review[];
  canAdd: boolean;
  moderator: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const mine = reviews.find((r) => r.mine);
  const [rating, setRating] = useState<Review["rating"] | null>(mine?.rating ?? null);
  const [tags, setTags] = useState<ReviewTag[]>(mine?.tags ?? []);
  const [text, setText] = useState(mine?.text ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setSaved(false);
    if (rating === null) {
      setFormError("Wybierz ocenę od 1 do 5.");
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await addReview({ attractionSlug: slug, rating, tags, text: text.trim() });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  function remove(review: Review) {
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteReview(review.id);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      setToDelete(null);
      if (review.mine) {
        setSaved(false);
        setRating(null);
        setTags([]);
        setText("");
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div aria-live="polite" className="space-y-3">
        {summary.count >= 3 && summary.average !== null ? (
          <dl className="space-y-1 rounded-lg border bg-card p-4">
            <div className="flex gap-2">
              <dt>Średnia ocena:</dt>
              <dd className="font-medium tabular-nums">
                {summary.average.toLocaleString("pl-PL", { minimumFractionDigits: 1 })} na 5 (
                {plural(summary.count, "opinia", "opinie", "opinii")})
              </dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt>Najczęściej chwalone:</dt>
              <dd className="text-muted-foreground">{tagCounts(summary.pros)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt>Najczęściej krytykowane:</dt>
              <dd className="text-muted-foreground">{tagCounts(summary.cons)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-muted-foreground">Za mało opinii na podsumowanie.</p>
        )}

        {reviews.length === 0 ? (
          <p>Nikt jeszcze nie ocenił tego miejsca.</p>
        ) : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="space-y-2 rounded-lg border bg-card p-4">
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-medium tabular-nums">Ocena: {r.rating} na 5</span>
                  {r.demo && <span className="rounded-sm border px-1.5 text-xs">DEMO</span>}
                  <span className="text-sm text-muted-foreground">
                    {r.mine ? "Twoja opinia" : r.authorName}, {dateTime(r.createdAt)}
                  </span>
                </p>
                {r.tags.length > 0 && <p className="text-sm">{r.tags.map((tag) => REVIEW_TAG_LABEL[tag]).join(" · ")}</p>}
                {r.text && <p>{r.text}</p>}
                {(r.mine || moderator) && (
                  <Button variant="destructive" className="h-11 px-4" onClick={() => setToDelete(r)}>
                    {r.mine ? "Usuń moją opinię" : "Usuń opinię"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {reviews.some((r) => r.demo) && <DemoNote>Opinie z etykietą DEMO są przykładowe: napisaliśmy je sami.</DemoNote>}
      </div>

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title={toDelete?.mine === false ? "Usunąć tę opinię?" : "Usunąć Twoją opinię?"}>
        <div className="space-y-4">
          <p>Opinia zniknie ze strony tego miejsca. Tego nie da się cofnąć.</p>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button variant="destructive" className="h-11 px-4" disabled={pending} onClick={() => toDelete && remove(toDelete)}>
              {pending ? "Usuwam…" : "Usuń opinię"}
            </Button>
            <Button variant="outline" className="h-11 px-4" onClick={() => setToDelete(null)}>
              Zostaw opinię
            </Button>
          </div>
        </div>
      </Modal>

      {canAdd && (
        <form
          className="space-y-4 rounded-lg border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h3 className="text-lg">{mine ? "Zmień swoją opinię" : "Dodaj opinię"}</h3>
          {!mine && (
            <p className="text-sm text-muted-foreground">
              Bez konta i logowania. Opinię zobaczy każdy, kto otworzy tę stronę. Zmienisz ją albo usuniesz w tej samej przeglądarce.
            </p>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Ocena (1: słabo, 5: bardzo dobrze)</legend>
            <div className="flex gap-2">
              {RATINGS.map((n) => (
                <label
                  key={n}
                  className="grid size-11 cursor-pointer place-items-center rounded-md border text-lg tabular-nums hover:bg-accent has-checked:border-primary has-checked:bg-primary has-checked:font-bold has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name={`${id}-rating`}
                    value={n}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                    className="sr-only"
                  />
                  <span className="sr-only">Ocena </span>
                  {n}
                </label>
              ))}
            </div>
          </fieldset>

          {TAG_GROUPS.map(([legend, group]) => (
            <fieldset key={legend}>
              <legend className="text-sm font-medium">{legend}</legend>
              <div className="grid sm:grid-cols-2">
                {group.map((tag) => {
                  const checked = tags.includes(tag);
                  return (
                    <Label key={tag} className="min-h-11 cursor-pointer gap-3 text-base font-normal">
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        checked={checked}
                        disabled={!checked && tags.length >= MAX_TAGS}
                        onChange={() => setTags(checked ? tags.filter((t) => t !== tag) : [...tags, tag])}
                      />
                      {REVIEW_TAG_LABEL[tag]}
                    </Label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <p className="text-sm text-muted-foreground">Możesz zaznaczyć najwyżej {MAX_TAGS} etykiet.</p>

          <div>
            <Label htmlFor={`${id}-text`} className="mb-1.5">
              Twoja opinia (nieobowiązkowo)
            </Label>
            <textarea
              id={`${id}-text`}
              value={text}
              maxLength={MAX_TEXT}
              rows={4}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-lg border border-input bg-input/30 px-2.5 py-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <p className="text-right text-sm text-muted-foreground tabular-nums">
              {text.length}/{MAX_TEXT}
            </p>
          </div>

          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="outline" className="h-11 px-4" disabled={pending}>
              {pending ? "Zapisuję…" : mine ? "Zapisz zmienioną opinię" : "Dodaj opinię"}
            </Button>
            {saved && <p role="status">Opinia zapisana.</p>}
          </div>
        </form>
      )}
    </div>
  );
}
