// Validation for the login and forgot-password forms.
import { validateEmailOrPhone, validatePassword } from '../../utils/validators';

/** Emails keep their text; phone numbers lose spaces, dashes and "+". */
export function normalizeIdentifier(value) {
  const text = String(value || '').trim();
  return text.includes('@') ? text : text.replace(/[\s+-]/g, '');
}

export const loginRules = {
  identifier: (value) => validateEmailOrPhone(value) || '',
  password: (value) => validatePassword(value.trim()) || '',
};

export const resetRules = {
  identifier: loginRules.identifier,
  code: (value) => (/^[0-9]{6}$/.test(value) ? '' : 'Enter the 6-digit reset code'),
  password(value) {
    if (!value) return 'New password is required';
    if (value !== value.trim()) return 'Password cannot start or end with a space';
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (value.length > 72) return 'Password must be at most 72 characters';
    if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Include at least one letter and one number';
    return '';
  },
  confirm(value, password) {
    if (!value) return 'Confirm your new password';
    return value === password ? '' : 'Passwords do not match';
  },
};
