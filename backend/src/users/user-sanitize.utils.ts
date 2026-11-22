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

  return safe as T;
}
