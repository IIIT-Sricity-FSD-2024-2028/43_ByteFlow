/**
 * SupervisorVerification — production verification workflow.
 *
 * Ten sections, inline validation, institution autocomplete, private uploads
 * with per-file progress, camera-based live selfie, consent, and a status view
 * that surfaces the reviewer's actual reason for INFO_REQUESTED / REJECTED.
 *
 * The backend is authoritative for every rule; this page mirrors the limits so
 * a mistake is caught before an upload round-trip, never to replace them.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { request as apiRequest } from '../../services/apiClient';
import { LANDING_URL, clearSession, getSession, patchSessionUser } from '../../services/storage';
import { goTo } from '../../services/navigation';
import styles from './SupervisorVerification.module.css';
import InstitutionAutocomplete from './InstitutionAutocomplete';
import LiveSelfieCapture from './LiveSelfieCapture';
import WorkplaceLocationForm from '../../features/supervisorLocation/WorkplaceLocationForm';
import LocationSummary from '../../features/supervisorLocation/LocationSummary';
import {
  getWorkplace,
  saveWorkplace,
} from '../../features/supervisorLocation/api';
import {
  ACCEPT_ATTR,
  CERTIFICATION_TYPES,
  CONSENT_STATEMENT,
  DEGREE_LEVELS,
  DOCUMENT_TYPES,
  EDITABLE_STATUSES,
  GOVERNMENT_ID_TYPES,
  MAX_DOCUMENTS,
  PRIVACY_NOTICE,
  PRIVACY_NOTICE_VERSION,
  READONLY_STATUSES,
  STATUS_LABELS,
  ageFromDob,
  documentTypeLabel,
  formatBytes,
  readImageDimensions,
  todayIso,
  uploadVerificationDocument,
  validateFileLocally,
  validateGovernmentIdNumber,
  verificationApi,
} from './verificationApi';

const SECTIONS = [
  { id: 'personal', title: 'Personal information', required: true },
  { id: 'education', title: 'Educational qualification', required: true },
  { id: 'institution', title: 'Institution details', required: true },
  { id: 'location', title: 'Farm / service location', required: true },
  { id: 'experience', title: 'Professional experience', required: false },
  { id: 'certification', title: 'CCA certification', required: true },
  { id: 'identity', title: 'Government identity', required: true },
  { id: 'passport', title: 'Passport photograph', required: true },
  { id: 'selfie', title: 'Live selfie', required: true },
  { id: 'documents', title: 'Supporting documents', required: false },
  { id: 'consent', title: 'Declaration and consent', required: true },
];

const EMPTY_CERTIFICATION = () => ({
  type: 'CCA',
  issuer: '',
  issueDate: '',
  expiryDate: '',
  description: '',
});

// The backend reports field errors under its DTO paths (education.program);
// the form keys the same inputs more simply (program).
const SERVER_FIELD_ALIASES = {
  'personal.dob': 'dob',
  'personal.gender': 'gender',
  'education.degreeLevel': 'degreeLevel',
  'education.program': 'program',
  'education.specialization': 'specialization',
  'education.institutionId': 'institutionName',
  'education.institutionName': 'institutionName',
  'education.state': 'institutionState',
  'education.graduationYear': 'graduationYear',
  'experience.years': 'experienceYears',
  'experience.employer': 'experienceEmployer',
  'experience.startDate': 'experienceStartDate',
  'experience.skills': 'skills',
  'identity.governmentIdType': 'governmentIdType',
  'identity.governmentIdNumber': 'governmentIdNumber',
  'consent.accepted': 'consent',
  workplace: 'workplace',
  documentIds: 'documents',
};

function mapServerFieldErrors(fieldErrors) {
  return Object.entries(fieldErrors || {}).reduce((acc, [key, message]) => {
    let target = SERVER_FIELD_ALIASES[key] || key;
    if (key.startsWith('documentIds.')) {
      target = `doc.${key.slice('documentIds.'.length)}`;
    } else if (key.startsWith('certifications.')) {
      target = `cert.${key.slice('certifications.'.length)}`;
    }
    acc[target] = message;
    return acc;
  }, {});
}

function dedupeName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const unique = [];
    parts.forEach((part) => {
      if (!unique.some((p) => p.toLowerCase() === part.toLowerCase())) unique.push(part);
    });
    return unique.join(' ');
  }
  return String(name || '');
}

function emptyForm() {
  return {
    dob: '',
    gender: '',
    degreeLevel: '',
    program: '',
    specialization: '',
    institutionId: null,
    institutionName: '',
    institutionState: '',
    graduationYear: '',
    experienceYears: '',
    experienceEmployer: '',
    experienceStartDate: '',
    skills: '',
    certifications: [EMPTY_CERTIFICATION()],
    governmentIdType: 'AADHAAR',
    governmentIdNumber: '',
    consent: false,
  };
}

export default function SupervisorVerification({ onNavigate }) {
  const [userName] = useState(() => dedupeName(getSession().name || 'Supervisor'));
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [degrees, setDegrees] = useState([]);
  const [states, setStates] = useState([]);
  const [documents, setDocuments] = useState([]); // uploaded metadata
  const [docType, setDocType] = useState('GOVERNMENT_ID');
  const [uploads, setUploads] = useState({}); // docType -> {progress,error}
  const [selfieUploading, setSelfieUploading] = useState(false);
  const [workplace, setWorkplace] = useState(null);
  const fileInputRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const idempotencyKeyRef = useRef(null);

  const status = record?.status || null;
  const isEditable = EDITABLE_STATUSES.includes(status);
  const isReadonly = READONLY_STATUSES.includes(status);
  const isVerified = status === 'VERIFIED';
  const isSuspended = status === 'SUSPENDED' || status === 'EXPIRED';
  const infoRequest = record?.infoRequest || null;

  // ------------------------------------------------------------- initial load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [statusResult, docsResult, statesResult, workplaceResult] =
          await Promise.allSettled([
            verificationApi.myStatus(),
            verificationApi.myDocuments(),
            verificationApi.states(),
            getWorkplace(),
          ]);
        if (cancelled) return;
        if (statesResult.status === 'fulfilled' && Array.isArray(statesResult.value)) {
          setStates(statesResult.value);
        }
        if (docsResult.status === 'fulfilled' && Array.isArray(docsResult.value)) {
          setDocuments(docsResult.value);
        }
        if (workplaceResult.status === 'fulfilled' && workplaceResult.value) {
          setWorkplace(workplaceResult.value);
        }
        if (statusResult.status === 'fulfilled' && statusResult.value) {
          const rec = statusResult.value;
          setRecord(rec);
          if (rec.status) patchSessionUser({ status: rec.status });
          if (
            workplaceResult.status !== 'fulfilled' &&
            rec.workplace
          ) {
            setWorkplace(rec.workplace);
          }
          hydrateForm(rec);
        }
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load the programme list for the chosen level.
  useEffect(() => {
    let cancelled = false;
    if (!form.degreeLevel) {
      setDegrees([]);
      return undefined;
    }
    (async () => {
      try {
        const rows = await verificationApi.degrees(form.degreeLevel);
        if (!cancelled) setDegrees(Array.isArray(rows) ? rows : []);
      } catch {
        if (!cancelled) setDegrees([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [form.degreeLevel]);

  function hydrateForm(rec) {
    if (!rec) return;
    const edu = rec.education || {};
    const exp = rec.experience || {};
    const personal = rec.personal || {};
    setForm({
      dob: personal.dob || '',
      gender: personal.gender || '',
      degreeLevel: edu.degreeLevel || '',
      program: edu.program || '',
      specialization: edu.specialization || '',
      institutionId: edu.institutionId || null,
      institutionName: edu.institution || edu.institutionName || '',
      institutionState: edu.institutionState || edu.state || '',
      graduationYear: edu.graduationYear ? String(edu.graduationYear) : '',
      experienceYears:
        exp.years !== undefined && exp.years !== null ? String(exp.years) : '',
      experienceEmployer: exp.employer || '',
      experienceStartDate: exp.startDate || '',
      skills: exp.skills || '',
      certifications:
        Array.isArray(rec.certifications) && rec.certifications.length
          ? rec.certifications.map((c) => ({
              type: c.type || 'CCA',
              issuer: c.issuer || '',
              issueDate: c.issueDate || '',
              expiryDate: c.expiryDate || '',
              description: c.description || '',
            }))
          : [EMPTY_CERTIFICATION()],
      governmentIdType: rec.identity?.governmentIdType || 'AADHAAR',
      governmentIdNumber: '', // never returned by the API
      consent: false, // must be re-affirmed on every submission
    });
  }

  // --------------------------------------------------------------- validation
  const programmes = useMemo(() => {
    const seen = new Set();
    return degrees.filter((d) => {
      if (seen.has(d.program)) return false;
      seen.add(d.program);
      return true;
    });
  }, [degrees]);

  const specializations = useMemo(
    () =>
      degrees
        .filter((d) => d.program === form.program && d.specialization)
        .map((d) => d.specialization),
    [degrees, form.program],
  );

  const needsSpecialization = form.degreeLevel === 'PG' || form.degreeLevel === 'PhD';

  const validate = useCallback(
    (values = form, docs = documents, location = workplace) => {
      const next = {};
      const currentYear = new Date().getFullYear();

      // personal
      if (!values.dob) {
        next.dob = 'Date of birth is required.';
      } else if (values.dob > todayIso()) {
        next.dob = 'Date of birth cannot be in the future.';
      } else {
        const age = ageFromDob(values.dob);
        if (age === null) next.dob = 'Enter a valid date of birth.';
        else if (age < 18) next.dob = 'You must be at least 18 years old.';
        else if (age > 70) next.dob = 'Age above 70 years is not eligible.';
      }

      // education
      if (!values.degreeLevel) next.degreeLevel = 'Select your degree level.';
      if (!values.program) next.program = 'Select your degree programme.';
      if (needsSpecialization && !values.specialization) {
        next.specialization = `Specialization is required for ${values.degreeLevel} qualifications.`;
      }

      // institution
      if (!values.institutionName || values.institutionName.trim().length < 3) {
        next.institutionName = 'Enter your institution (at least 3 characters).';
      }
      if (!values.institutionState) next.institutionState = 'Select the state.';

      // graduation year
      const gradYear = Number(values.graduationYear);
      const dobYear = values.dob ? Number(values.dob.slice(0, 4)) : null;
      if (!values.graduationYear || !Number.isInteger(gradYear)) {
        next.graduationYear = 'Graduation year is required.';
      } else if (gradYear < 1950 || gradYear > currentYear) {
        next.graduationYear = `Graduation year must be between 1950 and ${currentYear}.`;
      } else if (dobYear) {
        const minAge = values.degreeLevel === 'PhD' ? 22 : values.degreeLevel === 'PG' ? 20 : 17;
        if (gradYear < dobYear + minAge) {
          next.graduationYear = `A ${values.degreeLevel || 'graduate'} born in ${dobYear} cannot have graduated before ${dobYear + minAge}.`;
        }
      }

      // experience
      const years = values.experienceYears === '' ? 0 : Number(values.experienceYears);
      if (!Number.isInteger(years) || years < 0 || years > 50) {
        next.experienceYears = 'Experience must be a whole number between 0 and 50.';
      } else if (Number.isInteger(gradYear)) {
        const maxPossible = currentYear - gradYear;
        if (years > maxPossible) {
          next.experienceYears =
            maxPossible <= 0
              ? 'You graduated this year, so professional experience must be 0.'
              : `Experience cannot exceed ${maxPossible} year(s) since your ${gradYear} graduation.`;
        }
      }
      if (years > 0) {
        if (!values.experienceEmployer || values.experienceEmployer.trim().length < 2) {
          next.experienceEmployer = 'Employer is required when you have experience.';
        }
        if (!values.experienceStartDate) {
          next.experienceStartDate = 'Employment start date is required.';
        } else if (values.experienceStartDate > todayIso()) {
          next.experienceStartDate = 'Employment start date cannot be in the future.';
        } else if (Number.isInteger(gradYear) && Number(values.experienceStartDate.slice(0, 4)) < gradYear) {
          next.experienceStartDate = 'Employment cannot start before your graduation year.';
        }
      }

      // certifications
      const certs = values.certifications || [];
      const hasCca = certs.some((c) => c.type === 'CCA');
      if (!hasCca) next.certifications = 'A Certified Crop Advisor (CCA) certification is required.';
      certs.forEach((cert, index) => {
        if (!cert.issuer || cert.issuer.trim().length < 2) {
          next[`cert.${index}.issuer`] = 'Issuing authority is required.';
        }
        if (!cert.issueDate) {
          next[`cert.${index}.issueDate`] = 'Issue date is required.';
        } else if (cert.issueDate > todayIso()) {
          next[`cert.${index}.issueDate`] = 'Issue date cannot be in the future.';
        }
        if (cert.expiryDate) {
          if (cert.issueDate && cert.expiryDate <= cert.issueDate) {
            next[`cert.${index}.expiryDate`] = 'Expiry must be after the issue date.';
          } else if (cert.expiryDate < todayIso()) {
            next[`cert.${index}.expiryDate`] = 'This certification has expired.';
          }
        }
      });

      // identity
      const idError = validateGovernmentIdNumber(
        values.governmentIdType,
        values.governmentIdNumber,
      );
      if (idError) next.governmentIdNumber = idError;

      // documents
      const presentTypes = new Set(docs.map((d) => d.docType));
      for (const type of DOCUMENT_TYPES.filter((d) => d.required)) {
        if (!presentTypes.has(type.value)) {
          next[`doc.${type.value}`] =
            type.value === 'LIVE_SELFIE'
              ? 'Capture and upload a live selfie.'
              : `Upload the ${type.label.toLowerCase()}.`;
        }
      }
      if (docs.length > MAX_DOCUMENTS) {
        next.documents = `You can attach at most ${MAX_DOCUMENTS} documents.`;
      }

      // consent
      if (!values.consent) next.consent = 'You must accept the declaration to submit.';

      // farm / service location (saved through /users/me/workplace)
      if (!location?.locationComplete) {
        next.workplace =
          'Add and save your farm/service location before submitting. It is required for verification and farmer discovery.';
      }

      return next;
    },
    [form, documents, workplace, needsSpecialization],
  );

  const liveErrors = useMemo(() => validate(), [validate]);
  const visibleErrors = useMemo(() => {
    const shown = {};
    Object.entries(errors).forEach(([key, value]) => {
      shown[key] = value;
    });
    // Field-level errors only render once the field has been touched; the
    // summary shows everything after a submit attempt.
    return shown;
  }, [errors]);

  const errorCount = Object.keys(liveErrors).length;
  const shownErrorCount = Object.keys(visibleErrors).length;

  function fieldError(key) {
    if (!touched[key] && !errors[key]) return null;
    return errors[key] || liveErrors[key] || null;
  }

  function markTouched(key) {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors((prev) => {
      const next = { ...prev };
      const message = liveErrors[key];
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  }

  function setValue(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function setCertification(index, patch) {
    setForm((prev) => ({
      ...prev,
      certifications: prev.certifications.map((cert, i) =>
        i === index ? { ...cert, ...patch } : cert,
      ),
    }));
  }

  // ------------------------------------------------------------- doc handling
  async function handleFileChosen(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    await uploadOne(file, docType);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function uploadOne(file, type) {
    const localError = await validateFileLocally(file, type);
    if (localError) {
      setUploads((prev) => ({ ...prev, [type]: { error: localError, progress: 0 } }));
      return;
    }
    setUploads((prev) => ({ ...prev, [type]: { progress: 0, error: '' } }));
    try {
      const result = await uploadVerificationDocument(file, type, {
        onProgress: (progress) =>
          setUploads((prev) => ({ ...prev, [type]: { progress, error: '' } })),
      });
      setDocuments((prev) => [result, ...prev.filter((d) => d.id !== result.id)]);
      setUploads((prev) => ({ ...prev, [type]: { progress: 100, error: '' } }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next[`doc.${type}`];
        return next;
      });
    } catch (err) {
      setUploads((prev) => ({
        ...prev,
        [type]: { progress: 0, error: err.message || 'Upload failed.' },
      }));
    }
  }

  async function handleRemoveDocument(doc) {
    try {
      await verificationApi.removeDocument(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setUploads((prev) => {
        const next = { ...prev };
        delete next[doc.docType];
        return next;
      });
    } catch (err) {
      setUploads((prev) => ({
        ...prev,
        [doc.docType]: { progress: 0, error: err.message || 'Could not remove the file.' },
      }));
    }
  }

  async function handleSelfieCaptured(capture) {
    setSelfieUploading(true);
    try {
      // The middle frame is the clearest; the rest are retained as capture meta.
      const chosen = capture.frames[Math.floor(capture.frames.length / 2)];
      const blob = await (await fetch(chosen)).blob();
      const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const dims = await readImageDimensions(file);
      const result = await uploadVerificationDocument(file, 'LIVE_SELFIE', {
        captureSource: 'live_camera',
        captureMeta: {
          capturedAt: capture.capturedAt,
          frameCount: capture.frameCount,
          width: dims?.width ?? null,
          height: dims?.height ?? null,
        },
        onProgress: () => {},
      });
      setDocuments((prev) => [result, ...prev.filter((d) => d.id !== result.id)]);
      setErrors((prev) => {
        const next = { ...prev };
        delete next['doc.LIVE_SELFIE'];
        return next;
      });
    } catch (err) {
      setUploads((prev) => ({
        ...prev,
        LIVE_SELFIE: { progress: 0, error: err.message || 'The selfie could not be uploaded.' },
      }));
    } finally {
      setSelfieUploading(false);
    }
  }

  function handleLocationSaved(saved) {
    if (!saved) return;
    setWorkplace(saved);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.workplace;
      return next;
    });
    setTouched((prev) => ({ ...prev, workplace: true }));
  }

  // ------------------------------------------------------------------- submit
  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    const found = validate();
    setErrors(found);
    const keys = Object.keys(found).reduce((acc, key) => {
      acc[key] = true;
      return acc;
    }, {});
    setTouched((prev) => ({ ...prev, ...keys }));

    if (Object.keys(found).length) {
      errorSummaryRef.current?.focus();
      return;
    }
    if (selfieUploading) {
      setSubmitError('Wait for the selfie upload to finish.');
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    const payload = {
      personal: { dob: form.dob, gender: form.gender || undefined },
      education: {
        degreeLevel: form.degreeLevel,
        program: form.program,
        specialization: form.specialization || undefined,
        institutionId: form.institutionId || undefined,
        institutionName: form.institutionName,
        state: form.institutionState,
        graduationYear: Number(form.graduationYear),
      },
      experience:
        form.experienceYears !== '' || form.experienceEmployer
          ? {
              years: form.experienceYears === '' ? 0 : Number(form.experienceYears),
              employer: form.experienceEmployer || undefined,
              startDate: form.experienceStartDate || undefined,
              skills: form.skills || undefined,
            }
          : { years: 0 },
      certifications: form.certifications.map((c) => ({
        type: c.type,
        issuer: c.issuer,
        issueDate: c.issueDate,
        expiryDate: c.expiryDate || undefined,
        description: c.description || undefined,
      })),
      identity: {
        governmentIdType: form.governmentIdType,
        governmentIdNumber: form.governmentIdNumber,
      },
      consent: { accepted: true, version: PRIVACY_NOTICE_VERSION },
      documentIds: documents.map((d) => d.id),
      idempotencyKey: idempotencyKeyRef.current,
    };

    setSubmitting(true);
    try {
      const saved = await verificationApi.submit(payload);
      idempotencyKeyRef.current = null;
      patchSessionUser({ status: saved.status });
      setRecord(saved);
      if (saved.workplace) setWorkplace(saved.workplace);
      hydrateForm(saved);
      setErrors({});
      setTouched({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const fieldErrors = mapServerFieldErrors(
        err?.fieldErrors || err?.body?.fieldErrors,
      );
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        setTouched((prev) => {
          const next = { ...prev };
          Object.keys(fieldErrors).forEach((key) => {
            next[key] = true;
          });
          return next;
        });
      }
      const details = Array.isArray(err?.details)
        ? err.details.filter((line) => typeof line === 'string')
        : [];
      setSubmitError(
        details.length
          ? details.join(' ')
          : err.message || 'The verification request could not be submitted.',
      );
      errorSummaryRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    clearSession();
    window.location.href = LANDING_URL;
  }

  function handleGoToDashboard() {
    patchSessionUser({ status: 'VERIFIED' });
    if (typeof onNavigate === 'function') onNavigate('supervisor-dashboard');
    else goTo('/supervisor/dashboard');
  }

  // ------------------------------------------------------------------ helpers
  const banner = buildBanner(status, record);
  const progress = computeProgress({
    form,
    documents,
    workplace,
    states,
    needsSpecialization,
  });

  function docFor(type) {
    return documents.find((d) => d.docType === type);
  }

  if (loadingStatus) {
    return (
      <div className={styles['verification-container']}>
        <main className={styles['verification-content']}>
          <div className={styles.card}>
            <p className={styles['loading-text']}>Loading your verification status…</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles['verification-container']}>
      <header className={styles['verification-header']}>
        <div className={styles.brand}>
          <div className={styles['brand-logo']}>
            <svg viewBox="0 0 40 40" fill="none" width="40" height="40">
              <rect width="40" height="40" rx="10" fill="url(#logo-grad)" />
              <path d="M12 14L20 9L28 14L20 19L12 14Z" stroke="white" strokeWidth="2" strokeLinejoin="round" />
              <path d="M12 21L20 26L28 21" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 28L20 33L28 28" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="logo-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#7C3AED" />
                  <stop offset="1" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div className={styles['brand-title-group']}>
            <div className={styles['brand-name']}>FarmOps</div>
            <p style={{ margin: '2px 0 0 0', fontSize: 13, color: '#64748B' }}>
              Supervisor Verification Portal
            </p>
          </div>
        </div>
        <div className={styles['user-profile-header']}>
          <span className={styles['user-role-badge']}>Supervisor</span>
          <span id="userNameDisplay" className={styles['user-name-text']}>{userName}</span>
          <button id="logoutBtn" className={styles['btn-logout']} title="Logout" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            Logout
          </button>
        </div>
      </header>

      <main className={styles['verification-content']}>
        {banner ? (
          <div
            id="statusBanner"
            className={`${styles['status-banner']} ${banner.className}`}
            role="status"
            aria-live="polite"
          >
            <div className={styles['banner-icon']}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {banner.icon}
              </svg>
            </div>
            <div className={styles['banner-text']}>
              <h3 id="bannerTitle">{banner.title}</h3>
              <p id="bannerMessage">{banner.message}</p>
              {infoRequest && status === 'INFO_REQUESTED' ? (
                <div className={styles['banner-reason']}>
                  <strong>Reviewer said:</strong> {infoRequest.reason}
                </div>
              ) : null}
              {status === 'REJECTED' && record?.rejectionReason ? (
                <div className={styles['banner-reason']}>
                  <strong>Rejection reason:</strong> {record.rejectionReason}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {status === 'PENDING_VERIFICATION' ? (
          <div
            id="submittedCard"
            className={`${styles.card} ${styles['submitted-card']}`}
            role="status"
            aria-live="polite"
          >
            <div className={styles['submitted-icon']}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </div>
            <h2>Verification request sent to the Verification Admin</h2>
            <p>
              Your application
              {record?.currentSubmissionVersion
                ? ` (submission version ${record.currentSubmissionVersion})`
                : ''}{' '}
              has been submitted successfully and is now waiting for the Verification
              Admin team to review it.
            </p>
            <p className={styles['submitted-meta']}>
              You will be notified here when a reviewer starts the review, approves
              your account, or asks for more information.
            </p>
          </div>
        ) : null}

        {isVerified ? (
          <div id="verifiedCard" className={`${styles.card} ${styles['verified-card']}`}>
            <div className={styles['verified-icon']}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
            </div>
            <h2>Account Verified</h2>
            <p>
              Your supervisor verification is complete
              {record?.approvedSubmissionVersion
                ? ` (submission version ${record.approvedSubmissionVersion})`
                : ''}.
              {record?.expiresAt
                ? ` It is valid until ${new Date(record.expiresAt).toLocaleDateString()}, after which re-verification is due.`
                : ''}
            </p>
            <button id="goToDashboardBtn" className={styles['btn-primary']} onClick={handleGoToDashboard}>
              Proceed to Supervisor Dashboard
            </button>
          </div>
        ) : null}

        {isVerified ? (
          <div className={styles.card}>
            <div className={styles['card-header']}>
              <h2>Farm / service location</h2>
              <p>
                This is the point farmers within {workplace?.maxRadiusKm ?? 15} km are
                matched against. Your exact coordinates are never shown to farmers.
              </p>
            </div>
            {workplace?.locationComplete ? (
              <LocationSummary workplace={workplace} />
            ) : (
              <>
                <p className={styles['form-alert']} role="status">
                  Your account is verified, but no service location is saved. Add one
                  so nearby farmers can find you. Your verification status is unchanged.
                </p>
                <WorkplaceLocationForm
                  initial={workplace}
                  onSave={saveWorkplace}
                  onSaved={handleLocationSaved}
                  saveLabel="Save farm/service location"
                  accent="#7C3AED"
                  idPrefix="verified-workplace"
                  intro="Adding a location does not re-open verification. Use My Location or choose the point on the map."
                />
              </>
            )}
          </div>
        ) : null}

        {isSuspended ? (
          <div className={`${styles.card} ${styles['banner-rejected']}`} style={{ marginBottom: 24 }}>
            <h2 style={{ marginTop: 0 }}>
              {status === 'SUSPENDED' ? 'Verification suspended' : 'Verification expired'}
            </h2>
            <p>
              {status === 'SUSPENDED'
                ? 'Your supervisor verification has been suspended. Contact support for reinstatement.'
                : 'Your supervisor verification has passed its validity date. A re-verification application is required.'}
            </p>
          </div>
        ) : null}

        {isReadonly ? (
          <div className={styles.card}>
            <div className={styles['card-header']}>
              <h2>Farm / service location</h2>
              <p>
                The reviewer sees this location when deciding on your application.
                Farmers are shown the distance and locality only.
              </p>
            </div>
            {workplace?.locationComplete ? (
              <LocationSummary workplace={workplace} />
            ) : (
              <>
                <p className={styles['form-alert']} role="status">
                  No service location is saved. Add one now so the reviewer can
                  complete the verification; if you would rather change it after a
                  review request, wait for INFO_REQUESTED. Any change is visible to
                  the reviewer.
                </p>
                <WorkplaceLocationForm
                  initial={workplace}
                  onSave={saveWorkplace}
                  onSaved={handleLocationSaved}
                  saveLabel="Save farm/service location"
                  accent="#7C3AED"
                  idPrefix="pending-workplace"
                  intro="Use My Location or choose the point on the map. Nothing is saved until you confirm."
                />
              </>
            )}
          </div>
        ) : null}

        {isReadonly ? (
          <ReadOnlySummary record={record} documents={documents} />
        ) : null}

        {isEditable ? (
          <div id="formCard" className={`${styles.card} ${styles['form-card']}`}>
            <div className={styles['card-header']}>
              <h2>
                {status === 'INFO_REQUESTED'
                  ? 'Update your verification application'
                  : status === 'REJECTED'
                    ? 'Correct and resubmit your application'
                    : 'Supervisor Verification & Documentation'}
              </h2>
              <p>
                Complete every section below. Your identity documents are stored privately
                and are visible only to the Verification Admin team and the Superuser.
              </p>
            </div>

            <ProgressIndicator progress={progress} sections={SECTIONS} />

            {submitError ? (
              <div className={styles['form-alert']} role="alert">
                <strong>Could not submit:</strong> {submitError}
              </div>
            ) : null}

            {shownErrorCount > 0 ? (
              <div
                className={styles['error-summary']}
                role="alert"
                tabIndex={-1}
                ref={errorSummaryRef}
              >
                <h4>Please fix {shownErrorCount} field{shownErrorCount === 1 ? '' : 's'} before submitting</h4>
                <ul>
                  {Object.entries(visibleErrors).map(([key, message]) => (
                    <li key={key}>{message}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <form id="verificationForm" onSubmit={handleSubmit} noValidate>
              {/* 1. Personal information */}
              <section className={styles['form-section']} id="section-personal">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>1</span> Personal information
                </h3>
                <p className={styles['section-desc']}>
                  Your date of birth is used to validate that your education and experience
                  timeline is possible, and to confirm you meet the minimum age.
                </p>
                <div className={styles['form-grid']}>
                  <Field
                    id="dob"
                    label="Date of birth"
                    required
                    error={fieldError('dob')}
                    hint="You must be between 18 and 70 years old."
                  >
                    <input
                      type="date"
                      id="dob"
                      className={styles['form-input']}
                      value={form.dob}
                      max={todayIso()}
                      disabled={submitting}
                      aria-invalid={fieldError('dob') ? 'true' : undefined}
                      aria-describedby="dob-error"
                      onChange={(e) => setValue('dob', e.target.value)}
                      onBlur={() => markTouched('dob')}
                    />
                  </Field>
                  <Field id="gender" label="Gender" hint="Optional">
                    <select
                      id="gender"
                      className={styles['form-select']}
                      value={form.gender}
                      disabled={submitting}
                      onChange={(e) => setValue('gender', e.target.value)}
                    >
                      <option value="">Prefer not to say</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </Field>
                </div>
              </section>

              {/* 2. Educational qualification */}
              <section className={styles['form-section']} id="section-education">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>2</span> Educational qualification
                </h3>
                <p className={styles['section-desc']}>
                  Select from the supported agricultural programmes. A free-text degree is not
                  accepted.
                </p>
                <div className={styles['form-grid']}>
                  <Field
                    id="degreeLevel"
                    label="Degree level"
                    required
                    error={fieldError('degreeLevel')}
                  >
                    <select
                      id="degreeLevel"
                      className={styles['form-select']}
                      value={form.degreeLevel}
                      disabled={submitting}
                      aria-invalid={fieldError('degreeLevel') ? 'true' : undefined}
                      onChange={(e) => {
                        setValue('degreeLevel', e.target.value);
                        setForm((prev) => ({ ...prev, program: '', specialization: '' }));
                      }}
                      onBlur={() => markTouched('degreeLevel')}
                    >
                      <option value="">Select a level…</option>
                      {DEGREE_LEVELS.map((level) => (
                        <option key={level.value} value={level.value}>{level.label}</option>
                      ))}
                    </select>
                  </Field>

                  <Field
                    id="program"
                    label="Programme"
                    required
                    error={fieldError('program')}
                    hint={
                      form.degreeLevel && !programmes.length
                        ? 'Loading programmes…'
                        : undefined
                    }
                  >
                    <select
                      id="program"
                      className={styles['form-select']}
                      value={form.program}
                      disabled={submitting || !form.degreeLevel}
                      aria-invalid={fieldError('program') ? 'true' : undefined}
                      onChange={(e) => {
                        setValue('program', e.target.value);
                        setForm((prev) => ({ ...prev, specialization: '' }));
                      }}
                      onBlur={() => markTouched('program')}
                    >
                      <option value="">
                        {form.degreeLevel ? 'Select your programme…' : 'Choose a level first'}
                      </option>
                      {programmes.map((degree) => (
                        <option key={degree.program} value={degree.program}>{degree.program}</option>
                      ))}
                    </select>
                  </Field>

                  <Field
                    id="specialization"
                    label="Specialization"
                    required={needsSpecialization}
                    error={fieldError('specialization')}
                    hint={
                      needsSpecialization
                        ? 'Required for postgraduate and doctoral qualifications.'
                        : 'Optional for this level.'
                    }
                  >
                    {specializations.length ? (
                      <select
                        id="specialization"
                        className={styles['form-select']}
                        value={form.specialization}
                        disabled={submitting}
                        aria-invalid={fieldError('specialization') ? 'true' : undefined}
                        onChange={(e) => setValue('specialization', e.target.value)}
                        onBlur={() => markTouched('specialization')}
                      >
                        <option value="">Select a specialization…</option>
                        {specializations.map((spec) => (
                          <option key={spec} value={spec}>{spec}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        id="specialization"
                        className={styles['form-input']}
                        value={form.specialization}
                        disabled={submitting}
                        placeholder="e.g. Agronomy"
                        aria-invalid={fieldError('specialization') ? 'true' : undefined}
                        onChange={(e) => setValue('specialization', e.target.value)}
                        onBlur={() => markTouched('specialization')}
                      />
                    )}
                  </Field>

                  <Field
                    id="graduationYear"
                    label="Graduation year"
                    required
                    error={fieldError('graduationYear')}
                  >
                    <input
                      type="number"
                      id="graduationYear"
                      className={styles['form-input']}
                      value={form.graduationYear}
                      min={1950}
                      max={new Date().getFullYear()}
                      disabled={submitting}
                      placeholder="e.g. 2018"
                      aria-invalid={fieldError('graduationYear') ? 'true' : undefined}
                      onChange={(e) => setValue('graduationYear', e.target.value)}
                      onBlur={() => markTouched('graduationYear')}
                    />
                  </Field>
                </div>
              </section>

              {/* 3. Institution details */}
              <section className={styles['form-section']} id="section-institution">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>3</span> Institution details
                </h3>
                <p className={styles['section-desc']}>
                  Search the supported university list. If your institution is absent, mark it
                  as not listed and it will be flagged for manual review.
                </p>
                <div className={styles['form-grid']}>
                  <Field
                    id="institution"
                    label="Institution / University"
                    required
                    error={fieldError('institutionName')}
                  >
                    <InstitutionAutocomplete
                      value={{
                        institutionId: form.institutionId,
                        institutionName: form.institutionName,
                      }}
                      state={form.institutionState}
                      disabled={submitting}
                      invalid={Boolean(fieldError('institutionName'))}
                      describedBy="institution-error"
                      onChange={({ institutionId, institutionName }) =>
                        setForm((prev) => ({ ...prev, institutionId, institutionName }))
                      }
                      onStateChange={(state) =>
                        setForm((prev) => ({ ...prev, institutionState: state }))
                      }
                    />
                  </Field>

                  <Field
                    id="institutionState"
                    label="State / Union Territory"
                    required
                    error={fieldError('institutionState')}
                  >
                    <select
                      id="institutionState"
                      className={styles['form-select']}
                      value={form.institutionState}
                      disabled={submitting}
                      aria-invalid={fieldError('institutionState') ? 'true' : undefined}
                      onChange={(e) => setValue('institutionState', e.target.value)}
                      onBlur={() => markTouched('institutionState')}
                    >
                      <option value="">Select a state…</option>
                      {states.map((state) => (
                        <option key={state} value={state}>{state}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              </section>

              {/* 4. Farm / service location */}
              <section className={styles['form-section']} id="section-location">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>4</span> Farm / service location
                </h3>
                <p className={styles['section-desc']}>
                  Farmers within {workplace?.maxRadiusKm ?? 15} km of this point can find you
                  once your verification is approved. Your live position is never shared —
                  only the distance and locality are shown to farmers.
                </p>
                {workplace?.locationComplete ? (
                  <p className={styles['field-hint']}>
                    ✓ Location saved
                    {workplace.source === 'GPS' ? ' from GPS' : ' manually'}
                    {workplace.accuracyM !== null && workplace.accuracyM !== undefined
                      ? ` · ±${Math.round(workplace.accuracyM)} m`
                      : ''}
                    {workplace.setAt
                      ? ` · ${new Date(workplace.setAt).toLocaleString()}`
                      : ''}
                    .
                  </p>
                ) : null}
                {fieldError('workplace') ? (
                  <p className={styles['field-error']} role="alert">
                    {fieldError('workplace')}
                  </p>
                ) : null}
                <WorkplaceLocationForm
                  initial={workplace}
                  onSave={saveWorkplace}
                  onSaved={handleLocationSaved}
                  saveLabel={
                    workplace?.locationComplete
                      ? 'Update farm/service location'
                      : 'Save farm/service location'
                  }
                  accent="#7C3AED"
                  idPrefix="verification-workplace"
                  intro="Use My Location, click the map, or type the coordinates. Nothing is saved until you confirm the point and press save."
                />
              </section>

              {/* 5. Professional experience */}
              <section className={styles['form-section']} id="section-experience">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>5</span> Professional experience
                  <span className={styles['optional-tag']}>optional</span>
                </h3>
                <p className={styles['section-desc']}>
                  Experience is a whole number of years and cannot exceed the time since you
                  graduated.
                </p>
                <div className={styles['form-grid']}>
                  <Field
                    id="experienceYears"
                    label="Years of experience"
                    error={fieldError('experienceYears')}
                  >
                    <input
                      type="number"
                      id="experienceYears"
                      className={styles['form-input']}
                      value={form.experienceYears}
                      min={0}
                      max={50}
                      step={1}
                      disabled={submitting}
                      placeholder="0"
                      aria-invalid={fieldError('experienceYears') ? 'true' : undefined}
                      onChange={(e) => setValue('experienceYears', e.target.value)}
                      onBlur={() => markTouched('experienceYears')}
                    />
                  </Field>
                  <Field
                    id="experienceEmployer"
                    label="Most recent employer"
                    required={Number(form.experienceYears) > 0}
                    error={fieldError('experienceEmployer')}
                  >
                    <input
                      type="text"
                      id="experienceEmployer"
                      className={styles['form-input']}
                      value={form.experienceEmployer}
                      disabled={submitting}
                      placeholder="e.g. AgriCorp Pvt Ltd"
                      aria-invalid={fieldError('experienceEmployer') ? 'true' : undefined}
                      onChange={(e) => setValue('experienceEmployer', e.target.value)}
                      onBlur={() => markTouched('experienceEmployer')}
                    />
                  </Field>
                  <Field
                    id="experienceStartDate"
                    label="Employment start date"
                    required={Number(form.experienceYears) > 0}
                    error={fieldError('experienceStartDate')}
                  >
                    <input
                      type="date"
                      id="experienceStartDate"
                      className={styles['form-input']}
                      value={form.experienceStartDate}
                      max={todayIso()}
                      disabled={submitting}
                      aria-invalid={fieldError('experienceStartDate') ? 'true' : undefined}
                      onChange={(e) => setValue('experienceStartDate', e.target.value)}
                      onBlur={() => markTouched('experienceStartDate')}
                    />
                  </Field>
                  <Field id="skills" label="Key skills" hint="Optional">
                    <input
                      type="text"
                      id="skills"
                      className={styles['form-input']}
                      value={form.skills}
                      disabled={submitting}
                      placeholder="e.g. Pest management, drip irrigation"
                      onChange={(e) => setValue('skills', e.target.value)}
                    />
                  </Field>
                </div>
              </section>

              {/* 5. CCA certification */}
              <section className={styles['form-section']} id="section-certification">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>6</span> CCA certification
                </h3>
                <p className={styles['section-desc']}>
                  A valid Certified Crop Advisor certification is mandatory. An expired
                  certification cannot be approved.
                </p>
                {fieldError('certifications') ? (
                  <p className={styles['field-error']} role="alert">{fieldError('certifications')}</p>
                ) : null}

                {form.certifications.map((cert, index) => (
                  <div key={index} className={styles['cert-card-item']}>
                    <div className={styles['cert-card-top']}>
                      <div className={styles['cert-tag-group']}>
                        <span className={styles['cert-badge-pill']}>📜 Certification #{index + 1}</span>
                      </div>
                      {form.certifications.length > 1 ? (
                        <button
                          type="button"
                          className={styles['btn-remove-cert']}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              certifications: prev.certifications.filter((_, i) => i !== index),
                            }))
                          }
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>

                    <div className={styles['form-grid']}>
                      <Field id={`cert-type-${index}`} label="Certification type" required>
                        <select
                          id={`cert-type-${index}`}
                          className={styles['form-select']}
                          value={cert.type}
                          disabled={submitting}
                          onChange={(e) => setCertification(index, { type: e.target.value })}
                        >
                          {CERTIFICATION_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        id={`cert-issuer-${index}`}
                        label="Issuing authority"
                        required
                        error={fieldError(`cert.${index}.issuer`)}
                      >
                        <input
                          type="text"
                          id={`cert-issuer-${index}`}
                          className={styles['form-input']}
                          value={cert.issuer}
                          disabled={submitting}
                          placeholder="e.g. American Society of Agronomy"
                          aria-invalid={fieldError(`cert.${index}.issuer`) ? 'true' : undefined}
                          onChange={(e) => setCertification(index, { issuer: e.target.value })}
                          onBlur={() => markTouched(`cert.${index}.issuer`)}
                        />
                      </Field>
                      <Field
                        id={`cert-issue-${index}`}
                        label="Issue date"
                        required
                        error={fieldError(`cert.${index}.issueDate`)}
                      >
                        <input
                          type="date"
                          id={`cert-issue-${index}`}
                          className={styles['form-input']}
                          value={cert.issueDate}
                          max={todayIso()}
                          disabled={submitting}
                          aria-invalid={fieldError(`cert.${index}.issueDate`) ? 'true' : undefined}
                          onChange={(e) => setCertification(index, { issueDate: e.target.value })}
                          onBlur={() => markTouched(`cert.${index}.issueDate`)}
                        />
                      </Field>
                      <Field
                        id={`cert-expiry-${index}`}
                        label="Expiry date"
                        hint="Optional"
                        error={fieldError(`cert.${index}.expiryDate`)}
                      >
                        <input
                          type="date"
                          id={`cert-expiry-${index}`}
                          className={styles['form-input']}
                          value={cert.expiryDate}
                          disabled={submitting}
                          aria-invalid={fieldError(`cert.${index}.expiryDate`) ? 'true' : undefined}
                          onChange={(e) => setCertification(index, { expiryDate: e.target.value })}
                          onBlur={() => markTouched(`cert.${index}.expiryDate`)}
                        />
                      </Field>
                    </div>
                  </div>
                ))}

                <div className={styles['add-cert-action-bar']}>
                  <button
                    type="button"
                    className={styles['btn-add-cert']}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        certifications: [...prev.certifications, EMPTY_CERTIFICATION()],
                      }))
                    }
                    disabled={submitting || form.certifications.length >= 5}
                  >
                    + Add another certification
                  </button>
                </div>
              </section>

              {/* 6. Government identity */}
              <section className={styles['form-section']} id="section-identity">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>7</span> Government identity
                </h3>
                <p className={styles['section-desc']}>
                  Only the last four characters of your ID number are stored. The full number
                  never reaches the application record.
                </p>
                <div className={styles['form-grid']}>
                  <Field id="governmentIdType" label="ID type" required>
                    <select
                      id="governmentIdType"
                      className={styles['form-select']}
                      value={form.governmentIdType}
                      disabled={submitting}
                      onChange={(e) => setValue('governmentIdType', e.target.value)}
                    >
                      {GOVERNMENT_ID_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>{type.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    id="governmentIdNumber"
                    label="ID number"
                    required
                    error={fieldError('governmentIdNumber')}
                    hint="Stored masked; used only for duplicate detection."
                  >
                    <input
                      type="text"
                      id="governmentIdNumber"
                      className={styles['form-input']}
                      value={form.governmentIdNumber}
                      disabled={submitting}
                      autoComplete="off"
                      placeholder="e.g. 2345 6789 0123"
                      aria-invalid={fieldError('governmentIdNumber') ? 'true' : undefined}
                      onChange={(e) => setValue('governmentIdNumber', e.target.value)}
                      onBlur={() => markTouched('governmentIdNumber')}
                    />
                  </Field>
                </div>
              </section>

              {/* 7-9. Documents */}
              <section className={styles['form-section']} id="section-documents">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>8-10</span> Identity photographs and
                  supporting documents
                </h3>
                <p className={styles['section-desc']}>
                  PDF, PNG or JPEG. Maximum {formatBytes(5 * 1024 * 1024)} per document, up to{' '}
                  {MAX_DOCUMENTS} documents. The passport photograph must be at least
                  600×600px and no larger than {formatBytes(2 * 1024 * 1024)}.
                </p>

                <div className={styles['doc-upload-controls']}>
                  <div className={styles['form-group']}>
                    <label htmlFor="docType">Document type</label>
                    <select
                      id="docType"
                      className={styles['form-select']}
                      value={docType}
                      disabled={submitting || docType === 'LIVE_SELFIE'}
                      onChange={(e) => setDocType(e.target.value)}
                    >
                      {DOCUMENT_TYPES.filter((type) => type.value !== 'LIVE_SELFIE').map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}{type.required ? ' *' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="docFile">Choose file</label>
                    <div className={styles['file-input-wrapper']}>
                      <input
                        type="file"
                        id="docFile"
                        ref={fileInputRef}
                        className={styles['file-input']}
                        accept={ACCEPT_ATTR}
                        disabled={submitting || documents.length >= MAX_DOCUMENTS}
                        onChange={handleFileChosen}
                      />
                    </div>
                    {uploads[docType]?.progress > 0 && uploads[docType]?.progress < 100 ? (
                      <div className={styles['upload-progress']}>
                        <div
                          className={styles['upload-progress-bar']}
                          style={{ width: `${uploads[docType].progress}%` }}
                        />
                      </div>
                    ) : null}
                    {uploads[docType]?.error ? (
                      <p className={styles['field-error']} role="alert">{uploads[docType].error}</p>
                    ) : null}
                  </div>
                </div>

                <DocumentChecklist
                  documents={documents}
                  onRemove={handleRemoveDocument}
                  disabled={submitting}
                />
              </section>

              {/* Passport + selfie */}
              <section className={styles['form-section']} id="section-selfie">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>9</span> Live selfie
                </h3>
                <p className={styles['section-desc']}>
                  Your camera is used to capture the selfie now. There is no file-upload
                  fallback for this step.
                </p>
                {presentDocLabel(documents, 'LIVE_SELFIE') ? (
                  <p className={styles['field-hint']}>
                    ✓ Live selfie uploaded ({presentDocLabel(documents, 'LIVE_SELFIE')}).
                  </p>
                ) : null}
                <LiveSelfieCapture
                  disabled={submitting || selfieUploading}
                  onCaptured={handleSelfieCaptured}
                />
                {selfieUploading ? (
                  <p className={styles['field-hint']}>Uploading the selfie…</p>
                ) : null}
                {uploads.LIVE_SELFIE?.error ? (
                  <p className={styles['field-error']} role="alert">{uploads.LIVE_SELFIE.error}</p>
                ) : null}
                {fieldError('doc.LIVE_SELFIE') ? (
                  <p className={styles['field-error']} role="alert">{fieldError('doc.LIVE_SELFIE')}</p>
                ) : null}
              </section>

              {/* 10. Consent */}
              <section className={styles['form-section']} id="section-consent">
                <h3 className={styles['section-title']}>
                  <span className={styles['section-number']}>11</span> Declaration and consent
                </h3>
                <div className={styles['privacy-notice']}>
                  <h4>Privacy notice</h4>
                  <ul>
                    {PRIVACY_NOTICE.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <p className={styles['privacy-version']}>Notice version {PRIVACY_NOTICE_VERSION}</p>
                </div>
                <label className={styles['consent-row']}>
                  <input
                    type="checkbox"
                    checked={form.consent}
                    disabled={submitting}
                    aria-invalid={fieldError('consent') ? 'true' : undefined}
                    onChange={(e) => setValue('consent', e.target.checked)}
                  />
                  <span>{CONSENT_STATEMENT}</span>
                </label>
                {fieldError('consent') ? (
                  <p className={styles['field-error']} role="alert">{fieldError('consent')}</p>
                ) : null}
              </section>

              <div className={styles['form-actions']}>
                <button
                  type="submit"
                  id="submitBtn"
                  className={styles['btn-primary']}
                  disabled={
                    submitting ||
                    selfieUploading ||
                    Object.keys(uploads).some((key) => {
                      const entry = uploads[key];
                      return entry && entry.progress > 0 && entry.progress < 100;
                    })
                  }
                >
                  {submitting
                    ? 'Submitting…'
                    : status === 'INFO_REQUESTED' || status === 'REJECTED'
                      ? 'Update & resubmit verification request'
                      : 'Submit verification request'}
                </button>
                {errorCount > 0 ? (
                  <span className={styles['form-actions-hint']}>
                    {errorCount} field{errorCount === 1 ? '' : 's'} still need attention
                  </span>
                ) : null}
              </div>
            </form>
          </div>
        ) : null}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ children

function Field({ id, label, required, error, hint, children }) {
  return (
    <div className={styles['form-group']}>
      <label htmlFor={id}>
        {label}
        {required ? <span className={styles.required}> *</span> : null}
      </label>
      {children}
      {error ? (
        <p className={styles['field-error']} id={`${id}-error`} role="alert">{error}</p>
      ) : hint ? (
        <p className={styles['field-hint']}>{hint}</p>
      ) : null}
    </div>
  );
}

function DocumentChecklist({ documents, onRemove, disabled }) {
  const required = DOCUMENT_TYPES.filter((d) => d.required);
  const uploadedTypes = new Set(documents.map((d) => d.docType));

  return (
    <>
      <div className={styles['doc-checklist']}>
        {required.map((type) => {
          const present = uploadedTypes.has(type.value);
          return (
            <div
              key={type.value}
              className={`${styles['doc-checklist-item']} ${
                present ? styles['doc-checklist-done'] : ''
              }`}
            >
              <span className={styles['doc-checklist-mark']}>{present ? '✓' : '○'}</span>
              <span>
                <strong>{type.label}</strong>
                <span className={styles['doc-checklist-hint']}>{type.hint}</span>
              </span>
            </div>
          );
        })}
      </div>

      <div className={styles['uploaded-files-list']}>
        {documents.length === 0 ? (
          <p className={styles['no-docs-text']}>
            No documents uploaded yet. Choose a file above to add one.
          </p>
        ) : (
          documents.map((doc) => (
            <div key={doc.id} className={styles['file-item']}>
              <div className={styles['file-info']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <div>
                  <div className={styles['file-name']}>{doc.originalName}</div>
                  <span className={styles['file-badge']}>
                    {documentTypeLabel(doc.docType)} · {formatBytes(doc.sizeBytes)}
                    {doc.width && doc.height ? ` · ${doc.width}×${doc.height}` : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={styles['btn-remove-file']}
                onClick={() => onRemove(doc)}
                disabled={disabled}
                title="Remove"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function ProgressIndicator({ progress, sections }) {
  return (
    <div className={styles['progress-block']}>
      <div className={styles['progress-head']}>
        <span>Application progress</span>
        <strong>{progress.percent}%</strong>
      </div>
      <div className={styles['progress-track']}>
        <div className={styles['progress-fill']} style={{ width: `${progress.percent}%` }} />
      </div>
      <div className={styles['progress-steps']}>
        {sections.map((section) => (
          <span
            key={section.id}
            className={`${styles['progress-step']} ${
              progress.done[section.id] ? styles['progress-step-done'] : ''
            }`}
          >
            {progress.done[section.id] ? '✓' : '○'} {section.title}
          </span>
        ))}
      </div>
    </div>
  );
}

function ReadOnlySummary({ record, documents }) {
  const edu = record?.education || {};
  const exp = record?.experience || {};
  const personal = record?.personal || {};
  const statusLabel = STATUS_LABELS[record?.status] || record?.status;

  return (
    <div id="summaryCard" className={`${styles.card} ${styles['summary-card']}`}>
      <div className={`${styles['card-header']} ${styles['border-bottom']}`}>
        <div className={styles['header-status-row']}>
          <h2>Submitted application</h2>
          <span className={`${styles.badge} ${styles['badge-pending']}`}>
            {statusLabel?.toUpperCase()}
          </span>
        </div>
        <p>
          Your application is with the verification team. This view is read-only while it is
          being reviewed
          {record?.currentSubmissionVersion
            ? ` — submission version ${record.currentSubmissionVersion}`
            : ''}.
          {record?.claimed ? ' A reviewer has picked it up.' : ''}
        </p>
      </div>

      <div className={styles['summary-body']}>
        <div className={styles['summary-block']}>
          <h4>Personal information</h4>
          <div className={styles['info-grid']}>
            <InfoItem label="Date of birth" value={personal.dob} />
            <InfoItem label="Email" value={personal.email} />
            <InfoItem label="Phone" value={personal.phone} />
          </div>
        </div>

        <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
          <h4>Educational background</h4>
          <div className={styles['info-grid']}>
            <InfoItem label="Degree level" value={edu.degreeLevel} />
            <InfoItem label="Programme" value={edu.program} />
            <InfoItem label="Specialization" value={edu.specialization} />
            <InfoItem
              label="Institution"
              value={
                edu.institution
                  ? `${edu.institution}${edu.institutionListed === false ? ' (not listed — flagged for review)' : ''}`
                  : null
              }
            />
            <InfoItem label="State" value={edu.institutionState || edu.state} />
            <InfoItem label="Graduation year" value={edu.graduationYear} />
          </div>
        </div>

        <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
          <h4>Professional experience</h4>
          <div className={styles['info-grid']}>
            <InfoItem label="Years" value={exp.years} />
            <InfoItem label="Employer" value={exp.employer} />
            <InfoItem label="Start date" value={exp.startDate} />
          </div>
        </div>

        <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
          <h4>Documents</h4>
          <div className={styles['sum-docs-list']}>
            {documents.length === 0 ? (
              <p className={styles['no-docs-text']}>No documents on file.</p>
            ) : (
              documents.map((doc) => (
                <div key={doc.id} className={styles['sum-doc-chip']}>
                  <span>{doc.originalName}</span>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>
                    ({documentTypeLabel(doc.docType)})
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoItem({ label, value }) {
  return (
    <div className={styles['info-item']}>
      <span className={styles['info-label']}>{label}:</span>
      <span className={styles['info-value']}>
        {value === null || value === undefined || value === '' ? '—' : value}
      </span>
    </div>
  );
}

// ------------------------------------------------------------------- helpers

function presentDocLabel(documents, docType) {
  const doc = documents.find((d) => d.docType === docType);
  return doc ? doc.originalName : null;
}

function buildBanner(status, record) {
  if (!status || status === 'VERIFIED') return null;
  if (status === 'PENDING_VERIFICATION') {
    return {
      className: styles['banner-pending'],
      title: 'Verification request sent to the Verification Admin',
      message:
        'Your application is queued for review. You will be notified when a reviewer picks it up, and this page updates as the status changes.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 16 14" />
        </>
      ),
    };
  }
  if (status === 'UNDER_REVIEW') {
    return {
      className: styles['banner-pending'],
      title: 'Under review',
      message: 'A reviewer is checking your documents and identity evidence now.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 16 14" />
        </>
      ),
    };
  }
  if (status === 'INFO_REQUESTED') {
    return {
      className: styles['banner-pending'],
      title: 'More information required',
      message:
        'The reviewer needs something else before your application can proceed. Update the sections below and resubmit.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </>
      ),
    };
  }
  if (status === 'REJECTED') {
    return {
      className: styles['banner-rejected'],
      title: 'Verification request rejected',
      message: 'Correct the points below and resubmit your application.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </>
      ),
    };
  }
  if (status === 'SUSPENDED') {
    return {
      className: styles['banner-rejected'],
      title: 'Verification suspended',
      message: record?.suspendedReason || 'Contact support for reinstatement.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="10" y1="9" x2="10" y2="15" />
          <line x1="14" y1="9" x2="14" y2="15" />
        </>
      ),
    };
  }
  if (status === 'EXPIRED') {
    return {
      className: styles['banner-rejected'],
      title: 'Verification expired',
      message: 'Submit a re-verification application to restore supervisor access.',
      icon: (
        <>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 16 14" />
        </>
      ),
    };
  }
  return null;
}

function computeProgress({ form, documents, workplace, needsSpecialization }) {
  const done = {};
  done.personal = Boolean(form.dob);
  done.education = Boolean(form.degreeLevel && form.program);
  done.institution = Boolean(form.institutionName && form.institutionState);
  done.location = Boolean(workplace?.locationComplete);
  done.experience = Boolean(form.experienceYears !== '' && Number(form.experienceYears) >= 0);
  done.certification = form.certifications.some(
    (c) => c.type === 'CCA' && c.issuer && c.issueDate,
  );
  done.identity = Boolean(form.governmentIdNumber && form.governmentIdNumber.length >= 4);
  const types = new Set(documents.map((d) => d.docType));
  done.passport = types.has('PASSPORT_PHOTO');
  done.selfie = types.has('LIVE_SELFIE');
  done.documents = types.has('GOVERNMENT_ID') && types.has('DEGREE_CERTIFICATE') && types.has('CCA_CERTIFICATE');
  done.consent = Boolean(form.consent);

  const keys = Object.keys(done);
  const complete = keys.filter((k) => done[k]).length;
  return { done, percent: Math.round((complete / keys.length) * 100) };
}
