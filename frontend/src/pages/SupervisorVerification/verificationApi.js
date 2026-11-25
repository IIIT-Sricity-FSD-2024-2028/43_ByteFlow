/**
 * Supervisor verification client.
 *
 * Every limit and enum here mirrors `backend/src/verifications/`:
 * `verification.constants.ts` for the enumerations, `private-file.service.ts`
 * for the file limits. The backend remains authoritative — this module only
 * exists so the form can fail fast with the same numbers instead of
 * discovering them from a 400.
 */
import { request as apiRequest, API_BASE } from '../../services/apiClient';
import { getSession } from '../../services/storage';

// ---------------------------------------------------------------- constants

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_PASSPORT_BYTES = 2 * 1024 * 1024;
export const PASSPORT_MIN_DIMENSION = 600;
export const MAX_DOCUMENTS = 10;

export const ACCEPTED_MIME = ['image/png', 'image/jpeg', 'application/pdf'];
export const ACCEPT_ATTR = '.pdf,.png,.jpg,.jpeg';

export const DEGREE_LEVELS = [
  { value: 'UG', label: 'Undergraduate (B.Sc. / B.Tech. / B.V.Sc. / Diploma holder entry)' },
  { value: 'PG', label: 'Postgraduate (M.Sc. / M.Tech. / M.V.Sc. / MBA)' },
  { value: 'PhD', label: 'Doctorate (Ph.D.)' },
  { value: 'Diploma', label: 'Diploma' },
];

export const DOCUMENT_TYPES = [
  {
    value: 'GOVERNMENT_ID',
    label: 'Government ID',
    hint: 'Aadhaar, PAN, Passport, Driving Licence or Voter ID',
    required: true,
  },
  {
    value: 'DEGREE_CERTIFICATE',
    label: 'Degree certificate',
    hint: 'Your highest agricultural qualification',
    required: true,
  },
  {
    value: 'CCA_CERTIFICATE',
    label: 'Certified Crop Advisor certificate',
    hint: 'The CCA certificate you are claiming',
    required: true,
  },
  {
    value: 'PASSPORT_PHOTO',
    label: 'Passport photograph',
    hint: `JPEG or PNG, at least ${PASSPORT_MIN_DIMENSION}x${PASSPORT_MIN_DIMENSION}px, max 2MB`,
    required: true,
  },
  {
    value: 'LIVE_SELFIE',
    label: 'Live selfie',
    hint: 'Captured with your camera — no file upload',
    required: true,
  },
  {
    value: 'EXPERIENCE_CERTIFICATE',
    label: 'Experience certificate',
    hint: 'Optional — supports your professional experience',
    required: false,
  },
  {
    value: 'OTHER',
    label: 'Other supporting document',
    hint: 'Optional',
    required: false,
  },
];

export const GOVERNMENT_ID_TYPES = [
  { value: 'AADHAAR', label: 'Aadhaar' },
  { value: 'PAN', label: 'PAN card' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVING_LICENSE', label: 'Driving licence' },
  { value: 'VOTER_ID', label: 'Voter ID' },
];

/**
 * Same patterns the backend's validateGovernmentId() applies. Validating here
 * means a mistyped number is caught inline instead of being discovered from a
 * server rejection the applicant cannot decode.
 */
export const GOVERNMENT_ID_PATTERNS = {
  AADHAAR: {
    pattern: /^[2-9][0-9]{11}$/,
    hint: 'Aadhaar must be 12 digits and cannot start with 0 or 1.',
  },
  PAN: {
    pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
    hint: 'PAN must look like ABCDE1234F.',
  },
  PASSPORT: {
    pattern: /^[A-Z][0-9]{7}$/,
    hint: 'Passport number must be one letter followed by 7 digits.',
  },
  DRIVING_LICENSE: {
    pattern: /^[A-Z]{2}[0-9]{11,13}$/,
    hint: 'Driving licence must be 2 letters followed by 11-13 digits.',
  },
  VOTER_ID: {
    pattern: /^[A-Z]{3}[0-9]{7}$/,
    hint: 'Voter ID must be 3 letters followed by 7 digits.',
  },
};

/** Returns an error message for an invalid government ID, or null. */
export function validateGovernmentIdNumber(type, raw) {
  const normalized = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!normalized) return 'Enter your government ID number.';
  const rule = GOVERNMENT_ID_PATTERNS[type];
  if (!rule) return 'Choose a supported government ID type.';
  if (!rule.pattern.test(normalized)) return rule.hint;
  return null;
}

export const CERTIFICATION_TYPES = [
  { value: 'CCA', label: 'Certified Crop Advisor (CCA)' },
  { value: 'ORGANIC_AGRICULTURE', label: 'Organic Agriculture Specialist' },
  { value: 'SOIL_SCIENCE', label: 'Soil Science Specialist' },
  { value: 'AGRONOMY', label: 'Agronomy Specialist' },
  { value: 'OTHER', label: 'Other professional certification' },
];

export const PRIVACY_NOTICE = [
  'Why: FarmOps verifies the identity and agricultural qualifications of supervisors before farmers can be matched with them.',
  'What: your name, date of birth, contact details, education, experience, certification metadata, a government ID (type + masked number), a passport photograph, a live selfie and the supporting documents you upload.',
  'Who can access it: the Verification Admin team and the Superuser account. Your own account can read its own documents. Other administrator roles cannot read identity documents.',
  'Retention: identity evidence is kept for the life of the supervisor account and for 12 months after closure, unless a longer period is required for a dispute or by law.',
  'Correction/deletion: contact support to correct your details or to request deletion after your account is closed. Some records must be retained to meet audit obligations.',
];

