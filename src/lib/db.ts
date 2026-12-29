import { mkdirSync } from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";
import { seed } from "./seed";

export type Q = <T = Record<string, any>>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };

// globalThis: Next собирает маршруты и instrumentation в разные модули, а соединение нужно одно
const g = globalThis as unknown as { __auraDb?: Promise<Db> };

async function connect(): Promise<Db> {
  let db: Db;
  let execSchema: () => Promise<unknown>;

  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    db = {
      q: async (sql, params) => (await pool.query(sql, params as any[])).rows as any,
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query("BEGIN");
          const r = await fn(async (sql, params) => (await c.query(sql, params as any[])).rows as any);
          await c.query("COMMIT");
          return r;
        } catch (e) {
          await c.query("ROLLBACK");
          throw e;
        } finally {
          c.release();
        }
      },
    };
    execSchema = () => pool.query(SCHEMA);
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || "./data", "db");
    mkdirSync(dir, { recursive: true });
    const lite = await PGlite.create(dir);
    db = {
      q: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
      tx: (fn) => lite.transaction((t) => fn(async (sql, params) => (await t.query(sql, params as any[])).rows as any)) as any,
    };
    execSchema = () => lite.exec(SCHEMA);
  }

  await execSchema();
  await db.tx(seed);
  return db;
}

function getDb() {
  if (!g.__auraDb) {
    g.__auraDb = connect();
    g.__auraDb.catch(() => (g.__auraDb = undefined));
  }
  return g.__auraDb;
}

export const q: Q = async (sql, params) => (await getDb()).q(sql, params);
export const tx: Db["tx"] = async (fn) => (await getDb()).tx(fn);
