import type { Money } from '../shared.contract';

export type InsurancePlan = {
  id: 'basic' | 'extended' | 'family';
  name: string;
  perPerson: boolean; // false: flat price per day for the whole group
  dayPrice: Money;
  coverage: string[];
  exclusions: string[];
  total: Money | null; // computed when people and days are given
};
