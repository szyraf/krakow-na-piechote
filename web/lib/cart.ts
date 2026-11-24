"use client";

import type { InsurancePlan, IsoDate, Money } from "@contract";
import { createStore } from "@/lib/storage";

// The cart lives in the browser, so it works before signing in.
// Prices here are for display only: the server computes every price again when the order is placed.

export type CartTicket = { offerId: string; title: string; price: Money; qty: number; visitDate: IsoDate };
export type CartInsurance = { planId: InsurancePlan["id"]; people: number; days: number; startDate: IsoDate };
export type Cart = { tickets: CartTicket[]; insurance: CartInsurance | null };

const MAX_QTY = 20;
const EMPTY: Cart = { tickets: [], insurance: null };
const store = createStore<Cart>("cart", EMPTY);

const same = (t: CartTicket, offerId: string, visitDate: IsoDate) => t.offerId === offerId && t.visitDate === visitDate;

export const useCart = store.useValue;

/** Number of tickets, for the badge in the navigation. */
export function cartCount(cart: Cart): number {
  return cart.tickets.reduce((n, t) => n + t.qty, 0) + (cart.insurance ? 1 : 0);
}

/** Adds lines. The same offer on the same day raises the quantity instead of adding a second line. */
export function addTickets(lines: CartTicket[]): void {
  const cart = store.get();
  const tickets = [...cart.tickets];
  for (const line of lines) {
    const i = tickets.findIndex((t) => same(t, line.offerId, line.visitDate));
    if (i >= 0) tickets[i] = { ...tickets[i], qty: Math.min(tickets[i].qty + line.qty, MAX_QTY) };
    else tickets.push({ ...line, qty: Math.min(line.qty, MAX_QTY) });
  }
  store.set({ ...cart, tickets });
}

export function setQty(offerId: string, visitDate: IsoDate, qty: number): void {
  const cart = store.get();
  const clamped = Math.max(1, Math.min(qty, MAX_QTY));
  store.set({ ...cart, tickets: cart.tickets.map((t) => (same(t, offerId, visitDate) ? { ...t, qty: clamped } : t)) });
}

export function setVisitDate(offerId: string, from: IsoDate, to: IsoDate): void {
  const cart = store.get();
  const moved = cart.tickets.find((t) => same(t, offerId, from));
  if (!moved || from === to) return;
  const rest = cart.tickets.filter((t) => !same(t, offerId, from));
  store.set({ ...cart, tickets: rest });
  addTickets([{ ...moved, visitDate: to }]);
}

/** Removes a line and returns it, so the caller can offer "Cofnij". */
export function removeTicket(offerId: string, visitDate: IsoDate): CartTicket | undefined {
  const cart = store.get();
  const removed = cart.tickets.find((t) => same(t, offerId, visitDate));
  store.set({ ...cart, tickets: cart.tickets.filter((t) => !same(t, offerId, visitDate)) });
  return removed;
}

export function setInsurance(insurance: CartInsurance | null): void {
  store.set({ ...store.get(), insurance });
}

export function replaceCart(cart: Cart): void {
  store.set(cart);
}

export function clearCart(): void {
  store.set(EMPTY);
}
