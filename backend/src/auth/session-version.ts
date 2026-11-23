/**
 * Every token carries the account's session version (`tv`). Changing or
 * resetting a password raises the version, so every older token stops working.
 *
 * New accounts are stored with 0 and tokens made before versions existed have
 * no `tv`; both count as version 1.
 */
export const sessionVersion = (value: unknown): number => Number(value || 1);

export const nextSessionVersion = (value: unknown): number => sessionVersion(value) + 1;

export const tokenIsCurrent = (tokenVersion: unknown, storedVersion: unknown): boolean =>
  sessionVersion(tokenVersion) === sessionVersion(storedVersion);

/** Only a positive 32-bit integer can be a user id. */
export function tokenUserId(sub: unknown): number | null {
  const id = Number(sub);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}
