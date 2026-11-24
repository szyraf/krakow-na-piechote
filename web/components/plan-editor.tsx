"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Category, Plan, PlanRequest, Trip } from "@contract";
import { deleteTrip, generatePlan, reschedulePlan, saveTrip } from "@/app/plan/actions";
import { AssistantPanel } from "@/components/assistant-panel";
import { GuestGate } from "@/components/guest-gate";
import { Modal } from "@/components/modal";
import { defaultRequest, PlanForm } from "@/components/plan-form";
import { PlanTimeline, stopsOf } from "@/components/plan-timeline";
import { settle, TicketsSummary } from "@/components/tour-tickets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearDraft, loadDraft, saveDraft } from "@/lib/draft";
import { dateFull, dateLong, plural } from "@/lib/format";

/**
 * The plan on screen. `days` (the order of places on each day) is what the visitor edits.
 * `plan` is always the API's answer for exactly this `request` and `days`: all three are replaced together.
 */
type State = { request: PlanRequest; days: string[][]; plan: Plan };
type SavedTrip = Trip & { shareUrl: string };

function summary(request: PlanRequest): string {
  const children = request.childrenAges.length;
  return [
    `od ${dateLong(request.startDate)}`,
    plural(request.days, "dzień", "dni", "dni"),
    ...(request.adults > 0 ? [plural(request.adults, "dorosły", "dorosłych", "dorosłych")] : []),
    ...(children > 0 ? [plural(children, "dziecko", "dzieci", "dzieci")] : []),
  ].join(" · ");
}

