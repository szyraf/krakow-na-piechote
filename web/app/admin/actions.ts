"use server";

import type { AdminOffer, Attraction, AttractionStatus, CategorySlug, ImportResult, Money } from "@contract";
import { api, attempt, json, type Result } from "@/lib/api";

// The API checks the admin role on every one of these routes.

export async function setMarkup(percent: number): Promise<Result<{ markupPercent: number }>> {
  return attempt(() => api<{ markupPercent: number }>("/admin/settings", json("PATCH", { markupPercent: percent })));
}

export async function updateOffer(id: string, patch: { sourcePrice?: Money; active?: boolean }): Promise<Result<AdminOffer>> {
  return attempt(() => api<AdminOffer>(`/admin/offers/${encodeURIComponent(id)}`, json("PATCH", patch)));
}

export async function updateAttraction(
  slug: string,
  patch: { status?: AttractionStatus; category?: CategorySlug },
): Promise<Result<Attraction>> {
  return attempt(() => api<Attraction>(`/admin/attractions/${encodeURIComponent(slug)}`, json("PATCH", patch)));
}

export async function importFromWikipedia(title: string): Promise<Result<ImportResult>> {
  return attempt(() => api<ImportResult>("/admin/import/wikipedia", json("POST", { title })));
}

/** Restores the starting data. The API signs everybody out, the caller included. */
export async function resetData(): Promise<Result<void>> {
  return attempt(() => api<void>("/admin/reset", json("POST")));
}
