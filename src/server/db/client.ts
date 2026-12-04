// SQLite through Node's built-in `node:sqlite` (no native addon, so Metro's server bundle and
// `expo export` work unchanged), wrapped in Drizzle's sqlite-proxy driver for typed queries.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import { migrate } from 'drizzle-orm/sqlite-proxy/migrator';

import * as schema from './schema';

export type Db = SqliteRemoteDatabase<typeof schema>;

type Opened = { db: Db; sqlite: DatabaseSync; ready: Promise<void> };

// Kept on globalThis so dev-server reloads reuse one connection.
const globalForDb = globalThis as typeof globalThis & { __carebridgeDb?: Opened };

export function databasePath() {
  return process.env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'carebridge.db');
}

export function migrationsFolder() {
  return process.env.MIGRATIONS_DIR ?? path.join(process.cwd(), 'drizzle');
}

function open(file: string): Opened {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

  const db = drizzle(
    async (sql, params, method) => {
      const stmt = sqlite.prepare(sql);
      const args = params as SQLInputValue[];
      if (method === 'run') {
        stmt.run(...args);
        return { rows: [] };
      }
      stmt.setReturnArrays(true);
      if (method === 'get') {
        // sqlite-proxy expects the row's values, or undefined when there is no row.
        return { rows: stmt.get(...args) as unknown as unknown[] };
      }
      return { rows: stmt.all(...args) as unknown as unknown[] };
    },
    { schema },
  );

  const ready = migrate(
    db,
    async (queries) => {
      sqlite.exec('BEGIN');
      try {
        for (const query of queries) sqlite.exec(query);
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    { migrationsFolder: migrationsFolder() },
  );

  return { db, sqlite, ready };
}

/** The app database, migrated on first use. */
export async function getDb(): Promise<Db> {
  globalForDb.__carebridgeDb ??= open(databasePath());
  await globalForDb.__carebridgeDb.ready;
  return globalForDb.__carebridgeDb.db;
}

/** Tests: drop the current connection so the next getDb() opens `DATABASE_PATH` afresh. */
export function closeDb() {
  globalForDb.__carebridgeDb?.sqlite.close();
  globalForDb.__carebridgeDb = undefined;
}
