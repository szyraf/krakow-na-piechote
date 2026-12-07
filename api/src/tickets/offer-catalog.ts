import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../attractions/attraction-catalog';
import { applyMarkup } from '../common';
import { DatabaseService } from '../database/database.service';
import type { StoredOffer } from '../database/tables';
import type { Money } from '../shared.contract';
import type { AdminOffer, TicketOffer } from './tickets.contract';

/** Ticket offers and their selling prices. Read-only: changes go through the admin handlers. */
@Injectable()
export class OfferCatalog {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionCatalog,
  ) {}

  all(): StoredOffer[] {
    return this.db.data.offers;
  }

  find(id: string): StoredOffer | undefined {
    return this.db.data.offers.find((o) => o.id === id);
  }

  activeFor(attractionSlug: string): StoredOffer[] {
    return this.db.data.offers.filter((o) => o.attractionSlug === attractionSlug && o.active);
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

  toAdmin(offer: StoredOffer): AdminOffer {
    return {
      ...this.toPublic(offer),
      sourcePrice: offer.sourcePrice,
      markupPercent: this.markupOf(offer),
      active: offer.active,
    };
  }

  private attractionName(offer: StoredOffer): string {
    return this.attractions.find(offer.attractionSlug)?.name ?? offer.attractionSlug;
  }
}
