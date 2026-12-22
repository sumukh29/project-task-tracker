export interface User {
  id: number;
  email: string;
  name: string;
  role: 'manager' | 'member';
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the server and returns its JSON, or throws an ApiError with the server's message. */
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? 'The server did not respond properly. Try again.');
  }
  return data as T;
}

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Could not reach the server. Try again.';
}
