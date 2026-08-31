/**
 * Utility functions for bcrypt password hashing and format verification.
 */

// Matches standard bcrypt hashes:
// $2$, $2a$, $2b$, $2y$, $2x$ followed by 2-digit cost factor (04-31) and 53 base64 characters
const BCRYPT_HASH_REGEX = /^\$2[abxy]?\$\d{2}\$[./A-Za-z0-9]{53}$/;

/**
 * Checks whether a given string is already a valid bcrypt hash.
 * Supports all standard bcrypt revisions ($2, $2a, $2b, $2y, $2x).
 */
export function isBcryptHash(hash?: string | null): boolean {
  if (!hash || typeof hash !== "string") {
    return false;
  }
  return BCRYPT_HASH_REGEX.test(hash.trim());
}
