import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Order, Trip } from "@contract";
import { AuthForm } from "@/components/auth-forms";
import { GuestGate } from "@/components/guest-gate";
import { Button, buttonVariants } from "@/components/ui/button";
import { logout } from "@/lib/actions";
import { api, currentUser } from "@/lib/api";
import { dateLong, dateTime, ORDER_STATUS_LABEL, plural, zl } from "@/lib/format";

export const metadata: Metadata = { title: "Konto" };

const CARD = "rounded-lg border bg-card p-4";
const ROW_LINK = "flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-accent active:bg-accent";

export default async function AccountPage({ searchParams }: PageProps<"/konto">) {
  const { next: rawNext } = await searchParams;
  // Only a path inside this app: an outside address here would turn the sign-in form into an open redirect.
  const next = typeof rawNext === "string" && /^\/(?![/\\])/.test(rawNext) ? rawNext : "/konto";
  const user = await currentUser();

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-8 p-4 py-6">
        <h1>Konto</h1>
        <GuestGate next={next} accountLink={false} />
        <section aria-labelledby="logowanie" className="space-y-3">
          <h2 id="logowanie">Zaloguj się</h2>
          <AuthForm mode="login" next={next} />
          <p className="text-sm text-muted-foreground">Konto demo: demo@krakow.pl / demo1234</p>
        </section>
        <section aria-labelledby="rejestracja" className="space-y-3">
          <h2 id="rejestracja">Załóż konto</h2>
          <AuthForm mode="register" next={next} />
        </section>
      </div>
    );
  }
  // Reached right after "Kontynuuj jako gość" on this page: go back to where the visitor came from.
  if (next !== "/konto") redirect(next);

  const [orders, trips] = await Promise.all([api<Order[]>("/orders"), api<Trip[]>("/trips")]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 p-4 py-6">
      <h1>Cześć, {user.name}</h1>

      {user.guest && (
        <section aria-labelledby="konto-goscia" className={`${CARD} space-y-4`}>
          <h2 id="konto-goscia">Zapisz swoje konto</h2>
          <p>Konto gościa działa tylko na tym urządzeniu. Dodaj e-mail i hasło, żeby nie stracić biletów.</p>
          <AuthForm mode="upgrade" />
        </section>
      )}

      <section aria-labelledby="zamowienia" className="space-y-3">
        <h2 id="zamowienia">Moje bilety i zamówienia</h2>
        {orders.length === 0 ? (
          <div className="space-y-3">
            <p className="text-muted-foreground">Nie masz jeszcze biletów.</p>
            <Link href="/trasy" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
              Zobacz gotowe trasy
            </Link>
          </div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={`/konto/zamowienia/${order.id}`} className={ROW_LINK}>
                  <span>
                    <span className="block font-medium underline underline-offset-4">Zamówienie {order.number}</span>
                    <span className="block text-sm text-muted-foreground">
                      {dateTime(order.createdAt)}, {ORDER_STATUS_LABEL[order.status]}
                    </span>
                  </span>
                  <span className="tabular-nums">{zl(order.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="plany" className="space-y-3">
        <h2 id="plany">Moje plany</h2>
        {trips.length === 0 ? (
          <div className="space-y-3">
            <p className="text-muted-foreground">Nie masz zapisanych planów.</p>
            <Link href="/plan" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
              Ułóż plan
            </Link>
          </div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {trips.map((trip) => (
              <li key={trip.id}>
                <Link href={`/plan/${trip.id}`} className={ROW_LINK}>
                  <span>
                    <span className="block font-medium underline underline-offset-4">{trip.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      od {dateLong(trip.request.startDate)}, {plural(trip.plan.days.length, "dzień", "dni", "dni")},{" "}
                      {plural(
                        trip.plan.days.reduce((n, day) => n + day.stops.length, 0),
                        "miejsce",
                        "miejsca",
                        "miejsc",
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {user.role === "admin" && (
          <Link href="/admin" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
            Panel administratora
          </Link>
        )}
        <form action={logout}>
          <Button type="submit" variant="outline" className="h-11 px-4">
            Wyloguj
          </Button>
        </form>
      </div>
    </div>
  );
}