/** Saving, the share link and (for a saved trip) its name and removal. Does not change the plan. */
function SavePanel({ state, signedIn, trip }: { state: State; signedIn: boolean; trip?: SavedTrip }) {
  const router = useRouter();
  const [title, setTitle] = useState(trip?.title ?? "");
  const [saved, setSaved] = useState(trip ? { id: trip.id, shareUrl: trip.shareUrl } : (loadDraft()?.saved ?? null));
  // What was saved last: "Zapisano." stays only until the plan or its name changes again.
  const [lastSave, setLastSave] = useState<{ state: State; title: string } | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [link, setLink] = useState<"copied" | "shown" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const name = trip ? title.trim() : `Kraków, ${dateFull(state.request.startDate)}`;
    if (!name) {
      setError("Podaj nazwę planu.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await settle(saveTrip({ id: saved?.id, title: name, request: state.request, days: state.days }));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const reference = { id: result.data.trip.id, shareUrl: result.data.shareUrl };
      setSaved(reference);
      const draft = loadDraft();
      if (!trip && draft) saveDraft({ ...draft, saved: reference });
      setLastSave({ state, title });
      setGateOpen(false);
      // The page heading of a saved trip shows its name.
      if (trip) router.refresh();
    });
  }

  async function copyLink(url: string) {
    // The clipboard exists only on HTTPS and localhost. Without it the address is shown to be copied by hand.
    const copied = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    );
    setLink(copied ? "copied" : "shown");
  }

  function remove(id: string) {
    setDeleteError(null);
    startTransition(async () => {
      const result = await settle(deleteTrip(id));
      if (result.ok) router.push("/konto");
      else setDeleteError(result.error);
    });
  }

  return (
    <section aria-labelledby="plan-zapis" className="space-y-3">
      <h2 id="plan-zapis">Zapis i udostępnianie</h2>
      {trip ? (
        <div className="space-y-2">
          <Label htmlFor="plan-title">Nazwa planu</Label>
          <Input id="plan-title" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} className="h-11 sm:max-w-md" />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Zapisany plan znajdziesz w zakładce Konto i pokażesz innym przez link tylko do odczytu.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          className="h-11 px-4"
          disabled={pending}
          onClick={() => (signedIn ? save() : setGateOpen(true))}
        >
          {pending ? "Zapisuję…" : trip ? "Zapisz zmiany" : "Zapisz plan"}
        </Button>
        {trip && (
          <Button variant="destructive" className="h-11 px-4" disabled={pending} onClick={() => setConfirmDelete(true)}>
            Usuń plan
          </Button>
        )}
      </div>
      {!signedIn && gateOpen && <GuestGate next="/plan" onReady={save} />}

      <div aria-live="polite" className="space-y-3">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {lastSave?.state === state && lastSave.title === title && <p>Zapisano.</p>}
        {saved && (
          <div className="space-y-2">
            <Button variant="outline" className="h-11 px-4" onClick={() => copyLink(saved.shareUrl)}>
              Kopiuj link do planu
            </Button>
            {link === "copied" && <p>Link skopiowany. Pokazuje ostatnio zapisaną wersję planu, tylko do odczytu.</p>}
            {link === "shown" && (
              <div className="space-y-2">
                <Label htmlFor="plan-link">Link do planu (tylko do odczytu)</Label>
                <Input
                  id="plan-link"
                  readOnly
                  autoFocus
                  value={saved.shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-11"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {trip && (
        <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Usunąć ten plan?">
          <div className="space-y-4">
            <p>Plan zniknie z konta, a link do niego przestanie działać. Tego nie da się cofnąć.</p>
            {deleteError && (
              <p role="alert" className="text-sm text-destructive">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="h-11 px-4" disabled={pending} onClick={() => remove(trip.id)}>
                {pending ? "Usuwam…" : "Usuń plan"}
              </Button>
              <Button variant="outline" className="h-11 px-4" onClick={() => setConfirmDelete(false)}>
                Zostaw plan
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

/**
 * The planner: settings, the plan they produce and everything that edits it.
 * This component is the only place that changes `{ request, days, plan }`; children report what the visitor wants.
 *
 * Without `trip` it works on the draft kept in the browser (`/plan`): every change is written there and an existing draft
 * is brought back when the page opens. With `trip` it edits a saved trip and leaves the draft alone.
 */
export function PlanEditor({
  categories,
  signedIn,
  initialMustSee,
  trip,
}: {
  categories: Category[];
  signedIn: boolean;
  /** Stops of a ready-made route to start from (`/plan?trasa=`). */
  initialMustSee?: string[];
  trip?: SavedTrip;
}) {
  const router = useRouter();
  const [state, setState] = useState<State | null>(trip ? { request: trip.request, days: stopsOf(trip.plan), plan: trip.plan } : null);
  const [formOpen, setFormOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [removed, setRemoved] = useState<{ name: string; days: string[][] } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, startTransition] = useTransition();

  /** The one way a plan gets on screen. `days` are read back from the plan, because the API leaves out places no longer on offer. */
  function commit(request: PlanRequest, plan: Plan, undo: { name: string; days: string[][] } | null = null) {
    const days = stopsOf(plan);
    setState({ request, days, plan });
    setRemoved(undo);
    setFormError(null);
    setPlanError(null);
    if (!trip) saveDraft({ request, days, saved: loadDraft()?.saved });
  }

  // A draft left in the browser comes back when the page opens. A ready-made route in the address starts a new plan instead.
  useEffect(() => {
    // `state` is set when Next shows this page again after keeping it in memory: the plan is already here.
    if (trip || initialMustSee || state) return;
    const draft = loadDraft();
    if (!draft) return;
    let stale = false;
    setRestoring(true);
    settle(reschedulePlan(draft.request, draft.days)).then((result) => {
      if (stale) return;
      setRestoring(false);
      if (result.ok) commit(draft.request, result.data);
      else setFormError(`Nie udało się wczytać zapisanego szkicu planu. ${result.error} Odśwież stronę albo ułóż nowy plan.`);
    });
    return () => {
      stale = true;
    };
    // Runs once on purpose: the draft is read when the page opens, later changes come from this component.
  }, []);

  function generate(request: PlanRequest) {
    setFormError(null);
    startTransition(async () => {
      const result = await settle(generatePlan(request));
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      commit(request, result.data);
      setFormOpen(false);
      // Without the route in the address a page refresh brings back this plan, not the empty form for the route.
      if (initialMustSee) router.replace("/plan", { scroll: false });
    });
  }

  /** Every manual change lands here: the API computes times for the new order, then the plan is replaced. */
  function changeDays(days: string[][], removedName?: string) {
    if (!state) return;
    const { request, days: before } = state;
    setPlanError(null);
    startTransition(async () => {
      const result = await settle(reschedulePlan(request, days));
      if (result.ok) commit(request, result.data, removedName ? { name: removedName, days: before } : null);
      else setPlanError(`Nie udało się zmienić planu. ${result.error}`);
    });
  }

  function startOver() {
    clearDraft();
    setState(null);
    setRemoved(null);
    setPlanError(null);
    setFormError(null);
    setConfirmReset(false);
  }

  if (restoring) {
    return (
      <p role="status" className="text-muted-foreground">
        Wczytuję zapisany szkic planu…
      </p>
    );
  }

  const form = (
    <PlanForm
      key={state ? "change" : "new"}
      categories={categories}
      initial={state?.request ?? defaultRequest(initialMustSee)}
      followFavorites={!state && !initialMustSee}
      pending={pending}
      error={formError}
      onSubmit={generate}
    />
  );
  if (!state) return form;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
          <p>{summary(state.request)}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11 px-4" aria-expanded={formOpen} onClick={() => setFormOpen(!formOpen)}>
              {formOpen ? "Ukryj ustawienia" : "Zmień ustawienia"}
            </Button>
            {!trip && (
              <Button variant="outline" className="h-11 px-4" onClick={() => setConfirmReset(true)}>
                Zacznij od nowa
              </Button>
            )}
          </div>
        </div>
        {formOpen && form}
      </div>

      <div className="space-y-3">
        <div aria-live="polite" className="space-y-2">
          {pending && <p className="text-sm text-muted-foreground">Przeliczam plan…</p>}
          {planError && (
            <p role="alert" className="text-sm text-destructive">
              {planError}
            </p>
          )}
          {removed && !pending && (
            <p>
              Usunięto {removed.name}.{" "}
              <button type="button" className="min-h-11 px-2 font-semibold underline underline-offset-4" onClick={() => changeDays(removed.days)}>
                Cofnij
              </button>
            </p>
          )}
        </div>
        <PlanTimeline
          plan={state.plan}
          archivedStops={trip?.archivedStops}
          request={state.request}
          busy={pending}
          onChangeDays={changeDays}
        />
      </div>

      <section aria-labelledby="plan-bilety" className="space-y-3">
        <h2 id="plan-bilety">Koszt biletów</h2>
        <TicketsSummary
          group={{ adults: state.request.adults, childrenAges: state.request.childrenAges }}
          visits={state.plan.days.flatMap((day) => day.stops.map((slug) => ({ slug, date: day.date })))}
          empty="Ten plan nie wymaga biletów."
        />
      </section>

      <SavePanel state={state} signedIn={signedIn} trip={trip} />

      <AssistantPanel request={state.request} days={state.days} onApply={commit} />

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Zacząć od nowa?">
        <div className="space-y-4">
          <p>Ten plan zniknie z urządzenia. Plany zapisane na koncie zostają.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" className="h-11 px-4" onClick={startOver}>
              Zacznij od nowa
            </Button>
            <Button variant="outline" className="h-11 px-4" onClick={() => setConfirmReset(false)}>
              Zostaw plan
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
