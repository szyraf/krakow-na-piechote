import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { normalize, today } from '../../common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { DataSource } from '../../shared.contract';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction, ImportResult } from '../attractions.contract';
import { fetchWikipediaPage } from '../wikipedia';

const SHORT_MAX = 110;

/** Creates a draft attraction from a Polish Wikipedia article, or refreshes the location and links of an existing one. */
export class ImportFromWikipediaCommand extends Request<Promise<ImportResult>> {
  constructor(readonly title: string) {
    super();
  }
}

@Injectable()
@Handles(ImportFromWikipediaCommand)
export class ImportFromWikipediaHandler implements RequestHandler<ImportFromWikipediaCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: AttractionCatalog,
  ) {}

  async execute({ title }: ImportFromWikipediaCommand): Promise<ImportResult> {
    const page = await fetchWikipediaPage(title);
    if (page.missing) throw new NotFoundException('Nie znaleziono artykułu o tym tytule');
    const point = page.coordinates?.[0];
    if (!point) throw new BadRequestException('Artykuł nie ma współrzędnych, nie da się go umieścić na mapie');

    const slug = normalize(page.title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) throw new BadRequestException('Z tego tytułu nie da się utworzyć identyfikatora atrakcji');
    const wikidataId = page.pageprops?.wikibase_item;
    const wikipediaUrl = `https://pl.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
    const info: DataSource = { kind: 'wikipedia', url: wikipediaUrl, checkedAt: today() };
    const location = { lat: point.lat, lng: point.lon, wikipediaUrl, ...(wikidataId ? { wikidataId } : {}) };

    const everything = this.catalog.all();
    const existing =
      (wikidataId && everything.find((a) => a.wikidataId === wikidataId)) || everything.find((a) => a.slug === slug);
    if (existing) {
      // Description, status and category may have been edited by hand, so they stay.
      Object.assign(existing, location, { sources: { ...existing.sources, info } });
      this.db.save();
      return { result: 'updated', attraction: existing };
    }

    const description = page.extract?.trim() ?? '';
    // A sentence ends at a full stop after a word of four or more letters, so "św." or "ul." do not cut it short.
    const firstSentence = description.match(/^.*?\p{L}{4,}\.(?=\s|$)/su)?.[0] ?? description;
    const demo: DataSource = { kind: 'demo', checkedAt: today() };
    const fileUrl = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage ?? '')}`;
    const attraction: Attraction = {
      slug,
      name: page.title,
      category: 'zabytki',
      short: firstSentence.length > SHORT_MAX ? `${firstSentence.slice(0, SHORT_MAX - 1)}…` : firstSentence,
      description,
      ...location,
      address: '',
      durationMin: 45,
      indoor: false,
      kids: false,
      paid: false,
      tags: [],
      accessibility: {
        wheelchair: 'unknown',
        stroller: 'unknown',
        toilet: 'unknown',
        braille: 'unknown',
        audioGuide: 'unknown',
        inductionLoop: 'unknown',
      },
      hours: null,
      freeDays: [],
      relations: [],
      photo:
        page.thumbnail && page.pageimage
          ? {
              src: page.thumbnail.source,
              width: page.thumbnail.width,
              height: page.thumbnail.height,
              author: 'Wikimedia Commons',
              license: 'zobacz stronę pliku',
              licenseUrl: fileUrl,
              sourceUrl: fileUrl,
            }
          : null,
      status: 'draft',
      sources: { info, hours: demo, accessibility: demo },
    };
    this.db.data.attractions.push(attraction);
    this.db.save();
    return { result: 'created', attraction };
  }
}
