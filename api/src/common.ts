import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import type { Hours } from './attractions/attractions.contract';
import type { IsoDate, Money, Weekday } from './shared.contract';

z.config(z.locales.pl());

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Reusable field schemas with Polish messages. */
export const zDate = z.string().regex(DATE_RE, 'Data musi mieć format RRRR-MM-DD.').refine(isRealDate, 'Taka data nie istnieje.');
export const zTime = z.string().regex(TIME_RE, 'Godzina musi mieć format GG:MM.');
export const zSlug = z.string().min(1).max(80).regex(/^[a-z0-9-]+$/, 'Nieprawidłowy identyfikator.');

/**
 * Validates request data. Messages written in a schema are returned as they are;
 * zod's built-in messages are replaced with one that names the field.
 */
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const builtIn = /^(Nieprawidłow|Zbyt|Nierozpoznan)/.test(issue.message);
  const field = issue.path.join('.');
  throw new BadRequestException(builtIn ? `Nieprawidłowe dane${field ? ` w polu "${field}"` : ''}.` : issue.message);
}

export function today(): IsoDate {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date());
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(date: IsoDate): Weekday {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/** "24 listopada 2026": for texts stored with an order, which are shown to people as they are. */
export function longDate(date: IsoDate): string {
  return new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function hoursOn(hours: Hours, date: IsoDate): [string, string] | 'closed' | 'always' {
  if (hours === null) return 'always';
  return hours[weekdayOf(date)] ?? 'closed';
}

export function isFreeOn(freeDays: Weekday[], date: IsoDate): boolean {
  return freeDays.includes(weekdayOf(date));
}

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const WALK_SPEED_KMH = 4.5;
/** With small children or at a relaxed pace. */
export const SLOW_WALK_SPEED_KMH = 3.5;

/** Walking distance between two points. */
// ponytail: straight line times 1.3 for street detours, not a real walking path.
export function walkKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  return haversineKm(a, b) * 1.3;
}

/** Walking time rounded up to 5 minutes, never less than 5. */
export function walkMinutes(km: number, speedKmh = WALK_SPEED_KMH): number {
  return Math.max(5, Math.ceil(((km / speedKmh) * 60) / 5) * 5);
}

/** Lowercase without diacritics. NFD does not decompose "ł", so it is mapped by hand. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ł/g, 'l');
}

export function applyMarkup(sourcePrice: Money, percent: number): Money {
  return Math.round((sourcePrice * (100 + percent)) / 100);
}
