import type { Money } from '../../shared.contract';
import type { TicketVariant } from '../../tickets/tickets.contract';
import type { StoredOffer } from '../tables';
import { checkedAt } from './attractions';

const LABEL: Record<TicketVariant, string> = {
  normalny: 'Bilet normalny',
  ulgowy: 'Bilet ulgowy',
  rodzinny: 'Bilet rodzinny (2+2)',
};
const CONDITIONS: Record<TicketVariant, string> = {
  normalny: 'Dla dorosłych.',
  ulgowy: 'Dla dzieci 7-17 lat. Dzieci do 6 lat wchodzą bezpłatnie.',
  rodzinny: '2 dorosłych i 2 dzieci 7-17 lat.',
};

/** Source prices in grosze. All prices are demo data. */
function ticketsFor(attractionSlug: string, normalny: Money, ulgowy: Money, rodzinny?: Money): StoredOffer[] {
  const prices: [TicketVariant, Money | undefined][] = [
    ['normalny', normalny],
    ['ulgowy', ulgowy],
    ['rodzinny', rodzinny],
  ];
  return prices.flatMap(([variant, sourcePrice]) =>
    sourcePrice === undefined
      ? []
      : [
          {
            id: `${attractionSlug}-${variant}`,
            attractionSlug,
            variant,
            label: LABEL[variant],
            conditions: CONDITIONS[variant],
            sourcePrice,
            active: true,
            source: { kind: 'demo' as const, checkedAt },
          },
        ],
  );
}

export const offers: StoredOffer[] = [
  ...ticketsFor('katedra-wawelska', 2000, 1200),
  ...ticketsFor('komnaty-krolewskie', 4000, 3000),
  ...ticketsFor('skarbiec-i-zbrojownia', 3500, 2500),
  ...ticketsFor('smocza-jama', 1000, 800, 3000),
  ...ticketsFor('sukiennice', 3200, 2500),
  ...ticketsFor('barbakan', 1800, 1400),
  ...ticketsFor('collegium-maius', 2000, 1200),
  ...ticketsFor('bazylika-mariacka', 1500, 1000),
  ...ticketsFor('synagoga-stara', 2000, 1500),
  ...ticketsFor('synagoga-remuh', 1500, 1000),
  ...ticketsFor('fabryka-schindlera', 3600, 3000),
  ...ticketsFor('podziemia-rynku', 3500, 2800, 10000),
  ...ticketsFor('muzeum-narodowe', 4000, 3000),
  ...ticketsFor('mocak', 3000, 2000),
  ...ticketsFor('muzeum-inzynierii', 2500, 1800, 7000),
  ...ticketsFor('kopiec-kosciuszki', 2800, 2200, 8000),
  ...ticketsFor('wieza-ratuszowa', 1800, 1400),
  ...ticketsFor('muzeum-czartoryskich', 5000, 3500),
  ...ticketsFor('synagoga-tempel', 1500, 1000),
  ...ticketsFor('synagoga-izaaka', 1500, 1000),
  ...ticketsFor('muzeum-galicja', 2500, 1800),
  ...ticketsFor('muzeum-etnograficzne', 2200, 1500),
  ...ticketsFor('apteka-pod-orlem', 2000, 1500),
  ...ticketsFor('manggha', 3000, 2000),
  ...ticketsFor('cricoteka', 2000, 1500),
  ...ticketsFor('ogrod-botaniczny', 2000, 1200, 5000),
  ...ticketsFor('zoo', 3500, 2500, 10000),
  ...ticketsFor('muzeum-ak', 2000, 1500),
  ...ticketsFor('muzeum-lotnictwa', 3000, 2000, 8000),
  ...ticketsFor('ogrod-doswiadczen', 2000, 1500, 6000),
];
