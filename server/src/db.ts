import pg from 'pg';

export type Db = pg.Pool;
/** Either the pool or one connection inside a transaction. */
export type Queryable = pg.Pool | pg.PoolClient;

// A due date is a day, not a moment. By default pg turns it into a JavaScript Date,
// which can shift it by a day between time zones, so keep it as 'YYYY-MM-DD'.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export function createDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString });
  // The hosted database sleeps when idle and drops open connections. Without this
  // listener that would crash the server; with it, the pool just opens a new one.
  pool.on('error', (error) => console.error('Idle database connection lost:', error.message));
  return pool;
}

/** Runs the work in one transaction: either everything in it is saved, or nothing is. */
export async function inTransaction<T>(db: Db, work: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** True when the database refused a change because of the named constraint. */
export function violates(error: unknown, constraint: string): boolean {
  return error instanceof pg.DatabaseError && error.constraint === constraint;
}
