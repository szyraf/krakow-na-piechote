import type { Metadata } from "next";
import Link from "next/link";
import { dateFull } from "@/lib/format";

export const metadata: Metadata = { title: "Zanim wyruszysz" };

/** The day the facts below were read from Wikivoyage. Change it when you update them. */
const CHECKED_AT = "2026-11-23";

// Short practical advice, retold from the English Wikivoyage article "Kraków" (CC BY-SA 4.0).
// Prices and timetables go out of date: every amount below carries the date given by the source.
const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "Pieszo",
    points: [
      "Centrum jest zwarte. Stare Miasto, Wawel i Kazimierz obejdziesz pieszo, czasem z jednym przejazdem tramwajem.",
      "Stare Miasto to w dużej części strefa piesza z brukiem. Weź wygodne, pełne buty.",
      "Zimą chodniki bywają mokre od śniegu i błota. Przydadzą się buty nieprzemakalne.",
    ],
  },
  {
    title: "Tramwaj i autobus",
    points: [
      "Bilet kup przed wejściem: w automacie na przystanku, w kiosku albo w aplikacji, na przykład Jakdojade.",
      "Skasuj go od razu po wejściu i tylko raz. Bilet czasowy działa także po przesiadce, do końca swojego czasu.",
      "Ceny w 2026 roku: 15 minut 4 zł, 30 minut albo jeden przejazd 6 zł, 60 minut 8 zł, doba 20 zł.",
      "Kontrole są częste. Kara za jazdę bez biletu to 240 zł.",
      "Linie nocne zaczynają się od cyfry 6. Poza miasto i na lotnisko potrzebny jest bilet strefowy.",
    ],
  },
  {
    title: "Z lotniska",
    points: [
      "Lotnisko w Balicach leży 12 km na zachód od centrum.",
      "Pociąg do stacji Kraków Główny jedzie 20 minut i kursuje co pół godziny, mniej więcej od 4:00 do 0:30. Bilet kosztował 20 zł w styczniu 2025 roku.",
      "Autobusy miejskie 208 i 902 wymagają biletu na strefy I i II. Kup go w automacie na przystanku.",
      "Przejazd zamówiony w aplikacji kosztuje zwykle 25-35 zł, oficjalna taksówka lotniskowa około 90 zł.",
    ],
  },
  {
    title: "Samochodem",
    points: [
      "Do ścisłego centrum lepiej nie wjeżdżać: miejsc parkingowych jest mało i są drogie.",
      "W centrum są strefy z zakazem wjazdu dla osób spoza nich. Oznaczają je niebieskie prostokątne znaki.",
    ],
  },
  {
    title: "Bezpieczeństwo",
    points: [
      "Kraków jest bezpiecznym miastem. Uważaj na kieszonkowców w tłumie, na dworcach i w zatłoczonych tramwajach.",
      "Przed kursem taksówką zapytaj o cenę. Legalna taksówka ma napis TAXI na dachu i cennik na szybie.",
      "Nie idź do klubu z osobami, które same zaczepiają na ulicy i zapraszają na drinka. Rachunek bywa wielokrotnie zawyżony.",
      "Nie podawaj przez telefon danych karty, także komuś, kto dzwoni w nocy jako recepcja hotelu.",
    ],
  },
  {
    title: "Poza miasto",
    points: [
      "Wieliczka, 17 km: kopalnia soli z listy UNESCO.",
      "Auschwitz-Birkenau, 65 km: były niemiecki obóz. Zaplanuj na wizytę cały dzień.",
      "Niepołomice, 25 km: renesansowy zamek.",
      "Bochnia, 40 km: kopalnia soli starsza od wielickiej.",
      "Wadowice, 45 km: miejsce urodzenia Jana Pawła II.",
      "Zakopane, 105 km: Tatry.",
    ],
  },
  {
    title: "Festiwale",
    points: [
      "Kwiecień: Off Camera, festiwal kina niezależnego.",
      "Maj: Miesiąc Fotografii, około czterdziestu wystaw w całym mieście.",
      "Czerwiec: Wianki, koncerty i pokaz sztucznych ogni nad Wisłą pod Wawelem.",
      "Czerwiec i lipiec: Festiwal Kultury Żydowskiej na Kazimierzu, tydzień koncertów, warsztatów i spacerów.",
      "Październik: Unsound, festiwal muzyki eksperymentalnej.",
      "Listopad: Etiuda i Anima, festiwal animacji i filmów krótkometrażowych.",
    ],
  },
];

export default function PracticalPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 p-4 py-6">
      <header className="space-y-2">
        <h1>Zanim wyruszysz</h1>
        <p className="text-muted-foreground">Krótko: jak się poruszać po Krakowie, jak dojechać z lotniska i na co uważać.</p>
      </header>

      {SECTIONS.map(({ title, points }) => (
        <section key={title} className="space-y-3">
          <h2>{title}</h2>
          <ul className="list-disc space-y-2 pl-5 marker:text-primary">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      ))}

      <p className="text-xs text-muted-foreground">
        Stan na {dateFull(CHECKED_AT)}. Ceny i rozkłady się zmieniają, sprawdź je przed wyjazdem.{" "}
        <Link href="/zrodla" className="underline underline-offset-4">
          Źródła
        </Link>
      </p>
    </div>
  );
}
