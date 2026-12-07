import { Injectable } from '@nestjs/common';
import { FindAttractionQuery } from '../attractions/handlers/find-attraction.handler';
import { applyMarkup } from '../common';
import { DatabaseService } from '../database/database.service';
import type { StoredOffer } from '../database/tables';
import { Mediator } from '../mediator/mediator';
import type { Money } from '../shared.contract';
import type { AdminOffer, TicketOffer } from './tickets.contract';

/** Offer rows and their selling prices, shared by the handlers of this module. Other modules send queries. */
@Injectable()
export class OfferCatalog {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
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

  markupOf(offer: StoredOffer): number {
    // The global markup, used wherever an offer has none of its own.
    return offer.markupPercent ?? this.db.data.settings.markupPercent;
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
    return this.mediator.send(new FindAttractionQuery(offer.attractionSlug))?.name ?? offer.attractionSlug;
  }
}
