import type { EventItem } from '../../attractions/attractions.contract';

// weekday: null = every day, 1 = Monday.
export const events: EventItem[] = [
  {
    id: 'bazylika-mariacka-1',
    attractionSlug: 'bazylika-mariacka',
    title: 'Hejnał mariacki',
    description: 'Trębacz gra hejnał z wyższej wieży bazyliki na cztery strony świata.',
    weekday: null,
    start: '12:00',
    durationMin: 5,
    demo: false,
  },
  {
    id: 'wawel-1',
    attractionSlug: 'wawel',
    title: 'Wieczorny spacer po wzgórzu',
    description: 'Przykładowe wydarzenie: spacer z przewodnikiem po dziedzińcach po zamknięciu wystaw.',
    weekday: 5,
    start: '20:00',
    durationMin: 60,
    demo: true,
  },
  {
    id: 'muzeum-inzynierii-1',
    attractionSlug: 'muzeum-inzynierii',
    title: 'Warsztaty rodzinne',
    description: 'Przykładowe wydarzenie: proste doświadczenia fizyczne dla dzieci z opiekunami.',
    weekday: 6,
    start: '11:00',
    durationMin: 90,
    demo: true,
  },
  {
    id: 'mocak-1',
    attractionSlug: 'mocak',
    title: 'Oprowadzanie po wystawie',
    description: 'Przykładowe wydarzenie: kurator opowiada o aktualnej wystawie.',
    weekday: 4,
    start: '17:00',
    durationMin: 60,
    demo: true,
  },
];
