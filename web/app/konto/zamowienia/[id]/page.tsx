import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import type { Order } from "@contract";
import { CancelOrder } from "@/components/cancel-order";
import { DemoNote } from "@/components/demo-note";
import { buttonVariants } from "@/components/ui/button";
import { api, ApiError, currentUser, publicUrl } from "@/lib/api";
import { dateFull, dateTime, dayFromToday, ORDER_STATUS_LABEL, zl } from "@/lib/format";

// Asked once per request: the page title and the page itself need the same order.
const loadOrder = cache(async (id: string): Promise<Order> => {
  const path = `/konto/zamowienia/${encodeURIComponent(id)}`;
  if (!(await currentUser())) redirect(`/konto?next=${encodeURIComponent(path)}`);
  try {
    return await api<Order>(`/orders/${encodeURIComponent(id)}`);
  } catch (e) {
    // Somebody else's order answers 404 as well: its existence is not revealed.
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

export async function generateMetadata({ params }: PageProps<"/konto/zamowienia/[id]">): Promise<Metadata> {
  const order = await loadOrder((await params).id);
  return { title: `Zamówienie ${order.number}` };
}

export default async function OrderPage({ params }: PageProps<"/konto/zamowienia/[id]">) {
  const order = await loadOrder((await params).id);
  const base = publicUrl();
  const tickets = await Promise.all(
    order.tickets.map(async (ticket) => ({
      ...ticket,
      qr: await QRCode.toDataURL(`${base}/bilet/${ticket.code}`, { margin: 2, width: 400 }),
    })),
  );
  const cancellable = order.cancellableUntil !== null && dayFromToday() <= order.cancellableUntil;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 p-4 py-6">
      <div className="space-y-2">
        <h1>Zamówienie {order.number}</h1>
        <p className="text-muted-foreground">{dateTime(order.createdAt)}</p>
        <p>
          Status: <span className={order.status === "paid" ? "font-medium text-success" : "font-medium"}>{ORDER_STATUS_LABEL[order.status]}</span>
        </p>
        {order.status === "cancelled" && <p>Zamówienie anulowane. Bilety są nieważne.</p>}
        {order.status === "failed" && (
          <div className="space-y-3">
            <p>Płatność odrzucona. Nic nie zostało pobrane.</p>
            <Link href="/koszyk" className={buttonVariants({ className: "h-11 px-4" })}>
              Wróć do koszyka
            </Link>
          </div>
        )}
      </div>

      {tickets.length > 0 && order.status === "paid" && (
        <section aria-labelledby="bilety" className="space-y-3">
          <h2 id="bilety">Bilety</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {tickets.map((ticket) => (
              <li key={ticket.code} className="flex flex-col items-center gap-2 rounded-lg border bg-card p-4 text-center">
                <img
                  src={ticket.qr}
                  width={200}
                  height={200}
                  alt={`Kod QR biletu: ${ticket.title}`}
                  className="rounded-md bg-white"
                />
                <h3 className="text-lg">{ticket.title}</h3>
                <p>Wizyta: {dateFull(ticket.visitDate)}</p>
                <p className="text-sm font-medium">BILET DEMONSTRACYJNY</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="pozycje" className="space-y-3">
        <h2 id="pozycje">Pozycje</h2>
        <ul className="space-y-3">
          {order.lines.map((line, i) => (
            <li key={i} className="space-y-1 rounded-lg border bg-card p-4">
              <h3 className="text-lg">{line.title}</h3>
              <p className="text-sm text-muted-foreground">{line.details}</p>
              {line.conditions && <p className="text-sm text-muted-foreground">{line.conditions}</p>}
              <dl className="flex flex-wrap justify-between gap-x-6 gap-y-1 pt-1 tabular-nums">
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Cena jednostkowa</dt>
                  <dd>{zl(line.unitPrice)}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Suma</dt>
                  <dd className="font-medium">{zl(line.total)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-3 border-t pt-3 text-lg font-medium tabular-nums">
          <span>Razem</span>
          <span>{zl(order.total)}</span>
        </p>
        <p className="text-sm text-muted-foreground">Ceny i nazwy pochodzą z chwili zakupu.</p>
        <DemoNote>Ceny demonstracyjne. Płatność była symulacją.</DemoNote>
      </section>

      {cancellable && order.cancellableUntil && (
        <CancelOrder id={order.id} number={order.number} until={order.cancellableUntil} />
      )}

      <Link href="/konto" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Wróć do konta
      </Link>
    </div>
  );
}
