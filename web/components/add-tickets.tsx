"use client";

import Link from "next/link";
import { useState } from "react";
import type { TicketSuggestion } from "@contract";
import { Button, buttonVariants } from "@/components/ui/button";
import { addTickets } from "@/lib/cart";
import { zl } from "@/lib/format";

/**
 * Puts all suggested tickets (for a ready-made route or a plan) into the cart with one tap.
 * After adding, the button turns into a link to the cart, so a second tap cannot add the tickets twice.
 */
export function AddTicketsButton({ suggestion }: { suggestion: TicketSuggestion }) {
  const [addedFor, setAddedFor] = useState<TicketSuggestion | null>(null);

  if (addedFor === suggestion) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="status">Dodano do koszyka.</p>
        <Link href="/koszyk" className={buttonVariants({ className: "h-11 px-4" })}>
          Przejdź do koszyka
        </Link>
      </div>
    );
  }

  function add() {
    addTickets(
      suggestion.lines.map((line) => ({
        offerId: line.offerId,
        title: `${line.attractionName}: ${line.label.toLowerCase()}`,
        price: line.unitPrice,
        qty: line.qty,
        visitDate: line.visitDate,
      })),
    );
    setAddedFor(suggestion);
  }

  return (
    <Button className="h-11 px-4" disabled={suggestion.lines.length === 0} onClick={add}>
      Dodaj bilety do koszyka ({zl(suggestion.total)})
    </Button>
  );
}
