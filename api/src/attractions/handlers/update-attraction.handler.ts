import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

export class UpdateAttractionCommand extends Request<Attraction> {
  constructor(
    readonly slug: string,
    readonly patch: Partial<Attraction>,
  ) {
    super();
  }
}

@Injectable()
@Handles(UpdateAttractionCommand)
export class UpdateAttractionHandler implements RequestHandler<UpdateAttractionCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: AttractionCatalog,
  ) {}

  execute({ slug, patch }: UpdateAttractionCommand): Attraction {
    const a = this.catalog.find(slug);
    if (!a) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    Object.assign(a, patch);
    this.db.save();
    return a;
  }
}
