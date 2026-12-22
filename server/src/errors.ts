import type { ErrorRequestHandler } from 'express';
import pg from 'pg';
import { ZodError } from 'zod';

/** An error whose message is safe and useful to show to the person using the app. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof ZodError) {
    res.status(400).json({ error: error.issues[0]?.message ?? 'Invalid request' });
  } else if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request is not valid JSON' });
  } else if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'That is too much text to save at once' });
  } else if (error instanceof URIError) {
    res.status(400).json({ error: 'That address is not valid' });
  } else if (error instanceof pg.DatabaseError && error.code?.startsWith('22')) {
    // Postgres codes starting with 22 mean a value it cannot store, such as the year 0.
    res.status(400).json({ error: 'That contains a value that cannot be saved' });
  } else {
    // Anything unexpected is logged here, and its details are kept from the browser.
    console.error(error);
    res.status(500).json({ error: 'Something went wrong' });
  }
};
