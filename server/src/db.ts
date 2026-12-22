import pg from 'pg';

export type Db = pg.Pool;

export function createDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString });
  // The hosted database sleeps when idle and drops open connections. Without this
  // listener that would crash the server; with it, the pool just opens a new one.
  pool.on('error', (error) => console.error('Idle database connection lost:', error.message));
  return pool;
}
