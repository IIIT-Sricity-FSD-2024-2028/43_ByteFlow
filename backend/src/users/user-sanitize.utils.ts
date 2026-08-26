export function sanitizeUser<T extends Record<string, any>>(user: T): T {
  if (!user || typeof user !== "object") return user;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password: _pw, generatedPassword: _gp, ...safe } = user;

  return safe as T;
}
