import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { OfferCatalog } from '../offer-catalog';
import type { AdminOffer } from '../tickets.contract';

export class UpdateOfferCommand extends Request<AdminOffer> {
  constructor(
    readonly id: string,
    readonly patch: { sourcePrice?: number; active?: boolean },
  ) {
    super();
  }
}

@Injectable()
@Handles(UpdateOfferCommand)
export class UpdateOfferHandler implements RequestHandler<UpdateOfferCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly offers: OfferCatalog,
  ) {}

  execute({ id, patch }: UpdateOfferCommand): AdminOffer {
    const offer = this.offers.find(id);
    if (!offer) throw new NotFoundException('Nie znaleziono takiej oferty.');
    if (patch.sourcePrice !== undefined) offer.sourcePrice = patch.sourcePrice;
    if (patch.active !== undefined) offer.active = patch.active;
    this.db.save();
    return this.offers.toAdmin(offer);
  }
}
