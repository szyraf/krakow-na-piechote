import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { AttractionsService } from '../attractions/attractions.service';
import { AuthService } from '../auth/auth.service';
import { normalize, today } from '../common';
import type { AdminOrder, AdminSummary, Attraction, DataSource, ImportResult, Money } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredOrder } from '../database/tables';
import { OrdersService } from '../orders/orders.service';
import { TicketsService } from '../tickets/tickets.service';

const INSURANCE_ROW = 'Ubezpieczenia';
const SHORT_MAX = 110;

// Only the fields the import reads. Wikipedia answers with `missing: true` for a title that has no article.
const wikipediaSchema = z.object({
  query: z.object({
    pages: z
      .array(
        z.object({
          title: z.string(),
          missing: z.boolean().optional(),
          extract: z.string().optional(),
          pageimage: z.string().optional(),
          thumbnail: z.object({ source: z.string(), width: z.number(), height: z.number() }).optional(),
          coordinates: z.array(z.object({ lat: z.number(), lon: z.number() })).optional(),
          pageprops: z.object({ wikibase_item: z.string().optional() }).optional(),
        }),
      )
      .min(1),
  }),
});
type WikipediaPage = z.infer<typeof wikipediaSchema>['query']['pages'][number];

const costOf = (order: StoredOrder): Money => order.lines.reduce((sum, l) => sum + l.unitCost * l.qty, 0);

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
    private readonly attractions: AttractionsService,
    private readonly tickets: TicketsService,
    private readonly orderService: OrdersService,
  ) {}

  /** Sales result. Only paid orders count: a failed or cancelled order brought no money. */
  summary(): AdminSummary {
    const all = this.orderService.all();
    const paid = all.filter((o) => o.status === 'paid');
    const rows = new Map<string, AdminSummary['byAttraction'][number]>();
    for (const line of paid.flatMap((o) => o.lines)) {
      const name = line.attractionSlug
        ? (this.attractions.find(line.attractionSlug)?.name ?? line.attractionSlug)
        : INSURANCE_ROW;
      const row = rows.get(name) ?? { name, tickets: 0, revenue: 0, profit: 0 };
      row.tickets += line.qty;
      row.revenue += line.total;
      row.profit += line.total - line.unitCost * line.qty;
      rows.set(name, row);
    }
    const revenue = paid.reduce((sum, o) => sum + o.total, 0);
    const cost = paid.reduce((sum, o) => sum + costOf(o), 0);
    return {
      paidOrders: paid.length,
      cancelledOrders: all.filter((o) => o.status === 'cancelled').length,
      failedOrders: all.filter((o) => o.status === 'failed').length,
      revenue,
      cost,
      profit: revenue - cost,
      markupPercent: this.tickets.markup(),
      byAttraction: [...rows.values()].sort((a, b) => b.revenue - a.revenue),
    };
  }

  /** Newest first. Cost and profit are zero for orders that were not paid or were cancelled. */
  orders(): AdminOrder[] {
    return this.orderService
      .all()
      .map((o) => {
        const cost = o.status === 'paid' ? costOf(o) : 0;
        return {
          ...this.orderService.toPublic(o),
          userName: this.auth.userName(o.userId),
          cost,
          profit: o.status === 'paid' ? o.total - cost : 0,
        };
      })
      .reverse();
  }

  /** Back to seed data. Sessions are part of the data, so everyone is logged out. */
  reset(): void {
    this.db.reset();
    this.auth.ensureSeedUsers();
  }

  /** Creates a draft attraction from a Polish Wikipedia article, or refreshes the location and links of an existing one. */
  async importWikipedia(title: string): Promise<ImportResult> {
    const page = await this.fetchPage(title);
    if (page.missing) throw new NotFoundException('Nie znaleziono artykułu o tym tytule');
    const point = page.coordinates?.[0];
    if (!point) throw new BadRequestException('Artykuł nie ma współrzędnych, nie da się go umieścić na mapie');

    const slug = normalize(page.title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) throw new BadRequestException('Z tego tytułu nie da się utworzyć identyfikatora atrakcji');
    const wikidataId = page.pageprops?.wikibase_item;
    const wikipediaUrl = `https://pl.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
    const info: DataSource = { kind: 'wikipedia', url: wikipediaUrl, checkedAt: today() };
    const location = { lat: point.lat, lng: point.lon, wikipediaUrl, ...(wikidataId ? { wikidataId } : {}) };

    const everything = this.attractions.everything();
    const existing =
      (wikidataId && everything.find((a) => a.wikidataId === wikidataId)) || everything.find((a) => a.slug === slug);
    if (existing) {
      // Description, status and category may have been edited by hand, so they stay.
      const attraction = this.attractions.update(existing.slug, { ...location, sources: { ...existing.sources, info } });
      return { result: 'updated', attraction };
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
    return { result: 'created', attraction: this.attractions.add(attraction) };
  }

  private async fetchPage(title: string): Promise<WikipediaPage> {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      prop: 'extracts|pageimages|coordinates|pageprops',
      exintro: '1',
      explaintext: '1',
      exsentences: '3',
      piprop: 'thumbnail|name',
      pithumbsize: '960',
      ppprop: 'wikibase_item',
      titles: title,
    });
    try {
      const response = await fetch(`https://pl.wikipedia.org/w/api.php?${params}`, {
        headers: { 'User-Agent': 'KrakowNaPiechote/1.0 (projekt studencki)' },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const parsed = wikipediaSchema.safeParse(await response.json());
      if (!parsed.success) throw new Error('Unexpected response shape');
      return parsed.data.query.pages[0];
    } catch {
      throw new BadGatewayException('Wikipedia nie odpowiada. Spróbuj ponownie');
    }
  }
}
