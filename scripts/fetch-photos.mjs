// One-off script: downloads place photos from Wikimedia Commons and reads coordinates
// from Polish Wikipedia. Writes web/public/places/{slug}.jpg and generates
// api/src/database/seed/photos.ts and geo.ts.
// Run from the repository root: node scripts/fetch-photos.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const placesDir = join(root, 'web/public/places');
const seedDir = join(root, 'api/src/database/seed');
const headers = { 'User-Agent': 'KrakowNaPiechote/1.0 (projekt studencki)' };

// slug -> [Commons file name, Polish Wikipedia article title]
const places = {
  wawel: ['Wawel hill (view from W-winter), Old Town, Kraków, Poland.jpg', 'Wawel'],
  'katedra-wawelska': [
    'Church of St. Stanislaus and St. Wenceslaus, Wawel 1, Old Town, Krakow, Poland.jpg',
    'Bazylika archikatedralna św. Stanisława i św. Wacława w Krakowie',
  ],
  'komnaty-krolewskie': ['Wawel (4).jpg', 'Zamek Królewski na Wawelu'],
  'skarbiec-i-zbrojownia': ['Szczerbiec Wawel crop.jpg', 'Skarbiec Koronny na Wawelu'],
  'smocza-jama': ['616308 Kraków Smocza Jama 02.JPG', 'Smocza Jama'],
  'dziedziniec-arkadowy': ['Arcaded Courtyard at Wawel Castle, Krakow.jpg', 'Zamek Królewski na Wawelu'],
  sukiennice: ['20190218 075039 TL.jpg', 'Sukiennice w Krakowie'],
  barbakan: ['Barbakan-WidokZUlicyBasztowej-POL, Kraków.jpg', 'Barbakan w Krakowie'],
  'brama-florianska': [
    "St. Florian's Gate, view from S, Pijarska street, Old Town, Kraków, Poland.jpg",
    'Brama Floriańska w Krakowie',
  ],
  'collegium-maius': [
    'Jagiellonian University, Collegium Maius facade, 15 Jagiellońska street, Old Town, Kraków, Poland.jpg',
    'Collegium Maius w Krakowie',
  ],
  'bazylika-mariacka': [
    'Church of Our Lady Assumed into Heaven, 5 Mariacki square, Old Town, Kraków, Poland.jpg',
    'Bazylika Mariacka w Krakowie',
  ],
  'kosciol-piotra-i-pawla': [
    '20200512 Kościół Świętych Apostołów Piotra i Pawła w Krakowie 1731 9916 DxO.jpg',
    'Kościół Świętych Apostołów Piotra i Pawła w Krakowie',
  ],
  'bazylika-franciszkanow': [
    'St. Francis of Assisi Church, 2 Franciszkańska street, Old Town, Kraków, Poland.jpg',
    'Bazylika św. Franciszka z Asyżu w Krakowie',
  ],
  'synagoga-stara': ['Alte Synagoge (Krakau).jpg', 'Synagoga Stara w Krakowie'],
  'synagoga-remuh': ['Remuh Synagogue, 40 Szeroka street, Kazimierz, Krakow, Poland.jpg', 'Synagoga Remuh w Krakowie'],
  'fabryka-schindlera': ['Fabryka Schindlera w Krakowie 2019.jpg', 'Fabryka Schindlera'],
  'podziemia-rynku': ['Kramy Bogate w podziemiach Rynku w Krakowie.JPG', 'Podziemia Rynku'],
  'muzeum-narodowe': [
    'National Museum, Main Building, 1 May, 3 Avenue, Kraków, Poland.jpg',
    'Muzeum Narodowe w Krakowie',
  ],
  mocak: ['2727 MOCAK 2011.jpg', 'Muzeum Sztuki Współczesnej w Krakowie'],
  'muzeum-inzynierii': [
    'Kraków, Muzeum Inżynierii Miejskiej - fotopolska.eu (219996).jpg',
    'Muzeum Inżynierii i Techniki w Krakowie',
  ],
  'kopiec-kosciuszki': [
    'KopiecKościuszkiOrazKaplicaBłBronisławy-WidokZPołudnia-POL, Kraków.jpg',
    'Kopiec Kościuszki w Krakowie',
  ],
  'kopiec-krakusa': ['Kopiec Kraka-widok z południa-POL, Kraków.jpg', 'Kopiec Krakusa'],
  planty: ['Planty Park, autumn, Old Town, Krakow, Poland.jpg', 'Planty w Krakowie'],
  'bulwary-wislane': ['BulwaryWiślane-WidokZMostuDębnickiego-POL, Kraków.jpg', 'Bulwary wiślane w Krakowie'],
  'park-jordana': ['Park Jordana 31 sierpnia 2023.jpg', 'Park Jordana'],
  'rynek-glowny': ['Sukiennice and Main Market Square Krakow Poland.JPG', 'Rynek Główny w Krakowie'],
  'kazimierz-plac-nowy': ['Nowy (New) square, Kazimierz, Krakow, Poland.jpg', 'Plac Nowy w Krakowie'],
  'plac-bohaterow-getta': ['PlacBohaterówGetta-Podgórze-POL, Kraków.jpg', 'Plac Bohaterów Getta w Krakowie'],
  'kladka-bernatka': ['Bernatek footbridge (view from E), Krakow, Poland.jpg', 'Kładka Ojca Bernatka'],
  'nowa-huta': ['Plac Centralny - Nowa Huta.jpg', 'Plac Centralny im. Ronalda Reagana w Krakowie'],
  'wieza-ratuszowa': ['2017-05-31 Wieża Ratuszowa w Krakowie 3.jpg', 'Wieża ratuszowa w Krakowie'],
  'muzeum-czartoryskich': [
    'Czartoryski Palace, 17-19 świętego Jana street, Old Town, Kraków, Poland.jpg',
    'Muzeum Książąt Czartoryskich w Krakowie',
  ],
  'kosciol-sw-wojciecha': [
    'Church of St. Adalbert (Wojciech), 2 Main Market square, Old Town, Krakow, Poland.jpg',
    'Kościół św. Wojciecha w Krakowie (Rynek Główny)',
  ],
  'kosciol-sw-anny': [
    'Church of St. Anne, 13 św. Anny street, Old Town, Krakow, Poland.jpg',
    'Kościół św. Anny w Krakowie',
  ],
  'bazylika-dominikanow': [
    'Church of Holy Trinity, 12 Stolarska street, Old Town,Krakow, Poland.jpg',
    'Kościół Świętej Trójcy w Krakowie (ul. Stolarska)',
  ],
  'maly-rynek': ['Little Market square (S), Old Town, Kraków, Poland.jpg', 'Mały Rynek w Krakowie'],
  'teatr-slowackiego': [
    'TeatrIm.JuliuszaSłowackiego-WidokZPlacuŚw.Ducha-POL, Kraków.jpg',
    'Teatr im. Juliusza Słowackiego w Krakowie',
  ],
  'synagoga-tempel': [
    'Tempel (Progressive) Synagogue, 1860 design, Ignacy Hercok, 24 Miodowa street, Kazimierz, Kraków, Poland.jpg',
    'Synagoga Tempel w Krakowie',
  ],
  'synagoga-izaaka': ['Krakow Synagoga 20070930 1539.jpg', 'Synagoga Izaaka Jakubowicza w Krakowie'],
  'bazylika-bozego-ciala': [
    'Corpus Christi Church, 26 Bożego Ciała street, Kazimierz, Kraków, Poland.jpg',
    'Bazylika Bożego Ciała w Krakowie',
  ],
  skalka: [
    'Church of St Michael the Archangel and St Stanislaus Bishop and Martyr, Pauline Fathers Monastery, 15 Skałeczna street, Kazimierz, Krakow, Poland.jpg',
    'Bazylika św. Michała Archanioła i św. Stanisława Biskupa w Krakowie',
  ],
  'muzeum-galicja': ['Muzeum Żydowskie Galicja (cropped).jpg', 'Żydowskie Muzeum Galicja w Krakowie'],
  'muzeum-etnograficzne': [
    'City Hall of the former City of Kazimierz (Seweryn Udziela Ethnographic Museum), 1 Wolnica square, Kazimierz, Kraków, Poland.jpg',
    'Muzeum Etnograficzne im. Seweryna Udzieli w Krakowie',
  ],
  'apteka-pod-orlem': [
    'Pharmacy Pod Orlem (under the Eagle), 18 Bohaterow Getta (Ghetto Heroes) square, Podgórze, Krakow, Poland.jpg',
    'Apteka Pod Orłem w Krakowie',
  ],
  'kosciol-sw-jozefa': [
    'RynekPodgorski-WidokWStronęKościołaŚwJózefa(NaPołudnie)-POL, Kraków.jpg',
    'Kościół św. Józefa w Krakowie (Podgórze)',
  ],
  manggha: [
    'Manggha Museum of Japanese Art and Technology, Krakow, Poland.jpg',
    'Muzeum Sztuki i Techniki Japońskiej „Manggha”',
  ],
  cricoteka: ['20200826 Cricoteka w Krakowie 1819 1345.jpg', 'Ośrodek Dokumentacji Sztuki Tadeusza Kantora Cricoteka'],
  zakrzowek: ['ZalewZakrzówek-WidokOdZachodu-POL, Kraków.jpg', 'Zalew Zakrzówek'],
  'kl-plaszow': ['Pomnik Płaszów.jpg', 'Plaszow'],
  'opactwo-tyniec': [
    'Church of St.Peter and St.Paul and Benedictine Monastery (Abbey in Tyniec),view from W, 37 Benedyktyńska str, Tyniec, Krakow, Poland.jpg',
    'Opactwo Benedyktynów w Tyńcu',
  ],
  'ogrod-botaniczny': [
    'Ogrod Botaniczny w Krakowie 2017-09-28 5751.jpg',
    'Ogród Botaniczny Uniwersytetu Jagiellońskiego',
  ],
  blonia: ['Błonia Park (view from Kościuszko Mound, from W), Krakow, Poland.jpg', 'Błonia (Kraków)'],
  zoo: ['OgródZoologiczny-WejścieGłówne-Zwierzyniec-POL, Kraków.jpg', 'Ogród Zoologiczny w Krakowie'],
  'kopiec-pilsudskiego': [
    'KopiecPiłsudskiego-WidokOdZachodu-POL, Kraków.jpg',
    'Kopiec Józefa Piłsudskiego w Krakowie',
  ],
  'muzeum-ak': ['Muzeum AK.jpg', 'Muzeum Armii Krajowej im. gen. Emila Fieldorfa „Nila” w Krakowie'],
  'cmentarz-rakowicki': ['Rakowicki Cemetery, main alley,Krakow,Poland.jpg', 'Cmentarz Rakowicki'],
  'muzeum-lotnictwa': ['20180919-DJI 0726.jpg', 'Muzeum Lotnictwa Polskiego w Krakowie'],
  'ogrod-doswiadczen': ['Ogród Doświadczeń w Krakowie-kolyska Newtona.jpg', 'Ogród Doświadczeń w Krakowie'],
  'kopiec-wandy': ['KopiecWandy-WidokZPółnocy-POL, Kraków.jpg', 'Kopiec Wandy'],
  'arka-pana': [
    'KościółMatkiBożejKrólowejPolski(ArkaPana)-UlicaObrońcówKrzyża1-Bieńczyce-POL, Kraków.jpg',
    'Kościół Matki Bożej Królowej Polski w Krakowie (Arka Pana)',
  ],
  'opactwo-mogila': [
    'Church of Our Lady Assumed into Heaven and St Vaclav & cistercian abbey, 11 Klasztorna street, Mogiła, Nowa Huta, Krakow, Poland.jpg',
    'Opactwo Cystersów w Mogile',
  ],
};

