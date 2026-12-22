import { z } from 'zod';

const id = z.coerce.number().int().positive().max(2_147_483_647);

/** Reads a numeric id from the address, such as the 12 in /projects/12. */
export function idFrom(value: unknown): number {
  return id.parse(value, { error: () => 'That address contains an invalid id' });
}

export function requiredText(label: string, max: number) {
  return z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} can be at most ${max} characters`);
}

export function optionalText(label: string, max: number) {
  return z.string(`${label} must be text`).trim().max(max, `${label} can be at most ${max} characters`);
}
