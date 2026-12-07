import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { testApp } from '../testing';
import { CreateGuestCommand } from '../auth/handlers/create-guest.handler';
import { DeleteReviewCommand } from './handlers/delete-review.handler';
import { EnsureSeedUsersCommand } from '../auth/handlers/ensure-seed-users.handler';
import { ListReviewsQuery } from './handlers/list-reviews.handler';
import { LoginCommand } from '../auth/handlers/login.handler';
import { RegisterCommand } from '../auth/handlers/register.handler';
import { SaveReviewCommand } from './handlers/save-review.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';

function setup() {
  const { send } = testApp();
  send(new EnsureSeedUsersCommand());
  const ala = send(new RegisterCommand({ email: 'ala@example.com', name: 'Ala', password: 'dlugiehaslo' })).user;
  const guest = send(new CreateGuestCommand('10.0.0.1')).user;
  const admin = send(new LoginCommand({ email: 'admin@krakow.pl', password: 'admin12345' })).user;
  return { send, ala, guest, admin };
}

test('a second review by the same user replaces the first', () => {
  const { ala, guest, send } = setup();
  send(new SaveReviewCommand(ala, { attractionSlug: 'barbakan', rating: 2, tags: ['drogo'], text: 'Pierwsza' }));
  const second = send(new SaveReviewCommand(ala, { attractionSlug: 'barbakan', rating: 5, tags: ['warto', 'warto'], text: '  Druga  ' }));
  send(new SaveReviewCommand(guest, { attractionSlug: 'barbakan', rating: 4, tags: [], text: '' }));
  const { reviews: list, summary } = send(new ListReviewsQuery('barbakan', ala));
  assert.equal(summary.count, 2);
  assert.deepEqual(list.map((r) => r.authorName), ['Gość', 'Ala']);
  assert.deepEqual(list.map((r) => r.mine), [false, true]);
  assert.deepEqual({ ...list[1] }, { ...second });
  assert.equal(second.text, 'Druga');
  assert.deepEqual(second.tags, ['warto']);
  assert.ok(send(new ListReviewsQuery('barbakan', null)).reviews.every((r) => !r.mine));
});

test('the summary counts the average and the most frequent tags of each group', () => {
  const { ala, send } = setup();
  const seeded = send(new ListReviewsQuery('smocza-jama', null));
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

  send(new SaveReviewCommand(ala, { attractionSlug: 'smocza-jama', rating: 5, tags: ['kolejki', 'tloczno', 'drogo', 'krotko'], text: '' }));
  const { summary, reviews: list } = send(new ListReviewsQuery('smocza-jama', null));
  assert.equal(summary.average, 4.3);
  assert.deepEqual(summary.cons.map((c) => c.tag), ['krotko', 'kolejki', 'tloczno']);
  assert.equal(list[0].authorName, 'Ala');

  assert.deepEqual(send(new ListReviewsQuery('planty', null)).summary, { count: 0, average: null, pros: [], cons: [] });
});

test('reviews can be added only to attractions that are on offer or temporarily closed', () => {
  const { ala, send } = setup();
  const input = { attractionSlug: 'mocak', rating: 4 as const, tags: [], text: 'Ciekawe' };
  assert.throws(() => send(new SaveReviewCommand(ala, { ...input, attractionSlug: 'nie-ma-takiej' })), NotFoundException);
  send(new UpdateAttractionCommand('mocak', { status: 'closed' }));
  assert.equal(send(new SaveReviewCommand(ala, input)).rating, 4);
  send(new UpdateAttractionCommand('mocak', { status: 'archived' }));
  assert.throws(() => send(new SaveReviewCommand(ala, input)), BadRequestException);
});

test('a review is removed by its author or an administrator, for anyone else it does not exist', () => {
  const { ala, guest, admin, send } = setup();
  const mine = send(new SaveReviewCommand(ala, { attractionSlug: 'planty', rating: 5, tags: [], text: '' }));
  assert.throws(() => send(new DeleteReviewCommand(guest, mine.id)), NotFoundException);
  send(new DeleteReviewCommand(ala, mine.id));
  assert.throws(() => send(new DeleteReviewCommand(ala, mine.id)), NotFoundException);

  const demo = send(new ListReviewsQuery('smocza-jama', null)).reviews[0];
  assert.throws(() => send(new DeleteReviewCommand(ala, demo.id)), NotFoundException);
  send(new DeleteReviewCommand(admin, demo.id));
  assert.equal(send(new ListReviewsQuery('smocza-jama', null)).summary.count, 2);
});
