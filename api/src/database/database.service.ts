import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Tables } from './tables';
import { attractions } from './seed/attractions';
import { events } from './seed/events';
import { insurancePlans } from './seed/insurance';
import { offers } from './seed/offers';
import { reviews } from './seed/reviews';
import { tours } from './seed/tours';

const MEMORY = ':memory:';

function seed(): Tables {
  const markup = Number(process.env.MARKUP_PERCENT ?? 20);
  return structuredClone({
    users: [],
    sessions: [],
    attractions,
    events,
    offers,
    tours,
    insurancePlans,
    orders: [],
    trips: [],
    reviews,
    settings: { markupPercent: Number.isInteger(markup) && markup >= 0 && markup <= 200 ? markup : 20 },
  });
}

/**
 * Stands in for a database: tables are arrays in memory, written to one JSON file after every change.
 * Services read `db.data.<table>` on each call (never keep a reference: `reset()` replaces the object)
 * and call `db.save()` after modifying anything.
 */
// ponytail: one JSON file rewritten whole, safe for a single process only.
@Injectable()
export class DatabaseService {
  private readonly file = process.env.DATA_FILE ?? 'data/db.json';
  data: Tables;

  constructor() {
    if (this.file !== MEMORY && existsSync(this.file)) {
      this.data = JSON.parse(readFileSync(this.file, 'utf8')) as Tables;
    } else {
      this.data = seed();
      this.save();
    }
  }

  save(): void {
    if (this.file === MEMORY) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data));
    renameSync(tmp, this.file); // atomic: a crash mid-write never leaves a half-written file
  }

  reset(): void {
    this.data = seed();
    this.save();
  }
}
