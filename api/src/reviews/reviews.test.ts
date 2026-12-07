import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { testApp } from '../testing';

function setup() {
  const { auth, attractions, reviews } = testApp();
  auth.ensureSeedUsers.execute();
  const ala = auth.register.execute({ email: 'ala@example.com', name: 'Ala', password: 'dlugiehaslo' }).user;
  const guest = auth.createGuest.execute('10.0.0.1').user;
  const admin = auth.login.execute({ email: 'admin@krakow.pl', password: 'admin12345' }).user;
  return { attractions, ala, guest, admin, reviews };
}

test('a second review by the same user replaces the first', () => {
  const { reviews, ala, guest } = setup();
  reviews.save.execute(ala, { attractionSlug: 'barbakan', rating: 2, tags: ['drogo'], text: 'Pierwsza' });
  const second = reviews.save.execute(ala, { attractionSlug: 'barbakan', rating: 5, tags: ['warto', 'warto'], text: '  Druga  ' });
  reviews.save.execute(guest, { attractionSlug: 'barbakan', rating: 4, tags: [], text: '' });
  const { reviews: list, summary } = reviews.list.execute('barbakan', ala);
  assert.equal(summary.count, 2);
  assert.deepEqual(list.map((r) => r.authorName), ['Gość', 'Ala']);
  assert.deepEqual(list.map((r) => r.mine), [false, true]);
  assert.deepEqual({ ...list[1] }, { ...second });
  assert.equal(second.text, 'Druga');
  assert.deepEqual(second.tags, ['warto']);
  assert.ok(reviews.list.execute('barbakan', null).reviews.every((r) => !r.mine));
});

test('the summary counts the average and the most frequent tags of each group', () => {
  const { reviews, ala } = setup();
  const seeded = reviews.list.execute('smocza-jama', null);
  assert.equal(seeded.summary.count, 3);
  assert.equal(seeded.summary.average, 4);
  assert.deepEqual(seeded.summary.pros, [
    { tag: 'dla-dzieci', count: 2 },
    { tag: 'warto', count: 1 },
  ]);
  assert.deepEqual(seeded.summary.cons, [
    { tag: 'krotko', count: 2 },
    { tag: 'kolejki', count: 1 },
  ]);
  assert.ok(seeded.reviews.every((r) => r.demo && r.authorName === 'Opinia przykładowa'));

  reviews.save.execute(ala, { attractionSlug: 'smocza-jama', rating: 5, tags: ['kolejki', 'tloczno', 'drogo', 'krotko'], text: '' });
  const { summary, reviews: list } = reviews.list.execute('smocza-jama', null);
  assert.equal(summary.average, 4.3);
  assert.deepEqual(summary.cons.map((c) => c.tag), ['krotko', 'kolejki', 'tloczno']);
  assert.equal(list[0].authorName, 'Ala');

  assert.deepEqual(reviews.list.execute('planty', null).summary, { count: 0, average: null, pros: [], cons: [] });
});

test('reviews can be added only to attractions that are on offer or temporarily closed', () => {
  const { reviews, attractions, ala } = setup();
  const input = { attractionSlug: 'mocak', rating: 4 as const, tags: [], text: 'Ciekawe' };
  assert.throws(() => reviews.save.execute(ala, { ...input, attractionSlug: 'nie-ma-takiej' }), NotFoundException);
  attractions.update.execute('mocak', { status: 'closed' });
  assert.equal(reviews.save.execute(ala, input).rating, 4);
  attractions.update.execute('mocak', { status: 'archived' });
  assert.throws(() => reviews.save.execute(ala, input), BadRequestException);
});

test('a review is removed by its author or an administrator, for anyone else it does not exist', () => {
  const { reviews, ala, guest, admin } = setup();
  const mine = reviews.save.execute(ala, { attractionSlug: 'planty', rating: 5, tags: [], text: '' });
  assert.throws(() => reviews.remove.execute(guest, mine.id), NotFoundException);
  reviews.remove.execute(ala, mine.id);
  assert.throws(() => reviews.remove.execute(ala, mine.id), NotFoundException);

  const demo = reviews.list.execute('smocza-jama', null).reviews[0];
  assert.throws(() => reviews.remove.execute(ala, demo.id), NotFoundException);
  reviews.remove.execute(admin, demo.id);
  assert.equal(reviews.list.execute('smocza-jama', null).summary.count, 2);
});
