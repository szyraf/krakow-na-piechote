import type { Metadata } from "next";
import Link from "next/link";
import type { Tour } from "@contract";
import { PlaceImage } from "@/components/place-image";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api";
import { duration, km, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Gotowe trasy" };

export default async function ToursPage() {
  const tours = await api<Tour[]>("/tours");
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 py-6">
      <header className="space-y-2">
        <h1>Gotowe trasy</h1>
        <p className="text-muted-foreground">
          Spacery ułożone przez nas z wybranych miejsc. Każda trasa ma mapę, czasy przejść i bilety, które dodasz do koszyka jednym
          przyciskiem.
        </p>
        <Link href="/praktyczne" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
          Zanim wyruszysz: dojazd, bilety, bezpieczeństwo
        </Link>
      </header>
      {tours.length === 0 ? (
        <div className="space-y-3">
          <p>Żadna gotowa trasa nie jest teraz dostępna, bo jej miejsca są czasowo wyłączone z oferty.</p>
          <Link href="/plan" className={buttonVariants({ className: "h-11 px-4" })}>
            Ułóż własny plan
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tours.map((tour) => (
            <li key={tour.slug}>
              <article className="relative flex h-full flex-col overflow-hidden rounded-lg border bg-card hover:bg-accent active:bg-accent">
                <PlaceImage
                  photo={tour.stops[0].photo}
                  alt=""
                  sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                  className="aspect-[4/3] w-full"
                />
                <div className="space-y-1 p-3">
                  <h2 className="text-lg">
                    <Link href={`/trasy/${tour.slug}`} className="after:absolute after:inset-0">
                      {tour.name}
                    </Link>
                  </h2>
                  <p className="text-sm">{tour.audience}</p>
                  <p className="text-sm text-muted-foreground">
                    {plural(tour.stops.length, "przystanek", "przystanki", "przystanków")} · ok. {duration(tour.totalMin)} ·{" "}
                    {km(tour.walkKm)} pieszo
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
