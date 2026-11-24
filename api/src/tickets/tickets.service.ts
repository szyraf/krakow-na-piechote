import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import { addDays, applyMarkup, hoursOn, isFreeOn, today } from '../common';
import type {
  AdminOffer,
  Attraction,
  Group,
  IsoDate,
  Money,
  QuotedLine,
  SuggestedLine,
  TicketOffer,
  TicketsForDate,
  TicketSuggestion,
  TicketVariant,
} from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredOffer } from '../database/tables';

const NOT_ON_OFFER = 'Atrakcja nie jest obecnie w ofercie.';
const CLOSED = 'W tym dniu nieczynne.';
const FREE = 'W tym dniu wstęp jest bezpłatny. Bilet nie jest potrzebny.';
const OFFER_GONE = 'Oferta nie jest już dostępna.';
const DATE_OUT_OF_RANGE = 'Datę wizyty wybierz od dziś do 365 dni naprzód.';

/** Children below this age enter free, from this age up to 17 they need a reduced ticket (demo rule). */
const REDUCED_FROM_AGE = 7;

const zl = (amount: Money) => `${(amount / 100).toFixed(2).replace('.', ',')} zł`;

@Injectable()
export class TicketsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionsService,
  ) {}

  findOffer(id: string): StoredOffer | undefined {
    return this.db.data.offers.find((o) => o.id === id);
  }

  /** The global markup, used wherever an offer has none of its own. */
  markup(): number {
    return this.db.data.settings.markupPercent;
  }

  markupOf(offer: StoredOffer): number {
    return offer.markupPercent ?? this.markup();
  }

  /** The selling price: the only price a customer ever sees. */
  priceOf(offer: StoredOffer): Money {
    return applyMarkup(offer.sourcePrice, this.markupOf(offer));
  }

  /** Line title used in the cart and on orders, e.g. "Smocza Jama: bilet normalny". */
  titleOf(offer: StoredOffer): string {
    return `${this.attractionName(offer)}: ${offer.label.toLowerCase()}`;
  }

  toPublic(offer: StoredOffer): TicketOffer {
    const { id, attractionSlug, variant, label, conditions, source } = offer;
    return {
      id,
      attractionSlug,
      attractionName: this.attractionName(offer),
      variant,
      label,
      conditions,
      price: this.priceOf(offer),
      source,
    };
  }

  forDate(attractionSlug: string, date?: IsoDate): TicketsForDate {
    const attraction = this.attractions.find(attractionSlug);
    if (!attraction || attraction.status === 'draft') throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    const blocked = this.blockedOn(attraction, date);
    return {
      offers: blocked ? [] : this.activeOffers(attractionSlug).map((o) => this.toPublic(o)),
      freeEntry: blocked === FREE,
      closed: blocked === CLOSED,
      note: blocked,
    };
  }

  /** Lowest selling price per active attraction, for "od 12,00 zł" on cards. */
  prices(): Record<string, Money> {
    const lowest: Record<string, Money> = {};
    for (const attraction of this.attractions.allActive()) {
      const prices = this.activeOffers(attraction.slug).map((o) => this.priceOf(o));
      if (prices.length) lowest[attraction.slug] = Math.min(...prices);
    }
    return lowest;
  }

  /** Picks the cheapest set of tickets for a group, one visit at a time. */
  suggest(group: Group, visits: { slug: string; date: IsoDate }[]): TicketSuggestion {
    const adults = group.adults;
    const children = group.childrenAges.filter((age) => age >= REDUCED_FROM_AGE).length;
    const lines: SuggestedLine[] = [];
    const notes: string[] = [];

    for (const { slug, date } of visits) {
      const attraction = this.attractions.find(slug);
      if (!attraction) continue;
      const blocked = this.blockedOn(attraction, date);
      if (blocked === FREE) notes.push(`${attraction.name}: w tym dniu wstęp bezpłatny`);
      if (blocked) continue;

      const offers = this.activeOffers(slug);
      const byVariant = (variant: TicketVariant) => offers.find((o) => o.variant === variant);
      const full = byVariant('normalny');
      if (!full) continue;
      // Without a reduced offer children pay the full price.
      const reduced = byVariant('ulgowy') ?? full;
      const family = byVariant('rodzinny');
      const cost = (a: number, c: number) => a * this.priceOf(full) + c * this.priceOf(reduced);

      const qty = new Map<StoredOffer, number>();
      const add = (offer: StoredOffer, n: number) => qty.set(offer, (qty.get(offer) ?? 0) + n);
      const separately = cost(adults, children);
      const withFamily =
        family && adults >= 2 && children >= 2 ? this.priceOf(family) + cost(adults - 2, children - 2) : Infinity;
      if (family && withFamily < separately) {
        add(family, 1);
        add(full, adults - 2);
        add(reduced, children - 2);
        notes.push(`${attraction.name}: bilet rodzinny jest tańszy o ${zl(separately - withFamily)}`);
      } else {
        add(full, adults);
        add(reduced, children);
      }

      for (const [offer, n] of qty) {
        if (n > 0)
          lines.push({
            offerId: offer.id,
            qty: n,
            label: offer.label,
            attractionName: attraction.name,
            unitPrice: this.priceOf(offer),
            visitDate: date,
          });
      }
    }
    return { lines, total: lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0), notes };
  }

  /** Current prices and availability for lines already sitting in a cart. */
  quote(items: { offerId: string; visitDate: IsoDate }[]): QuotedLine[] {
    return items.map(({ offerId, visitDate }) => {
      const offer = this.findOffer(offerId);
      if (!offer?.active) return { offerId, visitDate, title: 'Oferta niedostępna', price: 0, ok: false, note: OFFER_GONE };
      const attraction = this.attractions.find(offer.attractionSlug);
      // Same window as POST /orders, so a stale cart line is caught here and not at payment.
      const outOfRange = visitDate < today() || visitDate > addDays(today(), 365);
      const note = outOfRange ? DATE_OUT_OF_RANGE : attraction ? this.blockedOn(attraction, visitDate) : NOT_ON_OFFER;
      return { offerId, visitDate, title: this.titleOf(offer), price: this.priceOf(offer), ok: note === null, note };
    });
  }

  adminOffers(): AdminOffer[] {
    return this.db.data.offers.map((o) => this.toAdmin(o));
  }

  updateOffer(id: string, patch: { sourcePrice?: number; active?: boolean }): AdminOffer {
    const offer = this.findOffer(id);
    if (!offer) throw new NotFoundException('Nie znaleziono takiej oferty.');
    if (patch.sourcePrice !== undefined) offer.sourcePrice = patch.sourcePrice;
    if (patch.active !== undefined) offer.active = patch.active;
    this.db.save();
    return this.toAdmin(offer);
  }

  setMarkup(percent: number): { markupPercent: number } {
    this.db.data.settings.markupPercent = percent;
    this.db.save();
    return { markupPercent: percent };
  }

  /** Why no ticket can be sold for this attraction (on this day), or null when tickets are on sale. */
  private blockedOn(attraction: Attraction, date?: IsoDate): string | null {
    if (attraction.status !== 'active') return NOT_ON_OFFER;
    if (!date) return null;
    if (hoursOn(attraction.hours, date) === 'closed') return CLOSED;
    return isFreeOn(attraction.freeDays, date) ? FREE : null;
  }

  private activeOffers(attractionSlug: string): StoredOffer[] {
    return this.db.data.offers.filter((o) => o.attractionSlug === attractionSlug && o.active);
  }

  private attractionName(offer: StoredOffer): string {
    return this.attractions.find(offer.attractionSlug)?.name ?? offer.attractionSlug;
  }

  private toAdmin(offer: StoredOffer): AdminOffer {
    return {
      ...this.toPublic(offer),
      sourcePrice: offer.sourcePrice,
      markupPercent: this.markupOf(offer),
      active: offer.active,
    };
  }
}
