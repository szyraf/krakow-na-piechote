import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { OfferCatalog } from '../offer-catalog';
import type { AdminOffer } from '../tickets.contract';

@Injectable()
export class UpdateOfferHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly offers: OfferCatalog,
  ) {}

  execute(id: string, patch: { sourcePrice?: number; active?: boolean }): AdminOffer {
    const offer = this.offers.find(id);
    if (!offer) throw new NotFoundException('Nie znaleziono takiej oferty.');
    if (patch.sourcePrice !== undefined) offer.sourcePrice = patch.sourcePrice;
    if (patch.active !== undefined) offer.active = patch.active;
    this.db.save();
    return this.offers.toAdmin(offer);
  }
}
