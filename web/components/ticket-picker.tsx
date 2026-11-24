"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { IsoDate, TicketsForDate } from "@contract";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addTickets } from "@/lib/cart";
import { dateFull, dateLong, zl } from "@/lib/format";

/**
 * Visit date and the tickets on sale that day.
 * The date lives in the address (`?data=`): changing it makes the server page load the offers again.
 */
export function TicketPicker({
  attractionName,
  date,
  min,
  max,
  tickets,
}: {
  attractionName: string;
  date: IsoDate;
  min: IsoDate;
  max: IsoDate;
  tickets: TicketsForDate;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [outOfRange, setOutOfRange] = useState(false);
  // Offer and day pairs added during this visit to the page.
  const [added, setAdded] = useState<string[]>([]);

  const inRange = (value: string) => value >= min && value <= max;

  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Label htmlFor={id} className="mb-1.5">
          Data wizyty
        </Label>
        <Input
          id={id}
          type="date"
          defaultValue={date}
          min={min}
          max={max}
          className="h-11"
          aria-describedby={outOfRange ? `${id}-error` : undefined}
          onChange={(e) => {
            const value = e.target.value;
            // Empty or out of range while the date is being typed: wait for a complete one.
            if (!value || !inRange(value)) return;
            setOutOfRange(false);
            startTransition(() => router.replace(`${pathname}?data=${value}`, { scroll: false }));
          }}
          onBlur={(e) => setOutOfRange(e.target.value !== "" && !inRange(e.target.value))}
        />
        {outOfRange && (
          <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
            Wybierz datę od {dateFull(min)} do {dateFull(max)}.
          </p>
        )}
      </div>

      <div aria-live="polite" aria-busy={pending} className="space-y-3">
        <p className="text-sm text-muted-foreground">{pending ? "Sprawdzam oferty…" : `Oferta na dzień: ${dateLong(date)}`}</p>
        {tickets.offers.length === 0 ? (
          <p className="rounded-lg border bg-card p-4">{tickets.note ?? "Na ten dzień nie ma biletów w sprzedaży."}</p>
        ) : (
          <>
            <ul className="space-y-3">
              {tickets.offers.map((offer) => {
                const key = `${offer.id}|${date}`;
                const isAdded = added.includes(key);
                return (
                  <li key={offer.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{offer.label}</p>
                      <p className="text-sm text-muted-foreground">{offer.conditions}</p>
                      <p className="mt-1">
                        <span className="text-lg tabular-nums">{zl(offer.price)}</span>{" "}
                        <span className="text-xs text-muted-foreground">cena demonstracyjna</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        className="h-11 px-4"
                        disabled={isAdded}
                        onClick={() => {
                          addTickets([
                            {
                              offerId: offer.id,
                              title: `${attractionName}: ${offer.label.toLowerCase()}`,
                              price: offer.price,
                              qty: 1,
                              visitDate: date,
                            },
                          ]);
                          setAdded([...added, key]);
                        }}
                      >
                        {isAdded ? "Dodano" : "Dodaj do koszyka"}
                      </Button>
                      {isAdded && (
                        <Link href="/koszyk" className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
                          Przejdź do koszyka
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-muted-foreground">
              Bezpłatna anulacja do dnia przed wizytą. Bilet od razu w telefonie. Liczbę biletów ustawisz w koszyku.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
