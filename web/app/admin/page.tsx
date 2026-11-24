import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { AdminOffer, AdminOrder, AdminSummary, Attraction } from "@contract";
import { AttractionRow, ImportForm, MarkupForm, OfferRow, ResetButton } from "@/components/admin-forms";
import { DemoNote } from "@/components/demo-note";
import { api, currentUser } from "@/lib/api";
import { ORDER_STATUS_LABEL, zl } from "@/lib/format";

export const metadata: Metadata = { title: "Administrator" };

const SECTIONS = [
  ["wynik", "Wynik sprzedaży"],
  ["marza", "Marża"],
  ["ceny", "Ceny źródłowe"],
  ["atrakcje", "Atrakcje"],
  ["import", "Import z Wikipedii"],
  ["zamowienia", "Zamówienia"],
  ["dane", "Dane demo"],
] as const;

const TH = "py-2 pr-4 text-left font-medium text-muted-foreground";
const TH_NUM = "py-2 pr-4 text-right font-medium text-muted-foreground";
const TD_NUM = "py-2 pr-4 text-right tabular-nums";

export default async function AdminPage() {
  const user = await currentUser();
  if (user?.role !== "admin") notFound();

  const [summary, orders, attractions, offers] = await Promise.all([
    api<AdminSummary>("/admin/summary"),
    api<AdminOrder[]>("/admin/orders"),
    api<Attraction[]>("/admin/attractions"),
    api<AdminOffer[]>("/admin/offers"),
  ]);

  const figures: [string, string][] = [
    ["Przychód", zl(summary.revenue)],
    ["Koszt", zl(summary.cost)],
    ["Zysk", zl(summary.profit)],
    ["Zamówienia opłacone", String(summary.paidOrders)],
    ["Zamówienia anulowane", String(summary.cancelledOrders)],
    ["Zamówienia odrzucone", String(summary.failedOrders)],
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 p-4">
      <header className="space-y-3">
        <h1>Panel administratora</h1>
        <nav aria-label="Sekcje panelu">
          <ul className="flex flex-wrap gap-x-5">
            {SECTIONS.map(([id, title]) => (
              <li key={id}>
                <a href={`#${id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <section id="wynik" aria-labelledby="wynik-h" className="space-y-4">
        <h2 id="wynik-h">Wynik sprzedaży</h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {figures.map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-card p-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {summary.byAttraction.length === 0 ? (
          <p className="text-muted-foreground">Brak opłaconych zamówień.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr>
                  <th scope="col" className={TH}>Atrakcja</th>
                  <th scope="col" className={TH_NUM}>Sprzedane sztuki</th>
                  <th scope="col" className={TH_NUM}>Przychód</th>
                  <th scope="col" className={TH_NUM}>Zysk</th>
                </tr>
              </thead>
              <tbody>
                {summary.byAttraction.map((row) => (
                  <tr key={row.name} className="border-t">
                    <th scope="row" className="py-2 pr-4 text-left font-normal">{row.name}</th>
                    <td className={TD_NUM}>{row.tickets}</td>
                    <td className={TD_NUM}>{zl(row.revenue)}</td>
                    <td className={TD_NUM}>{zl(row.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DemoNote>Liczone z opłaconych zamówień. Płatności są symulowane, więc to nie są prawdziwe pieniądze.</DemoNote>
      </section>

      <section id="marza" aria-labelledby="marza-h" className="space-y-4">
        <h2 id="marza-h">Marża</h2>
        <MarkupForm percent={summary.markupPercent} />
        <p className="text-sm text-muted-foreground">
          Zmiana działa od razu na nowe zakupy. Stare zamówienia zachowują swoje ceny.
        </p>
      </section>

      <section id="ceny" aria-labelledby="ceny-h" className="space-y-4">
        <h2 id="ceny-h">Ceny źródłowe</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr>
                <th scope="col" className={TH}>Atrakcja</th>
                <th scope="col" className={TH}>Wariant</th>
                <th scope="col" className={TH}>Cena źródłowa (zł)</th>
                <th scope="col" className={TH_NUM}>Cena sprzedaży</th>
                <th scope="col" className={TH}>Sprzedaż</th>
                <th scope="col" className={TH}>Zapis</th>
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => (
                <OfferRow key={offer.id} offer={offer} />
              ))}
            </tbody>
          </table>
        </div>
        <DemoNote>Ceny źródłowe to dane demonstracyjne, nie cenniki atrakcji.</DemoNote>
      </section>

      <section id="atrakcje" aria-labelledby="atrakcje-h" className="space-y-4">
        <h2 id="atrakcje-h">Atrakcje</h2>
        <p className="text-sm text-muted-foreground">Zmiana kategorii albo statusu zapisuje się od razu.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr>
                <th scope="col" className={TH}>Nazwa</th>
                <th scope="col" className={TH}>Kategoria</th>
                <th scope="col" className={TH}>Status</th>
                <th scope="col" className={TH}>Źródło i data</th>
                <th scope="col" className={TH}>Zapis</th>
              </tr>
            </thead>
            <tbody>
              {attractions.map((attraction) => (
                <AttractionRow key={attraction.slug} attraction={attraction} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="import" aria-labelledby="import-h" className="space-y-4">
        <h2 id="import-h">Import z Wikipedii</h2>
        <ImportForm />
      </section>

      <section id="zamowienia" aria-labelledby="zamowienia-h" className="space-y-4">
        <h2 id="zamowienia-h">Zamówienia</h2>
        {orders.length === 0 ? (
          <p className="text-muted-foreground">Nikt jeszcze niczego nie zamówił.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr>
                  <th scope="col" className={TH}>Numer</th>
                  <th scope="col" className={TH}>Kto</th>
                  <th scope="col" className={TH}>Status</th>
                  <th scope="col" className={TH_NUM}>Przychód</th>
                  <th scope="col" className={TH_NUM}>Koszt</th>
                  <th scope="col" className={TH_NUM}>Zysk</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-t">
                    <th scope="row" className="py-2 pr-4 text-left font-normal tabular-nums">{order.number}</th>
                    <td className="py-2 pr-4">{order.userName}</td>
                    <td className="py-2 pr-4">{ORDER_STATUS_LABEL[order.status]}</td>
                    <td className={TD_NUM}>{zl(order.total)}</td>
                    <td className={TD_NUM}>{zl(order.cost)}</td>
                    <td className={TD_NUM}>{zl(order.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="dane" aria-labelledby="dane-h" className="space-y-4">
        <h2 id="dane-h">Dane demo</h2>
        <p className="text-sm text-muted-foreground">
          Przywrócenie danych startowych kasuje konta, zamówienia i plany. Przydaje się przed pokazem.
        </p>
        <ResetButton />
      </section>
    </div>
  );
}
