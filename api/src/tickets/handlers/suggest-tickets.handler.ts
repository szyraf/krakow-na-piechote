import { Injectable } from '@nestjs/common';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import type { StoredOffer } from '../../database/tables';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { IsoDate, Money } from '../../shared.contract';
import { blockedOn, FREE } from '../availability';
import { OfferCatalog } from '../offer-catalog';
import type { Group, SuggestedLine, TicketSuggestion, TicketVariant } from '../tickets.contract';

/** Children below this age enter free, from this age up to 17 they need a reduced ticket (demo rule). */
const REDUCED_FROM_AGE = 7;

const zl = (amount: Money) => `${(amount / 100).toFixed(2).replace('.', ',')} zł`;

/** Picks the cheapest set of tickets for a group, one visit at a time. */
export class SuggestTicketsQuery extends Request<TicketSuggestion> {
  constructor(
    readonly group: Group,
    readonly visits: { slug: string; date: IsoDate }[],
  ) {
    super();
  }
}

@Injectable()
@Handles(SuggestTicketsQuery)
export class SuggestTicketsHandler implements RequestHandler<SuggestTicketsQuery> {
  constructor(
    private readonly mediator: Mediator,
    private readonly offers: OfferCatalog,
  ) {}

  execute({ group, visits }: SuggestTicketsQuery): TicketSuggestion {
    const adults = group.adults;
    const children = group.childrenAges.filter((age) => age >= REDUCED_FROM_AGE).length;
    const lines: SuggestedLine[] = [];
    const notes: string[] = [];
    const price = (offer: StoredOffer) => this.offers.priceOf(offer);

    for (const { slug, date } of visits) {
      const attraction = this.mediator.send(new FindAttractionQuery(slug));
      if (!attraction) continue;
      const blocked = blockedOn(attraction, date);
      if (blocked === FREE) notes.push(`${attraction.name}: w tym dniu wstęp bezpłatny`);
      if (blocked) continue;

      const offers = this.offers.activeFor(slug);
      const byVariant = (variant: TicketVariant) => offers.find((o) => o.variant === variant);
      const full = byVariant('normalny');
      if (!full) continue;
      // Without a reduced offer children pay the full price.
      const reduced = byVariant('ulgowy') ?? full;
      const family = byVariant('rodzinny');
      const cost = (a: number, c: number) => a * price(full) + c * price(reduced);

      const qty = new Map<StoredOffer, number>();
      const add = (offer: StoredOffer, n: number) => qty.set(offer, (qty.get(offer) ?? 0) + n);
      const separately = cost(adults, children);
      const withFamily = family && adults >= 2 && children >= 2 ? price(family) + cost(adults - 2, children - 2) : Infinity;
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
            unitPrice: price(offer),
            visitDate: date,
          });
      }
    }
    return { lines, total: lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0), notes };
  }
}
