import { BadGatewayException } from '@nestjs/common';
import { z } from 'zod';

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

/** The introduction, main image, coordinates and Wikidata id of one Polish Wikipedia article. */
export async function fetchWikipediaPage(title: string): Promise<WikipediaPage> {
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
