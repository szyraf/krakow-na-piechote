"use server";

import type { Order } from "@contract";
import { api, attempt, json, type Result } from "@/lib/api";

/** Cancels a paid order. The API refuses (409) later than the day before the first visit. */
export async function cancelOrder(id: string): Promise<Result<Order>> {
  return attempt(() => api<Order>(`/orders/${encodeURIComponent(id)}/cancel`, json("POST")));
}
