import { readdir, readFile } from 'node:fs/promises';
import { inTransaction, type Db } from './db.js';

const MIGRATIONS_DIR = new URL('../migrations/', import.meta.url);
const MIGRATION_LOCK = 4021; // Any fixed number; it stops two servers migrating at once.

/** Runs each SQL file in migrations/ once, in name order, and remembers which have run. */
export async function migrate(db: Db): Promise<void> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith('.sql')).sort();
  // One transaction for everything: if a file fails, nothing is half-applied.
  await inTransaction(db, async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);
    await tx.query(
      'CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, run_at timestamptz NOT NULL DEFAULT now())',
    );
    const { rows } = await tx.query<{ name: string }>('SELECT name FROM migrations');
    const done = new Set(rows.map((row) => row.name));

    for (const name of files.filter((file) => !done.has(file))) {
      await tx.query(await readFile(new URL(name, MIGRATIONS_DIR), 'utf8'));
      await tx.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
      console.log(`Ran migration ${name}`);
    }
  });
}
