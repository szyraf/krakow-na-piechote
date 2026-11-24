import { DatabaseService } from './database.service';

/** Fresh in-memory database with seed data, for unit tests. Nothing is written to disk. */
export function testDb(): DatabaseService {
  process.env.DATA_FILE = ':memory:';
  return new DatabaseService();
}
