/**
 * ByteFlow validators — same regexes and messages as the original login pages.
 */
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from './constants';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^[0-9]{10,15}$/;

const normalizePhone = (v) => String(v || '').replace(/[\s\-+]/g, '');

/** Returns an error string, or null when valid. */
export function validateEmailOrPhone(value) {
  if (!value || !String(value).trim()) return 'Email or phone number is required';
  const v = String(value).trim();
  if (!EMAIL_REGEX.test(v) && !PHONE_REGEX.test(normalizePhone(v))) {
    return 'Please enter a valid email or phone number';
  }
  return null;
}

/** Returns an error string, or null when valid. */
export function validatePassword(value) {
  if (!value) return 'Password is required';
  if (String(value).length < 6) return 'Password must be at least 6 characters';
  return null;
}

/** Login-form validator returning an array of error strings (original behaviour). */
export function validateLoginForm(identifier, password) {
  const errors = [];
  const idErr = validateEmailOrPhone(identifier);
  if (idErr) errors.push(idErr);
  const pwErr = validatePassword(password);
  if (pwErr) errors.push(pwErr);
  return errors;
}

export function validateNonEmpty(value, fieldName = 'This field') {
  if (!value || !String(value).trim()) return `${fieldName} is required`;
  return null;
}

export function validateEmail(value) {
  if (!value || !String(value).trim()) return 'Email is required';
  if (!EMAIL_REGEX.test(String(value).trim())) return 'Please enter a valid email address';
  return null;
}

export function validatePhone(value) {
  if (!value || !String(value).trim()) return 'Phone number is required';
  if (!PHONE_REGEX.test(normalizePhone(value))) {
    return 'Please enter a valid phone number (10-15 digits)';
  }
  return null;
}

/** File-size check with the original supervisor-verification message. */
export function validateFileSize(file, maxBytes = MAX_UPLOAD_BYTES) {
  if (!file) return 'Please choose a file to upload.';
  if (file.size > maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `The selected file "${file.name}" is too large (${mb}MB). Please choose a file smaller than ${MAX_UPLOAD_LABEL}.`;
  }
  return null;
}

/** Extension check against the original accept list. */
export function validateFileType(file, allowedExtensions) {
  if (!file) return 'Please choose a file to upload.';
  const name = String(file.name || '').toLowerCase();
  const ok = (allowedExtensions || []).some((ext) => name.endsWith(ext.toLowerCase()));
  if (!ok) return `Invalid file type. Allowed types: ${(allowedExtensions || []).join(', ')}`;
  return null;
}

export default {
  EMAIL_REGEX,
  PHONE_REGEX,
  validateEmailOrPhone,
  validatePassword,
  validateLoginForm,
  validateNonEmpty,
  validateEmail,
  validatePhone,
  validateFileSize,
  validateFileType,
};
