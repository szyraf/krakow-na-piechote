"use server";

import type { InsurancePlan, IsoDate, Order, OrderItemInput, QuotedLine } from "@contract";
import { api, attempt, json, type Result } from "@/lib/api";

/** Current titles and prices of the cart lines. Lines that can no longer be bought come back with `ok: false`. */
export async function quoteCart(items: { offerId: string; visitDate: IsoDate }[]): Promise<Result<QuotedLine[]>> {
  return attempt(() => api<QuotedLine[]>("/tickets/quote", json("POST", { items })));
}

/** Insurance plans with `total` computed for the given group and number of days. */
export async function insurancePlans(people: number, days: number): Promise<Result<InsurancePlan[]>> {
  return attempt(() => api<InsurancePlan[]>(`/insurance?people=${Number(people)}&days=${Number(days)}`));
}

/** Places the order. Prices are computed by the API. The same `clientOrderId` sent twice returns the same order. */
export async function checkout(clientOrderId: string, items: OrderItemInput[], code: string): Promise<Result<Order>> {
  return attempt(() => api<Order>("/orders", json("POST", { clientOrderId, items, payment: { method: "blik", code } })));
}
