import type { Metadata } from "next";
import Link from "next/link";
import type { Attraction } from "@contract";
import { api } from "@/lib/api";
import { SOURCE_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Źródła" };

const LINK = "underline underline-offset-4";
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" };

/** The one place where sources and photo authors are listed. Small print on purpose: it is a credits page. */
export default async function SourcesPage() {
  const places = await api<Attraction[]>("/attractions/all");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 text-sm text-muted-foreground">
      <h1 className="text-foreground">Źródła</h1>

      <ul className="list-disc space-y-1 pl-5">
        <li>
          Opisy miejsc napisaliśmy sami na podstawie{" "}
          <a href="https://pl.wikipedia.org" className={LINK} {...NEW_TAB}>
            Wikipedii
          </a>{" "}
          i przewodnika{" "}
          <a href="https://en.wikivoyage.org/wiki/Krak%C3%B3w" className={LINK} {...NEW_TAB}>
            Wikivoyage
          </a>{" "}
          (licencja CC BY-SA 4.0). Położenie miejsc pochodzi z Wikipedii.
        </li>
        <li>
          Mapa: ©{" "}
          <a href="https://www.openstreetmap.org/copyright" className={LINK} {...NEW_TAB}>
            OpenStreetMap
          </a>
          .
        </li>
        <li>Zdjęcia: Wikimedia Commons, autorzy i licencje w tabeli niżej.</li>
        <li>Ceny biletów, godziny otwarcia i informacje o dostępności są demonstracyjne.</li>
      </ul>

      {/* `relative` keeps the visually hidden link texts inside the scrolling box: otherwise they widen the whole page. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-xs">
          <thead>
            <tr className="border-b">
              <th scope="col" className="py-2 pr-3 font-medium">
                Miejsce
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Opis na podstawie
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Autor zdjęcia
              </th>
              <th scope="col" className="py-2 font-medium">
                Licencja zdjęcia
              </th>
            </tr>
          </thead>
          <tbody>
            {places.map(({ slug, name, photo, sources }) => (
              <tr key={slug} className="border-b">
                <th scope="row" className="py-2 pr-3 font-normal">
                  <Link href={`/miejsca/${slug}`} className={LINK}>
                    {name}
                  </Link>
                </th>
                <td className="py-2 pr-3">
                  {sources.info.url ? (
                    <a href={sources.info.url} className={LINK} {...NEW_TAB}>
                      {SOURCE_LABEL[sources.info.kind]}
                      <span className="sr-only">: {name}</span>
                    </a>
                  ) : (
                    SOURCE_LABEL[sources.info.kind]
                  )}
                </td>
                <td className="py-2 pr-3">
                  {photo && (
                    <a href={photo.sourceUrl} className={LINK} {...NEW_TAB}>
                      {photo.author}
                    </a>
                  )}
                </td>
                <td className="py-2">
                  {photo &&
                    (photo.licenseUrl ? (
                      <a href={photo.licenseUrl} className={LINK} {...NEW_TAB}>
                        {photo.license}
                      </a>
                    ) : (
                      photo.license
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
