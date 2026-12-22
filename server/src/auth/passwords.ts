import bcrypt from 'bcryptjs';

const COST = 10;

// Compared against when the email is unknown, so that both cases take equally long
// and response time does not reveal which emails have accounts.
const UNUSED_HASH = bcrypt.hashSync('no account has this password', COST);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export async function passwordMatches(password: string, hash: string | undefined): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? UNUSED_HASH);
  return matches && hash !== undefined;
}