// These keep their hand-set coordinates: they share the castle article or have none of their own.
const keepCoordinates = ['komnaty-krolewskie', 'skarbiec-i-zbrojownia', 'dziedziniec-arkadowy', 'smocza-jama'];
// These share the castle article, so its Wikidata id is not theirs.
const sharedArticle = ['komnaty-krolewskie', 'dziedziniec-arkadowy'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers, redirect: 'follow' });
    if (res.status !== 429 || attempt === 3) return res;
    console.log('429, waiting 60 s');
    await sleep(60_000);
  }
}

/** Runs a MediaWiki query for titles in batches of 15 and returns title -> page, keyed by the title we asked for. */
async function query(api, titles, params) {
  const byTitle = new Map();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 15) {
    const batch = unique.slice(i, i + 15);
    const search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params });
    search.set('titles', batch.join('|'));
    const res = await get(`${api}?${search}`);
    if (!res.ok) throw new Error(`${api}: HTTP ${res.status}`);
    const { query: q } = await res.json();
    const renamed = new Map();
    for (const step of [...(q.normalized ?? []), ...(q.redirects ?? [])]) renamed.set(step.from, step.to);
    const pages = new Map(q.pages.map((page) => [page.title, page]));
    for (const asked of batch) {
      let title = asked;
      while (renamed.has(title)) title = renamed.get(title);
      const page = pages.get(title);
      if (page && !page.missing) byTitle.set(asked, page);
    }
    await sleep(1000);
  }
  return byTitle;
}

