"use client";

import { useSyncExternalStore } from "react";

/**
 * A value kept in localStorage that React components can subscribe to.
 * Used by the cart, the "Chcę zobaczyć" list and the plan draft, so a page refresh loses nothing.
 */
export function createStore<T>(name: string, empty: T) {
  // Named after the app: the browser keeps one storage per address, shared with every other site on that address.
  // A foreign value under a plain "cart" would be read here as ours and crash the page.
  const key = `knp:${name}`;
  const event = `store:${key}`;
  let cache: { raw: string | null; value: T } = { raw: null, value: empty };

  function read(): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null; // storage blocked (private mode): behave as empty
    }
  }

  function get(): T {
    const raw = read();
    if (raw !== cache.raw) {
      let value = empty;
      try {
        if (raw) value = JSON.parse(raw) as T;
      } catch {
        value = empty;
      }
      cache = { raw, value };
    }
    return cache.value;
  }

  function set(value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(onChange: () => void) {
    window.addEventListener(event, onChange);
    window.addEventListener("storage", onChange); // changes made in another tab
    return () => {
      window.removeEventListener(event, onChange);
      window.removeEventListener("storage", onChange);
    };
  }

  /** Hook. On the server and during hydration it returns `empty`, then the stored value. */
  function useValue(): T {
    return useSyncExternalStore(subscribe, get, () => empty);
  }

  return { get, set, useValue };
}
