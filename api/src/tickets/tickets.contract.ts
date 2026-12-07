import type { DataSource, IsoDate, Money } from '../shared.contract';

export type TicketVariant = 'normalny' | 'ulgowy' | 'rodzinny';
export type TicketOffer = {
  id: string; // `${attractionSlug}-${variant}`
  attractionSlug: string;
  attractionName: string;
  variant: TicketVariant;
  label: string;
  conditions: string;
  price: Money;
  source: DataSource;
};
export type AdminOffer = TicketOffer & { sourcePrice: Money; markupPercent: number; active: boolean };
export type MarkupSetting = { markupPercent: number };
export type TicketsForDate = { offers: TicketOffer[]; freeEntry: boolean; closed: boolean; note: string | null };
export type QuotedLine = {
  offerId: string;
  visitDate: IsoDate;
  title: string;
  price: Money;
  ok: boolean;
  note: string | null;
};
export type Group = { adults: number; childrenAges: number[] };
export type SuggestedLine = {
  offerId: string;
  qty: number;
  label: string;
  attractionName: string;
  unitPrice: Money;
  visitDate: IsoDate;
};
export type TicketSuggestion = { lines: SuggestedLine[]; total: Money; notes: string[] };
