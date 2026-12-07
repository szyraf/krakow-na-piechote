import { Injectable, NotFoundException } from '@nestjs/common';
import { haversineKm } from '../../common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { AttractionDetail } from '../attractions.contract';

export class GetAttractionDetailQuery extends Request<AttractionDetail> {
  constructor(readonly slug: string) {
    super();
  }
}

@Injectable()
@Handles(GetAttractionDetailQuery)
export class GetAttractionDetailHandler implements RequestHandler<GetAttractionDetailQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute({ slug }: GetAttractionDetailQuery): AttractionDetail {
    const a = this.catalog.find(slug);
    if (!a || a.status === 'draft') throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    const active = this.catalog.active();
    const parent = a.parentSlug ? this.catalog.find(a.parentSlug) : undefined;
    const nearby = active
      .filter((x) => !x.parentSlug && x.slug !== a.slug && x.slug !== a.parentSlug)
      .map((x) => ({ ...x, distanceKm: Math.round(haversineKm(a, x) * 10) / 10 }))
      .sort((x, y) => x.distanceKm - y.distanceKm)
      .slice(0, 3);
    const related = a.relations.flatMap((r) => {
      const target = active.find((x) => x.slug === r.slug);
      return target ? [{ ...r, name: target.name }] : [];
    });
    return {
      ...a,
      parent: parent ? { slug: parent.slug, name: parent.name } : null,
      parts: active.filter((x) => x.parentSlug === a.slug),
      nearby,
      related,
      events: this.catalog.events(slug),
    };
  }
}
