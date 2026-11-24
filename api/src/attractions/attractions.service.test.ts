import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { testDb } from '../database/testing';
import { AttractionsService } from './attractions.service';

const setup = () => new AttractionsService(testDb());

test('search ignores letter case and Polish diacritics', () => {
  const slugs = setup().list({ q: 'KOSCIOL' }).map((a) => a.slug);
  assert.ok(slugs.includes('kosciol-piotra-i-pawla'));
  // A search looks inside complexes: Smocza Jama is a part of Wawel and is still found.
  assert.deepEqual(setup().list({ q: 'smocza' }).map((a) => a.slug), ['smocza-jama']);
});

test('seed data is consistent: paid places sell tickets, free ones do not, every place has a photo and a unique slug', () => {
  const { attractions, offers, tours } = testDb().data;
  const slugs = attractions.map((a) => a.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const selling = new Set(offers.map((o) => o.attractionSlug));
  for (const a of attractions) {
    assert.ok(a.photo, `no photo: ${a.slug}`);
    // A complex sells nothing itself: tickets belong to its parts.
    const isComplex = attractions.some((part) => part.parentSlug === a.slug);
    if (!isComplex) assert.equal(selling.has(a.slug), a.paid, `paid flag and offers disagree: ${a.slug}`);
  }
  for (const tour of tours) for (const stop of tour.stops) assert.ok(slugs.includes(stop), `${tour.slug}: unknown stop ${stop}`);
});

test('the catalogue lists only active top-level attractions', () => {
  const service = setup();
  const before = service.list().length;
  service.update('barbakan', { status: 'archived' });
  const list = service.list();
  assert.equal(list.length, before - 1);
  assert.ok(list.every((a) => !a.parentSlug && a.status === 'active'));
  assert.equal(service.categories().reduce((sum, c) => sum + c.count, 0), before - 1);
});

test('Wawel is a complex with five parts visited separately', () => {
  const wawel = setup().detail('wawel');
  assert.equal(wawel.parts.length, 5);
  assert.ok(wawel.parts.some((p) => p.slug === 'smocza-jama'));
  assert.deepEqual(setup().detail('smocza-jama').parent, { slug: 'wawel', name: wawel.name });
});

test('nearby places exclude the attraction, its complex and its parts, nearest first', () => {
  const service = setup();
  for (const slug of ['wawel', 'smocza-jama']) {
    const { nearby } = service.detail(slug);
    assert.equal(nearby.length, 3);
    assert.ok(nearby.every((n) => n.slug !== 'wawel' && !n.parentSlug));
    assert.deepEqual(nearby.map((n) => n.distanceKm), [...nearby.map((n) => n.distanceKm)].sort((a, b) => a - b));
  }
});

test('the wheelchair filter never lets "unknown" through', () => {
  const list = setup().list({ wheelchair: 'true' });
  assert.ok(list.length > 0);
  assert.ok(list.every((a) => a.accessibility.wheelchair === 'yes'));
});

test('free filter and category filter', () => {
  const service = setup();
  assert.ok(service.list({ free: 'true' }).every((a) => !a.paid));
  assert.ok(service.list({ category: 'muzea' }).every((a) => a.category === 'muzea'));
});

test('unknown and draft attractions give 404', () => {
  const service = setup();
  assert.throws(() => service.detail('nie-ma-takiej'), NotFoundException);
  service.update('mocak', { status: 'draft' });
  assert.throws(() => service.detail('mocak'), NotFoundException);
});
