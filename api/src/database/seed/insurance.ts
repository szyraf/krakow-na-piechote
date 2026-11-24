import type { StoredInsurancePlan } from '../tables';

// Source prices per day in grosze. Demo data.
export const insurancePlans: StoredInsurancePlan[] = [
  {
    id: 'basic',
    name: 'Podstawowe',
    perPerson: true,
    sourcePrice: 500,
    coverage: ['Koszty leczenia', 'Następstwa nieszczęśliwych wypadków'],
    exclusions: ['Sporty wysokiego ryzyka', 'Choroby przewlekłe', 'Zdarzenia pod wpływem alkoholu'],
  },
  {
    id: 'extended',
    name: 'Rozszerzone',
    perPerson: true,
    sourcePrice: 1000,
    coverage: [
      'Koszty leczenia',
      'Następstwa nieszczęśliwych wypadków',
      'Bagaż',
      'Odpowiedzialność cywilna',
      'Rezygnacja z podróży',
    ],
    exclusions: ['Sporty wysokiego ryzyka', 'Zdarzenia pod wpływem alkoholu'],
  },
  {
    id: 'family',
    name: 'Rodzinne',
    perPerson: false,
    sourcePrice: 2500,
    coverage: ['Koszty leczenia', 'Następstwa nieszczęśliwych wypadków', 'Bagaż', 'Odpowiedzialność cywilna'],
    exclusions: ['Sporty wysokiego ryzyka', 'Zdarzenia pod wpływem alkoholu'],
  },
];
