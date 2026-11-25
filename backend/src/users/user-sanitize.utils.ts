/**
 * Fields that must never appear in a generic user payload.
 *
 * A supervisor's exact workplace coordinates and address are private: farmers
 * are shown a distance and a locality through the nearby API, and administrators
 * read the full point through the verification endpoints. `GET /users/...` is
 * readable by several roles, so the location is stripped here and only exposed
 * through `/users/me/workplace` (self), `/users/:id/workplace` (authorized
 * administrators) and verification details.
 */
const LOCATION_FIELDS = [
  "workplaceLatitude",
  "workplaceLongitude",
  "workplaceAccuracyM",
  "workplaceAddress",
  "workplaceLocality",
  "workplaceCity",
  "workplaceDistrict",
  "workplaceState",
  "workplacePin",
  "workplaceSource",
  "workplaceConfirmed",
  "workplaceSetAt",
  "serviceRadiusKm",
] as const;

export function sanitizeUser<T extends Record<string, any>>(user: T): T {
  if (!user || typeof user !== "object") return user;

  // The reset fields are secrets too: a 6-digit code is trivial to recover from its hash.
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const {
    password: _pw,
    generatedPassword: _gp,
    resetToken: _rt,
    resetTokenHash: _rh,
    resetExpiry: _re,
    resetAttempts: _ra,
    resetSentAt: _rs,
    ...safe
  } = user;
  /* eslint-enable @typescript-eslint/no-unused-vars */

  for (const field of LOCATION_FIELDS) {
    delete (safe as any)[field];
  }

  return safe as T;
}
