/**
 * Thunk arguments appear in Redux DevTools. Passwords and codes are added as
 * non-enumerable fields, so the thunk can read them but the action log cannot show them.
 */
export function withSecrets(visible, secrets) {
  const arg = { ...visible };
  Object.entries(secrets).forEach(([key, value]) => Object.defineProperty(arg, key, { value }));
  return arg;
}
