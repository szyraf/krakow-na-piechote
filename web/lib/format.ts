import type {
  Accessibility,
  Attraction,
  CategorySlug,
  DataSource,
  IsoDate,
  Money,
  OrderStatus,
  ReviewTag,
  Status4,
  Weekday,
} from "@contract";

// Display helpers and Polish labels. Safe to import from server and client components.

const pln = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });

/** 1200 -> "12,00 zł" */
export function zl(grosze: Money): string {
  return pln.format(grosze / 100);
}

/** 90 -> "1 godz. 30 min" */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 && `${h} godz.`, (m > 0 || h === 0) && `${m} min`].filter(Boolean).join(" ");
}

/** 0.9 -> "0,9 km" */
export function km(value: number): string {
  return `${value.toLocaleString("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

const asDate = (iso: IsoDate) => new Date(`${iso}T00:00:00Z`);

/** "2026-12-05" -> "sob., 5 grudnia" */
export function dateLong(iso: IsoDate): string {
  return new Intl.DateTimeFormat("pl-PL", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(asDate(iso));
}

/** "2026-12-05" -> "5 grudnia 2026" */
export function dateFull(iso: IsoDate): string {
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(asDate(iso));
}

/** Timestamp -> "5 gru 2026, 14:30" in Polish time, the same on the server and in the browser. */
export function dateTime(timestamp: string): string {
  return new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(
    new Date(timestamp),
  );
}

/** Today in Poland as 'YYYY-MM-DD', optionally shifted by a number of days. */
export function dayFromToday(offset = 0): IsoDate {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  const d = asDate(today);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** 1 = Monday ... 7 = Sunday */
export function weekdayOf(iso: IsoDate): Weekday {
  const day = asDate(iso).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/** "1 miejsce", "3 miejsca", "12 miejsc" */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const form = n === 1 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
  return `${n} ${form}`;
}

export const CATEGORY_LABEL: Record<CategorySlug, string> = {
  zabytki: "Zabytki",
  koscioly: "Kościoły i synagogi",
  muzea: "Muzea",
  "parki-i-widoki": "Parki i punkty widokowe",
  "place-i-dzielnice": "Place i dzielnice",
};

export const SOURCE_LABEL: Record<DataSource["kind"], string> = {
  demo: "dane demonstracyjne",
  wikipedia: "Wikipedia",
  wikivoyage: "Wikivoyage",
  official: "strona oficjalna",
};

export const STATUS4_LABEL: Record<Status4, string> = {
  yes: "tak",
  partial: "częściowo",
  no: "nie",
  unknown: "brak danych",
};

export const ACCESSIBILITY_LABEL: Record<keyof Accessibility, string> = {
  wheelchair: "Wózek inwalidzki",
  stroller: "Wózek dziecięcy",
  toilet: "Toaleta dostępna",
  braille: "Braille i elementy dotykowe",
  audioGuide: "Audioprzewodnik",
  inductionLoop: "Pętla indukcyjna",
};

export const WEEKDAY_LABEL: Record<Weekday, string> = {
  1: "poniedziałek",
  2: "wtorek",
  3: "środa",
  4: "czwartek",
  5: "piątek",
  6: "sobota",
  7: "niedziela",
};

/** Review tags in display order: praise first, then complaints. */
export const REVIEW_PROS: ReviewTag[] = ["warto", "dla-dzieci", "piekne-widoki", "dobra-organizacja", "latwy-dostep"];
export const REVIEW_CONS: ReviewTag[] = ["kolejki", "tloczno", "drogo", "krotko", "trudny-dojazd"];
export const REVIEW_TAG_LABEL: Record<ReviewTag, string> = {
  warto: "Warto",
  "dla-dzieci": "Dobre dla dzieci",
  "piekne-widoki": "Piękne widoki",
  "dobra-organizacja": "Dobra organizacja",
  "latwy-dostep": "Łatwy dostęp",
  kolejki: "Kolejki",
  tloczno: "Tłoczno",
  drogo: "Drogo",
  krotko: "Za krótko",
  "trudny-dojazd": "Trudny dojazd",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  paid: "opłacone",
  failed: "odrzucone",
  cancelled: "anulowane",
};

/** Short facts shown on a place card. `priceFrom` is the cheapest ticket, when known. */
export function placeFacts(a: Attraction, priceFrom?: Money): string[] {
  const price = !a.paid ? "bezpłatne" : priceFrom === undefined ? "wstęp płatny" : `od ${zl(priceFrom)}`;
  return [
    `ok. ${duration(a.durationMin)}`,
    ...(a.kids ? ["dla dzieci"] : []),
    ...(a.indoor ? ["pod dachem"] : []),
    ...(a.accessibility.wheelchair === "yes" ? ["dla wózków"] : []),
    price,
  ];
}

/** Opens walking directions to the point in Google Maps. */
export function walkingDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
}
