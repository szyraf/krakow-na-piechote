import type { ReviewTag } from '../../reviews/reviews.contract';
import type { StoredReview } from '../tables';
import { checkedAt } from './attractions';

const rows: [attractionSlug: string, rating: StoredReview['rating'], tags: ReviewTag[], text: string][] = [
  ['smocza-jama', 5, ['dla-dzieci', 'warto'], 'Krótko, ale dzieci były zachwycone smokiem przy wyjściu.'],
  ['smocza-jama', 4, ['dla-dzieci', 'krotko'], 'Samo przejście trwa kilkanaście minut.'],
  ['smocza-jama', 3, ['kolejki', 'krotko'], 'W sezonie trzeba odstać swoje przed wejściem.'],
  ['podziemia-rynku', 5, ['warto', 'dobra-organizacja'], 'Dużo multimediów, dobrze opisane eksponaty.'],
  ['podziemia-rynku', 4, ['dla-dzieci', 'warto'], 'Starsze dzieci się nie nudziły.'],
  ['podziemia-rynku', 4, ['tloczno'], 'W weekend sporo ludzi, lepiej przyjść rano.'],
  ['fabryka-schindlera', 5, ['warto', 'dobra-organizacja'], 'Poruszająca wystawa, warto zarezerwować dwie godziny.'],
  ['fabryka-schindlera', 4, ['tloczno', 'warto'], 'Bardzo dużo zwiedzających, ale warto.'],
  ['fabryka-schindlera', 4, ['kolejki'], 'Bez wcześniejszego biletu długo się czeka.'],
  ['kopiec-kosciuszki', 5, ['piekne-widoki', 'warto'], 'Panorama całego miasta, przy dobrej pogodzie widać góry.'],
  ['kopiec-kosciuszki', 4, ['piekne-widoki', 'trudny-dojazd'], 'Widok świetny, dojście pod górę męczy.'],
  ['kopiec-kosciuszki', 3, ['drogo', 'piekne-widoki'], 'Ładnie, ale bilet mógłby być tańszy.'],
  ['muzeum-inzynierii', 5, ['dla-dzieci', 'warto'], 'Dzieci mogły wszystkiego dotknąć i sprawdzić.'],
  ['muzeum-inzynierii', 5, ['dla-dzieci', 'dobra-organizacja'], 'Stare tramwaje robią wrażenie.'],
  ['muzeum-inzynierii', 4, ['krotko'], 'Na całość wystarcza półtorej godziny.'],
  ['bazylika-mariacka', 5, ['warto', 'dobra-organizacja'], 'Ołtarz Wita Stwosza trzeba zobaczyć na żywo.'],
  ['bazylika-mariacka', 4, ['tloczno', 'warto'], 'Tłoczno, ale wnętrze jest wyjątkowe.'],
  ['bazylika-mariacka', 4, ['kolejki'], 'Kolejka do kasy przed południem.'],
];

/** Sample reviews, always shown with the DEMO label. */
export const reviews: StoredReview[] = rows.map(([attractionSlug, rating, tags, text], i) => ({
  id: `demo-${i + 1}`,
  userId: 'demo',
  attractionSlug,
  rating,
  tags,
  text,
  createdAt: `${checkedAt}T12:00:00.000Z`,
  demo: true,
}));
