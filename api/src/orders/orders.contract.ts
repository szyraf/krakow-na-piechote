import type { InsurancePlan } from '../insurance/insurance.contract';
import type { IsoDate, Money } from '../shared.contract';

export type OrderItemInput =
  | { type: 'ticket'; offerId: string; qty: number; visitDate: IsoDate }
  | { type: 'insurance'; planId: InsurancePlan['id']; people: number; days: number; startDate: IsoDate };
export type OrderLine = {
  type: 'ticket' | 'insurance';
  title: string;
  details: string;
  attractionSlug: string | null;
  visitDate: IsoDate | null;
  qty: number;
  unitPrice: Money;
  total: Money;
  conditions: string;
};
export type Ticket = { code: string; lineIndex: number; title: string; visitDate: IsoDate };
export type OrderStatus = 'paid' | 'failed' | 'cancelled';
export type Order = {
  id: string;
  number: string; // 'KRK-7F3K2'
  createdAt: string;
  status: OrderStatus;
  total: Money;
  lines: OrderLine[];
  tickets: Ticket[];
  cancellableUntil: IsoDate | null;
};
export type TicketCheck = { valid: boolean; title: string; visitDate: IsoDate; status: OrderStatus };

export type AdminSummary = {
  paidOrders: number;
  cancelledOrders: number;
  failedOrders: number;
  revenue: Money;
  cost: Money;
  profit: Money;
  markupPercent: number;
  byAttraction: { name: string; tickets: number; revenue: Money; profit: Money }[];
};
export type AdminOrder = Order & { userName: string; cost: Money; profit: Money };