export const CONSENT_STATEMENT =
  'I confirm that the information provided is accurate and that I consent to the verification and processing of the submitted documents for supervisor verification purposes.';

export const PRIVACY_NOTICE_VERSION = '2026-11';

export const STATUS_LABELS = {
  NONE: 'Not submitted',
  PENDING_VERIFICATION: 'Pending verification',
  UNDER_REVIEW: 'Under review',
  INFO_REQUESTED: 'More information requested',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  EXPIRED: 'Expired',
};

/** States in which the applicant may fill in and submit the form. */
export const EDITABLE_STATUSES = [null, undefined, '', 'REJECTED', 'INFO_REQUESTED'];

/** States that show a read-only summary of what is being reviewed. */
export const READONLY_STATUSES = ['PENDING_VERIFICATION', 'UNDER_REVIEW'];

// ------------------------------------------------------------------ helpers

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function documentTypeLabel(value) {
  return DOCUMENT_TYPES.find((d) => d.value === value)?.label || value;
}

/** Read image dimensions in the browser before uploading. */
export function readImageDimensions(file) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

/**
 * Client-side pre-flight for an upload. Returns an error string, or null when
 * the file looks acceptable. The server repeats every one of these checks.
 */
export async function validateFileLocally(file, docType) {
  if (!file) return 'Choose a file first.';
  if (!ACCEPTED_MIME.includes(file.type)) {
    return 'Only PDF, PNG or JPEG files are accepted.';
  }
  const isImageOnly = docType === 'PASSPORT_PHOTO' || docType === 'LIVE_SELFIE';
  if (isImageOnly && file.type === 'application/pdf') {
    return 'This document must be a PNG or JPEG image.';
  }
  const limit = isImageOnly ? MAX_PASSPORT_BYTES : MAX_DOCUMENT_BYTES;
  if (file.size > limit) {
    return `This file is ${formatBytes(file.size)}; the maximum is ${formatBytes(limit)}.`;
  }
  if (docType === 'PASSPORT_PHOTO') {
    const dims = await readImageDimensions(file);
    if (!dims) return 'This image could not be read.';
    if (dims.width < PASSPORT_MIN_DIMENSION || dims.height < PASSPORT_MIN_DIMENSION) {
      return `Passport photograph must be at least ${PASSPORT_MIN_DIMENSION}x${PASSPORT_MIN_DIMENSION}px (yours is ${dims.width}x${dims.height}).`;
    }
  }
  return null;
}

// --------------------------------------------------------------- API client

/**
 * Multipart upload with progress. `apiClient.request` always sets a JSON
 * content type, so uploads use fetch directly and the session headers are
 * attached here.
 */
export function uploadVerificationDocument(file, docType, { onProgress, captureMeta, captureSource } = {}) {
  return new Promise((resolve, reject) => {
    const { token, userId, role } = getSession();
    const form = new FormData();
    form.append('file', file, file.name || `${docType.toLowerCase()}.jpg`);
    form.append('docType', docType);
    if (captureSource) form.append('captureSource', captureSource);
    if (captureMeta) form.append('captureMeta', JSON.stringify(captureMeta));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/verifications/uploads`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    if (userId) xhr.setRequestHeader('x-user-id', String(userId));
    if (role) xhr.setRequestHeader('x-role', role);

    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      let payload = null;
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        payload = null;
      }
      const body = payload && payload.success === true ? payload.data : payload;
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body);
      } else {
        const message =
          (body && (body.message || (body.errors && body.errors[0]))) ||
          `Upload failed (${xhr.status}).`;
        reject(new Error(Array.isArray(message) ? message[0] : message));
      }
    };
    xhr.onerror = () => reject(new Error('The upload could not reach the server.'));
    xhr.send(form);
  });
}

/** Authenticated document URL — the file is never publicly addressable. */
export function documentUrl(verificationId, documentId) {
  return `${API_BASE}/verifications/${verificationId}/documents/${documentId}`;
}

/**
 * Fetch a private document as a blob URL so it can be shown in an <img>/<iframe>
 * without exposing an unauthenticated link.
 */
export async function fetchDocumentObjectUrl(verificationId, documentId) {
  const { token, userId, role } = getSession();
  const response = await fetch(documentUrl(verificationId, documentId), {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(userId ? { 'x-user-id': String(userId) } : {}),
      ...(role ? { 'x-role': role } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? 'You are not allowed to read this document.'
        : `Could not load the document (${response.status}).`,
    );
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export const verificationApi = {
  myStatus: () => apiRequest('/verifications/my-status'),
  myDocuments: () => apiRequest('/verifications/uploads'),
  submit: (payload) =>
    apiRequest('/verifications/submit', { method: 'POST', body: payload }),
  removeDocument: (id) =>
    apiRequest(`/verifications/uploads/${id}`, { method: 'DELETE' }),
  degrees: (level) =>
    apiRequest(`/reference/degrees${level ? `?level=${encodeURIComponent(level)}` : ''}`),
  institutions: (query, state) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (state) params.set('state', state);
    params.set('limit', '20');
    return apiRequest(`/reference/institutions?${params.toString()}`);
  },
  states: () => apiRequest('/reference/states'),
};

// ------------------------------------------------------------ date helpers

/** Calendar-accurate age in whole years, matching the backend's ageOn(). */
export function ageFromDob(isoDate, on = new Date()) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dob = new Date(y, m - 1, d);
  if (Number.isNaN(dob.getTime())) return null;
  let age = on.getFullYear() - dob.getFullYear();
  const monthDelta = on.getMonth() - dob.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && on.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function todayIso() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
