import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { TicketCheck } from "@contract";
import { api, ApiError } from "@/lib/api";
import { dateFull } from "@/lib/format";

export const metadata: Metadata = { title: "Sprawdzenie biletu" };

/** Opened by scanning the QR code of a ticket. Public, so it shows nothing about the buyer. */
export default async function TicketPage({ params }: PageProps<"/bilet/[code]">) {
  const { code } = await params;
  const ticket = await api<TicketCheck>(`/orders/ticket/${encodeURIComponent(code)}`).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4 py-10 text-center">
      <h1 className={ticket.valid ? "text-success" : "text-destructive"}>{ticket.valid ? "Bilet ważny" : "Bilet nieważny"}</h1>
      <p>
        {ticket.valid
          ? "Zamówienie jest opłacone."
          : ticket.status === "cancelled"
            ? "Zamówienie zostało anulowane."
            : "Ten bilet nie uprawnia do wejścia."}
      </p>
      <div className="space-y-1 rounded-lg border bg-card p-4">
        <p className="font-heading text-xl">{ticket.title}</p>
        <p>Wizyta: {dateFull(ticket.visitDate)}</p>
      </div>
      <p className="text-sm font-medium">BILET DEMONSTRACYJNY</p>
    </div>
  );
}
