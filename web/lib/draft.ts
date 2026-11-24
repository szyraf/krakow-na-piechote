"use client";

import type { PlanRequest } from "@contract";
import { createStore } from "@/lib/storage";

// The plan being edited: the settings it was made from and the order of places on each day.
// Times are not stored: the page asks the API to compute them again when the draft is opened.
// `saved` points at the trip this draft was saved as, so saving again updates it instead of adding a copy.

export type PlanDraft = { request: PlanRequest; days: string[][]; saved?: { id: string; shareUrl: string } };

const store = createStore<PlanDraft | null>("plan-draft", null);

export const loadDraft = store.get;
export const saveDraft = (draft: PlanDraft) => store.set(draft);
export const clearDraft = () => store.set(null);
