import { compare, hash } from 'bcryptjs';
import { registerDecorator, ValidationOptions } from 'class-validator';

// bcrypt keeps hashes compatible with the original application's accounts.
const ROUNDS = 12;
export const hashPassword = (password: string) => hash(password, ROUNDS);

// Unknown accounts are compared against this, so response time does not reveal them.
const decoy = hash('decoy-password', ROUNDS);
export const verifyPassword = async (password: string, stored?: string) =>
  (await compare(password, stored ?? (await decoy))) && Boolean(stored);

export function passwordProblem(value: unknown): string | null {
  if (typeof value !== 'string' || value.length < 8) return 'Password must be at least 8 characters';
  // bcrypt ignores everything past 72 bytes.
  if (Buffer.byteLength(value) > 72) return 'Password must be at most 72 characters';
  if (value !== value.trim()) return 'Password cannot start or end with a space';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Password must include at least one letter and one number';
  return null;
}

// The shared password rule for every endpoint that sets a password.
export function IsStrongPassword(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate: (value) => passwordProblem(value) === null,
        defaultMessage: (args) => passwordProblem(args?.value) ?? '',
      },
    });
}
