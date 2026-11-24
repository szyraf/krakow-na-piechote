"use server";

import type { Review, ReviewTag } from "@contract";
import { api, attempt, json, type Result } from "@/lib/api";
import { continueAsGuest } from "@/lib/actions";

/**
 * Adds a review. Nobody has to sign in: a visitor without a session gets a guest one here,
 * and that session is what lets them change or remove the review later.
 * A second review of the same place by the same person replaces the first one.
 */
export async function addReview(input: {
  attractionSlug: string;
  rating: Review["rating"];
  tags: ReviewTag[];
  text: string;
}): Promise<Result<Review>> {
  const visitor = await continueAsGuest();
  if (!visitor.ok) return visitor;
  return attempt(() => api<Review>("/reviews", json("POST", input)));
}

export async function deleteReview(id: string): Promise<Result<void>> {
  return attempt(() => api<void>(`/reviews/${encodeURIComponent(id)}`, json("DELETE")));
}
