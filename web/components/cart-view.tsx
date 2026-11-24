"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { InsurancePlan, IsoDate, Order, OrderItemInput } from "@contract";
import { checkout, insurancePlans, quoteCart } from "@/app/koszyk/actions";
import { DemoNote } from "@/components/demo-note";
import { GuestGate } from "@/components/guest-gate";
import { Stepper } from "@/components/stepper";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/api";
import {
  addTickets,
  clearCart,
  removeTicket,
  replaceCart,
  setInsurance,
  setQty,
  setVisitDate,
  useCart,
  type CartTicket,
} from "@/lib/cart";
import { dayFromToday, zl } from "@/lib/format";

const OFFLINE = "Nie udało się połączyć z serwerem.";
const CARD = "rounded-lg border bg-card p-4";

const noSubscription = () => () => {};
/** Identifies what was priced: offers and dates, not quantities and not the order of lines. */
const keyOf = (tickets: CartTicket[]) =>
  tickets
    .map((t) => `${t.offerId}|${t.visitDate}`)
    .sort()
    .join(",");
const dateInputId = (offerId: string, visitDate: IsoDate) => `data-${offerId}-${visitDate}`;

// crypto.randomUUID exists only on HTTPS and localhost, and the demo server may run on plain HTTP.
function newOrderId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function CartView({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const cart = useCart();
  // The cart is always empty on the server and during hydration: nothing is shown until the stored one is read.
  const mounted = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const latest = useRef(cart);
  useEffect(() => {
    latest.current = cart;
  });

  const today = dayFromToday();
  const lastDay = dayFromToday(365);
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= today && value <= lastDay;

  // --- Tickets: prices and titles refreshed from the API on entry and after every change of dates.
  const [quoted, setQuoted] = useState<{ key: string; error: string | null } | null>(null);
  const [dropped, setDropped] = useState<string[]>([]);
  const [removed, setRemoved] = useState<CartTicket | null>(null);
  const key = keyOf(cart.tickets);
  const quotePending = key !== "" && quoted?.key !== key;

  useEffect(() => {
    if (!key || quoted?.key === key) return;
    let stale = false;
    const items = latest.current.tickets.map(({ offerId, visitDate }) => ({ offerId, visitDate }));
    quoteCart(items)
      .catch((): Result<never> => ({ ok: false, error: OFFLINE }))
      .then((result) => {
        if (stale) return;
        if (!result.ok) {
          setQuoted({ key, error: result.error });
          return;
        }
        const now = latest.current;
        const kept: CartTicket[] = [];
        const notes: string[] = [];
        let unquoted = false;
        for (const ticket of now.tickets) {
          const line = result.data.find((q) => q.offerId === ticket.offerId && q.visitDate === ticket.visitDate);
          if (!line) {
            unquoted = true; // added in another tab while the request was on its way
            kept.push(ticket);
          } else if (line.ok) kept.push({ ...ticket, title: line.title, price: line.price });
          else notes.push(`${ticket.title}: ${line.note ?? "Oferta nie jest już dostępna."}`);
        }
        replaceCart({ ...now, tickets: kept });
        if (notes.length > 0) setDropped((d) => [...d, ...notes]);
        setQuoted({ key: unquoted ? key : keyOf(kept), error: null });
      });
    return () => {
      stale = true;
    };
  }, [key, quoted]);

  function changeDate(ticket: CartTicket, value: string) {
    if (!validDate(value)) return;
    setVisitDate(ticket.offerId, ticket.visitDate, value);
    // The line is rendered anew under its new date: give the keyboard focus back to the field.
    requestAnimationFrame(() => document.getElementById(dateInputId(ticket.offerId, value))?.focus());
  }

  // --- Insurance: the API computes the price for the chosen group and number of days.
  const people = cart.insurance?.people ?? 1;
  const days = cart.insurance?.days ?? 1;
  const plansKey = `${people}|${days}`;
  const hasContent = cart.tickets.length > 0 || cart.insurance !== null;
  const [plans, setPlans] = useState<{ key: string; list: InsurancePlan[] } | null>(null);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [plansRetry, setPlansRetry] = useState(0);

  useEffect(() => {
    if (!hasContent) return;
    let stale = false;
    insurancePlans(people, days)
      .catch((): Result<never> => ({ ok: false, error: OFFLINE }))
      .then((result) => {
        if (stale) return;
        if (result.ok) setPlans({ key: `${people}|${days}`, list: result.data });
        setPlansError(result.ok ? null : result.error);
      });
    return () => {
      stale = true;
    };
  }, [hasContent, people, days, plansRetry]);

  function choosePlan(planId: InsurancePlan["id"]) {
    const firstVisit = cart.tickets.map((t) => t.visitDate).sort()[0];
    setInsurance({
      planId,
      people,
      days,
      startDate: cart.insurance?.startDate ?? (firstVisit && firstVisit > today ? firstVisit : dayFromToday(1)),
    });
  }

  // --- Totals.
  const ticketsTotal = cart.tickets.reduce((sum, t) => sum + t.price * t.qty, 0);
  const chosenPlan = cart.insurance && plans?.key === plansKey ? plans.list.find((p) => p.id === cart.insurance?.planId) : undefined;
  const insuranceTotal = cart.insurance ? (chosenPlan?.total ?? null) : 0;
  const total = insuranceTotal === null ? null : ticketsTotal + insuranceTotal;

  // --- Payment.
  const [code, setCode] = useState("");
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [rejectedOrderId, setRejectedOrderId] = useState<string | null>(null);
  const inFlight = useRef(false);
  // The order key stays the same for a repeated send of the same cart and code, so the server recognises the repeat.
  // It is replaced only once the server has answered with an order.
  const orderKey = useRef<{ payload: string; id: string } | null>(null);

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const items: OrderItemInput[] = [
      ...cart.tickets.map((t) => ({ type: "ticket" as const, offerId: t.offerId, qty: t.qty, visitDate: t.visitDate })),
      ...(cart.insurance ? [{ type: "insurance" as const, ...cart.insurance }] : []),
    ];
    const payload = JSON.stringify([items, code]);
    if (orderKey.current?.payload !== payload) orderKey.current = { payload, id: newOrderId() };
    inFlight.current = true;
    setPaying(true);
    setPayError(null);
    setRejectedOrderId(null);
    const result = await checkout(orderKey.current.id, items, code).catch((): Result<Order> => ({ ok: false, error: OFFLINE }));
    inFlight.current = false;
    if (!result.ok) {
      setPayError(result.error);
      setPaying(false);
      return;
    }
    orderKey.current = null;
    if (result.data.status === "paid") {
      setPaid(true);
      clearCart();
      router.push(`/konto/zamowienia/${result.data.id}`);
      return;
    }
    setRejectedOrderId(result.data.id);
    setPaying(false);
  }

  if (!mounted) {
    return (
      <p role="status" className="text-muted-foreground">
        Wczytuję koszyk…
      </p>
    );
  }
  if (paid) return <p role="status">Płatność przyjęta (symulacja). Otwieram zamówienie…</p>;

  const tickets = [...cart.tickets].sort((a, b) => a.visitDate.localeCompare(b.visitDate) || a.title.localeCompare(b.title, "pl"));

  return (
    <div className="space-y-8">
      <div aria-live="polite" className="space-y-3 empty:hidden">
        {dropped.length > 0 && (
          <div className={CARD}>
            <p className="font-medium">Usunięto z koszyka, bo nie da się już tego kupić:</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {dropped.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          </div>
        )}
        {removed && (
          <p className={`${CARD} flex flex-wrap items-center justify-between gap-x-3`}>
            <span>Usunięto {removed.title}.</span>
            <Button
              variant="outline"
              className="h-11 px-4"
              onClick={() => {
                addTickets([removed]);
                setRemoved(null);
              }}
            >
              Cofnij
            </Button>
          </p>
        )}
      </div>

      {!hasContent ? (
        <div className="space-y-4">
          <p>Koszyk jest pusty.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/" className={buttonVariants({ className: "h-11 px-4" })}>
              Wybierz miejsca na mapie
            </Link>
            <Link href="/trasy" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
              Zobacz gotowe trasy
            </Link>
          </div>
        </div>
      ) : (
        <>
          {tickets.length > 0 && (
            <section aria-labelledby="koszyk-bilety" className="space-y-3">
              <h2 id="koszyk-bilety">Bilety</h2>
              {quoted?.error && (
                <div role="alert" className="space-y-2 text-sm text-destructive">
                  <p>Nie udało się odświeżyć cen. {quoted.error}</p>
                  <Button variant="outline" className="h-11 px-4" onClick={() => setQuoted(null)}>
                    Odśwież ceny ponownie
                  </Button>
                </div>
              )}
              <ul className="space-y-3">
                {tickets.map((t) => {
                  const inputId = dateInputId(t.offerId, t.visitDate);
                  return (
                    <li key={inputId} className={`${CARD} space-y-3`}>
                      <h3 className="text-lg">{t.title}</h3>
                      <div className="space-y-1.5">
                        <Label htmlFor={inputId}>Data wizyty</Label>
                        <Input
                          id={inputId}
                          type="date"
                          min={today}
                          max={lastDay}
                          required
                          defaultValue={t.visitDate}
                          onChange={(e) => changeDate(t, e.target.value)}
                          className="h-11 w-auto"
                        />
                      </div>
                      <Stepper label="Liczba biletów" value={t.qty} min={1} max={20} onChange={(qty) => setQty(t.offerId, t.visitDate, qty)} />
                      <div className="flex items-center justify-between gap-3">
                        <Button
                          variant="outline"
                          className="h-11 px-4"
                          aria-label={`Usuń: ${t.title}`}
                          onClick={() => setRemoved(removeTicket(t.offerId, t.visitDate) ?? null)}
                        >
                          Usuń
                        </Button>
                        <p className="text-right tabular-nums">
                          <span className="text-sm text-muted-foreground">
                            {t.qty} × {zl(t.price)} ={" "}
                          </span>
                          <span className="font-medium">{zl(t.price * t.qty)}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section aria-labelledby="koszyk-ubezpieczenie" className="space-y-3">
            <h2 id="koszyk-ubezpieczenie">Ubezpieczenie podróży (fikcyjne)</h2>
            <DemoNote>To symulacja. Nie zawierasz umowy ubezpieczenia i nie masz ochrony.</DemoNote>
            <fieldset className="space-y-3">
              <legend className="sr-only">Plan ubezpieczenia</legend>
              <label className={`${CARD} flex min-h-11 items-center gap-3`}>
                <input
                  type="radio"
                  name="plan"
                  className="size-5 accent-primary"
                  checked={cart.insurance === null}
                  onChange={() => setInsurance(null)}
                />
                Bez ubezpieczenia
              </label>
              {plans?.list.map((plan) => (
                <div key={plan.id} className={`${CARD} space-y-3`}>
                  <label className="flex min-h-11 items-center gap-3">
                    <input
                      type="radio"
                      name="plan"
                      className="size-5 shrink-0 accent-primary"
                      checked={cart.insurance?.planId === plan.id}
                      onChange={() => choosePlan(plan.id)}
                    />
                    <span>
                      <span className="block font-medium">{plan.name}</span>
                      <span className="block text-sm text-muted-foreground tabular-nums">
                        {zl(plan.dayPrice)} za dzień, {plan.perPerson ? "za osobę" : "za całą grupę"}
                      </span>
                    </span>
                  </label>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <p className="font-medium">Obejmuje</p>
                      <ul className="list-disc pl-5 text-muted-foreground">
                        {plan.coverage.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium">Nie obejmuje</p>
                      <ul className="list-disc pl-5 text-muted-foreground">
                        {plan.exclusions.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}
            </fieldset>
            {!plans && !plansError && (
              <p role="status" className="text-sm text-muted-foreground">
                Wczytuję plany ubezpieczenia…
              </p>
            )}
            {plansError && (
              <div role="alert" className="space-y-2 text-sm text-destructive">
                <p>Nie udało się pobrać ubezpieczeń. {plansError}</p>
                <Button variant="outline" className="h-11 px-4" onClick={() => setPlansRetry((n) => n + 1)}>
                  Pobierz ubezpieczenia ponownie
                </Button>
              </div>
            )}
            {cart.insurance && (
              <div className={`${CARD} space-y-3`}>
                <Stepper
                  label="Liczba osób"
                  value={cart.insurance.people}
                  min={1}
                  max={20}
                  onChange={(value) => cart.insurance && setInsurance({ ...cart.insurance, people: value })}
                />
                <Stepper
                  label="Liczba dni"
                  value={cart.insurance.days}
                  min={1}
                  max={30}
                  onChange={(value) => cart.insurance && setInsurance({ ...cart.insurance, days: value })}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="ubezpieczenie-start">Początek ochrony</Label>
                  <Input
                    id="ubezpieczenie-start"
                    type="date"
                    min={today}
                    max={lastDay}
                    required
                    defaultValue={cart.insurance.startDate}
                    onChange={(e) =>
                      cart.insurance && validDate(e.target.value) && setInsurance({ ...cart.insurance, startDate: e.target.value })
                    }
                    className="h-11 w-auto"
                  />
                </div>
                <p aria-live="polite" className="tabular-nums">
                  Cena ubezpieczenia: <span className="font-medium">{insuranceTotal === null ? "liczę…" : zl(insuranceTotal)}</span>
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="koszyk-podsumowanie" className="space-y-3">
            <h2 id="koszyk-podsumowanie">Podsumowanie</h2>
            <dl aria-live="polite" className={`${CARD} space-y-2 tabular-nums`}>
              <div className="flex justify-between gap-3">
                <dt>Bilety</dt>
                <dd>{zl(ticketsTotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Ubezpieczenie</dt>
                <dd>{insuranceTotal === null ? "liczę…" : zl(insuranceTotal)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t pt-2 text-lg font-medium">
                <dt>Razem</dt>
                <dd>{total === null ? "liczę…" : zl(total)}</dd>
              </div>
            </dl>
            <p className="text-sm text-muted-foreground">Cena zawiera opłatę serwisową.</p>
            <DemoNote>Ceny demonstracyjne.</DemoNote>
          </section>

          <section aria-labelledby="koszyk-platnosc" className="space-y-3">
            <h2 id="koszyk-platnosc">Płatność (symulacja)</h2>
            {signedIn ? (
              <form onSubmit={pay} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="kod-blik">Kod BLIK</Label>
                  <Input
                    id="kod-blik"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    aria-describedby="kod-blik-pomoc"
                    className="h-11 w-32 text-lg tabular-nums"
                  />
                  <p id="kod-blik-pomoc" className="text-sm text-muted-foreground">
                    Wpisz dowolne 6 cyfr. Żadne pieniądze nie są pobierane. Kod 000000 pokazuje odrzuconą płatność.
                  </p>
                </div>
                <Button type="submit" className="h-12 w-full px-4 text-base sm:w-auto" disabled={paying || quotePending || total === null}>
                  {paying ? "Płacę…" : total === null || quotePending ? "Liczę cenę…" : `Zapłać ${zl(total)}`}
                </Button>
                {payError && (
                  <p role="alert" className="text-sm text-destructive">
                    {payError}
                  </p>
                )}
                {rejectedOrderId && (
                  <p role="alert" className="text-sm text-destructive">
                    Płatność odrzucona (symulacja). Spróbuj z innym kodem.{" "}
                    <Link
                      href={`/konto/zamowienia/${rejectedOrderId}`}
                      className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4"
                    >
                      Zobacz nieudane zamówienie
                    </Link>
                  </p>
                )}
              </form>
            ) : (
              <GuestGate next="/koszyk" />
            )}
          </section>
        </>
      )}
    </div>
  );
}