const clean = (html) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function tsFile(imports, declaration, value) {
  return `// Generated by scripts/fetch-photos.mjs. Do not edit by hand: run the script again.\n${imports}\n${declaration} = ${JSON.stringify(value, null, 2)};\n`;
}

mkdirSync(placesDir, { recursive: true });
mkdirSync(seedDir, { recursive: true });
const slugs = Object.keys(places);

const files = await query(
  'https://commons.wikimedia.org/w/api.php',
  slugs.map((slug) => `File:${places[slug][0]}`),
  {
    prop: 'imageinfo',
    iiprop: 'extmetadata|size|url',
    iiurlwidth: '960',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
  },
);

const photos = {};
for (const slug of slugs) {
  const fileName = places[slug][0];
  const info = files.get(`File:${fileName}`)?.imageinfo?.[0];
  if (!info) {
    console.log(`${slug}: no metadata in Commons, skipped`);
    continue;
  }
  const target = join(placesDir, `${slug}.jpg`);
  if (!existsSync(target)) {
    const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName.replaceAll(' ', '_'))}?width=960`;
    const res = await get(url);
    if (!res.ok || !res.headers.get('content-type')?.startsWith('image/jpeg')) {
      console.log(`${slug}: download failed (HTTP ${res.status}), skipped`);
      await sleep(1000);
      continue;
    }
    writeFileSync(target, Buffer.from(await res.arrayBuffer()));
    console.log(`${slug}: downloaded`);
    await sleep(1000);
  }
  const meta = info.extmetadata ?? {};
  photos[slug] = {
    src: `/places/${slug}.jpg`,
    width: info.thumbwidth,
    height: info.thumbheight,
    author: clean(meta.Artist?.value ?? '') || 'Wikimedia Commons',
    license: meta.LicenseShortName?.value ?? '',
    licenseUrl: meta.LicenseUrl?.value ?? '',
    sourceUrl: info.descriptionurl,
  };
}

const articles = await query(
  'https://pl.wikipedia.org/w/api.php',
  slugs.map((slug) => places[slug][1]),
  { prop: 'coordinates|pageprops|info', inprop: 'url', ppprop: 'wikibase_item', redirects: '1' },
);

const geo = {};
for (const slug of slugs) {
  const page = articles.get(places[slug][1]);
  if (!page) {
    console.log(`${slug}: no Wikipedia article`);
    continue;
  }
  const entry = {};
  const point = page.coordinates?.[0];
  if (point && !keepCoordinates.includes(slug)) {
    entry.lat = Number(point.lat.toFixed(5));
    entry.lng = Number(point.lon.toFixed(5));
  } else if (!keepCoordinates.includes(slug)) {
    console.log(`${slug}: article has no coordinates`);
  }
  const wikidataId = page.pageprops?.wikibase_item;
  if (wikidataId && !sharedArticle.includes(slug)) entry.wikidataId = wikidataId;
  entry.wikipediaUrl = decodeURI(page.fullurl);
  geo[slug] = entry;
}

writeFileSync(
  join(seedDir, 'photos.ts'),
  tsFile("import type { Photo } from '../../contract';\n", 'export const photos: Record<string, Photo>', photos),
);
writeFileSync(
  join(seedDir, 'geo.ts'),
  tsFile(
    '',
    'export const geo: Record<string, { lat?: number; lng?: number; wikidataId?: string; wikipediaUrl: string }>',
    geo,
  ),
);
console.log(`photos: ${Object.keys(photos).length}/${slugs.length}, geo: ${Object.keys(geo).length}/${slugs.length}`);
