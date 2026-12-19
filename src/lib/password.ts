import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

const COST = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);

// Compared against when the phone number is unknown, so both cases take as long.
let dummyHash: Promise<string> | undefined;

export async function verifyPassword(password: string, hash: string | undefined) {
  dummyHash ??= hashPassword("no-such-user");
  const matches = await bcrypt.compare(password, hash ?? (await dummyHash));
  return Boolean(hash) && matches;
}

/** Stored in the session so that changing a password signs old sessions out. */
export const passwordFingerprint = (hash: string) =>
  createHash("sha256").update(hash).digest("hex").slice(0, 16);
