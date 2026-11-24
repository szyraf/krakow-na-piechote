"use client";

import { createStore } from "@/lib/storage";

// The "Chcę zobaczyć" list: slugs of places the visitor marked. The planner puts them into the plan first.

const MAX = 20;
const store = createStore<string[]>("must-see", []);

export const useMustSee = store.useValue;

export function toggleMustSee(slug: string): void {
  const list = store.get();
  store.set(list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug].slice(-MAX));
}

export function setMustSee(slugs: string[]): void {
  store.set([...new Set(slugs)].slice(0, MAX));
}
