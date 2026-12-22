// A real Postgres that runs in the page or in the tests, for trying the server without a server.
import type { PGlite } from '@electric-sql/pglite';
import type { Sql } from './core';
export const wrap = (db: PGlite): { q: Sql; tx: <T>(f: (q: Sql) => Promise<T>) => Promise<T> } => ({ q: async (s, a) => (await db.query(s, a as any[])).rows as any, tx: (f) => db.transaction((t) => f(async (s, a) => (await t.query(s, a as any[])).rows as any)) as any });
