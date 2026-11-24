/**
 * SupervisorVerification — React port of frontend_V0/supervisor-verification/.
 * Supervisor verification portal: documents, qualifications, certifications,
 * experience, submit + status/summary views. Preserves strings, payloads,
 * storage keys, and literal out-of-scope redirects exactly.
 */
import { useEffect, useRef, useState } from 'react';
import { request as apiRequest, upload as apiUpload } from '../../services/apiClient';
import { LANDING_URL, clearSession, getSession, patchSessionUser } from '../../services/storage';
import styles from './SupervisorVerification.module.css';
import { goTo } from '../../services/navigation';

// Documents go through POST /api/upload (5 MB cap, png/jpg/pdf) and are stored
// by URL, so the verification JSON stays far below the 10 MB body limit. Sending
// base64 in the JSON body used to fail with "Internal server error".
const MAX_FILE_SIZE = 5 * 1024 * 1024;

function uploadFile(file) {
  const form = new FormData();
  form.append('file', file);
  return apiUpload('/upload', form);
}

const DOC_TYPE_OPTIONS = [
  { value: 'government_id', label: 'Government-issued ID (Aadhaar / PAN / Passport / Driving License)' },
  { value: 'education', label: 'Educational Certificate / Degree' },
  { value: 'experience', label: 'Experience Certificate (Optional)' },
  { value: 'other', label: 'Additional Organization Document' },
];

const DEFAULT_CERTIFICATIONS = [
  {
    name: 'Certified Crop Advisor (CCA)',
    description: 'Accredited certification covering nutrient management, soil & water management, integrated pest management, and crop production.',
    documentName: '',
    documentUrl: '',
  },
];

function dialogWarning(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.warning === 'function') {
    return window.dialog.warning(message, options);
  }
  return Promise.resolve();
}

function dialogError(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.error === 'function') {
    return window.dialog.error(message, options);
  }
  return Promise.resolve();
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

function hasCcaCertificate(certifications) {
  return certifications.some((cert) =>
    /certified crop advisor|\bcca\b/i.test(cert.name || '') &&
    Boolean(cert.documentName?.trim() && cert.documentUrl?.trim()),
  );
}

export default function SupervisorVerification({ onNavigate }) {
  const [userName] = useState(() => dedupeName(getSession().name || 'Supervisor'));
  const [status, setStatus] = useState(null); // null = unknown yet
  const [record, setRecord] = useState(null);

  const [uploadedDocuments, setUploadedDocuments] = useState([]);
  const [docType, setDocType] = useState('government_id');
  const [certificationsData, setCertificationsData] = useState(DEFAULT_CERTIFICATIONS);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isResubmit, setIsResubmit] = useState(false);

  const [highestQualification, setHighestQualification] = useState('');
  const [institution, setInstitution] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [previousEmployers, setPreviousEmployers] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [skills, setSkills] = useState('');

  const docFileRef = useRef(null);
  const certsContainerRef = useRef(null);
  const focusLastCertRef = useRef(false);

  useEffect(() => {
    if (focusLastCertRef.current) {
      focusLastCertRef.current = false;
      const inputs = certsContainerRef.current?.querySelectorAll('.cert-name-input');
      const last = inputs && inputs[inputs.length - 1];
      if (last) last.focus();
    }
  });

  // Load existing verification status (mirrors checkVerificationStatus)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rec = await apiRequest('/verifications/my-status');
        if (cancelled) return;
        if (rec) {
          if (rec.status) patchSessionUser({ status: rec.status });
          applyStatusView(rec);
        }
      } catch (err) {
        console.log('No existing verification record found yet.');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyStatusView(rec) {
    if (!rec || !rec.status) return;
    setStatus(rec.status);
    setRecord(rec);
    if (rec.status === 'VERIFIED') {
      patchSessionUser({ status: 'VERIFIED' });
      return;
    }
    if (rec.status === 'REJECTED') {
      // Pre-fill form for resubmission
      if (rec.education) {
        setHighestQualification(rec.education.highestQualification || '');
        setInstitution(rec.education.institution || '');
        setFieldOfStudy(rec.education.fieldOfStudy || '');
        setGraduationYear(rec.education.graduationYear || '');
      }
      if (rec.experience) {
        setPreviousEmployers(rec.experience.previousEmployers || '');
        setYearsOfExperience(rec.experience.yearsOfExperience || '');
        setSkills(rec.experience.skills || '');
      }
      if (rec.certifications && Array.isArray(rec.certifications) && rec.certifications.length > 0) {
        setCertificationsData(JSON.parse(JSON.stringify(rec.certifications)));
      } else if (rec.education?.certificationsList) {
        setCertificationsData(JSON.parse(JSON.stringify(rec.education.certificationsList)));
      }
      if (rec.documents && Array.isArray(rec.documents)) {
        setUploadedDocuments([...rec.documents]);
      }
      setIsResubmit(true);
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

  function docTypeLabel(value) {
    return DOC_TYPE_OPTIONS.find((o) => o.value === value)?.label || value;
  }

  async function handleAddDocument() {
    const file = docFileRef.current?.files?.[0];
    if (!file) {
      dialogWarning('Please choose a file to upload.', { title: 'Required' });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      dialogWarning(`The selected file "${file.name}" is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please choose a file smaller than 5MB.`, { title: 'File Too Large' });
      return;
    }
    setUploading(true);
    try {
      const stored = await uploadFile(file);
      setUploadedDocuments((docs) => [...docs, {
        name: file.name,
        type: docType,
        typeLabel: docTypeLabel(docType),
        url: stored.url,
      }]);
      if (docFileRef.current) docFileRef.current.value = '';
    } catch (err) {
      await dialogError(err.message || 'Failed to upload the document. Please try again.', { title: 'Upload Failed' });
    } finally {
      setUploading(false);
    }
  }

  function handleRemoveDocument(index) {
    setUploadedDocuments((docs) => docs.filter((_, i) => i !== index));
  }

  function updateCert(index, patch) {
    setCertificationsData((certs) => certs.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function handleAddCertCard() {
    setCertificationsData((certs) => [...certs, { name: '', description: '', documentName: '', documentUrl: '' }]);
    focusLastCertRef.current = true;
  }

  function handleRemoveCertification(index) {
    setCertificationsData((certs) => certs.filter((_, i) => i !== index));
  }

  function handleRemoveCertDocument(index) {
    updateCert(index, { documentName: '', documentUrl: '' });
  }

  async function handleCertFile(index, file) {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      dialogWarning(`The selected file "${file.name}" is too large. Please choose a file under 5MB.`, { title: 'File Too Large' });
      return;
    }
    setUploading(true);
    try {
      const stored = await uploadFile(file);
      updateCert(index, { documentName: file.name, documentUrl: stored.url });
    } catch (err) {
      await dialogError(err.message || 'Failed to upload the certificate. Please try again.', { title: 'Upload Failed' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!hasCcaCertificate(certificationsData)) {
      dialogWarning('Upload the Certified Crop Advisor (CCA) certificate before submitting your verification request.', { title: 'CCA Certificate Required' });
      return;
    }
    if (uploadedDocuments.length === 0) {
      dialogWarning('Please add at least one verification document (e.g. Government ID or Educational Certificate).', { title: 'Required' });
      return;
    }

    const certNamesList = certificationsData.map((c) => c.name).filter(Boolean).join(', ');

    const education = {
      highestQualification: highestQualification.trim(),
      institution: institution.trim(),
      fieldOfStudy: fieldOfStudy.trim(),
      graduationYear: String(graduationYear).trim(),
      certifications: certNamesList,
      certificationsList: certificationsData,
    };

    const experience = {
      previousEmployers: previousEmployers.trim(),
      yearsOfExperience: yearsOfExperience.trim(),
      skills: skills.trim(),
    };

    const payload = {
      documents: uploadedDocuments,
      certifications: certificationsData,
      education,
      experience,
    };

    setSubmitting(true);
    try {
      // Pass the raw object: apiClient.request() stringifies the body exactly
      // once (pre-stringifying here double-encoded it and the API rejected it).
      await apiRequest('/verifications/submit', {
        method: 'POST',
        body: payload,
      });
      patchSessionUser({ status: 'PENDING_VERIFICATION' });
      applyStatusView({
        status: 'PENDING_VERIFICATION',
        documents: uploadedDocuments,
        certifications: certificationsData,
        education,
        experience,
      });
    } catch (err) {
      console.error('Verification submission failed:', err);
      await dialogError(err.message || 'Failed to submit verification request. Please try again.', { title: 'Error' });
      setSubmitting(false);
    }
  }

  const showBanner = status === 'VERIFIED' || status === 'PENDING_VERIFICATION' || status === 'REJECTED';
  const bannerClass = status === 'VERIFIED' ? styles['banner-verified'] : status === 'REJECTED' ? styles['banner-rejected'] : styles['banner-pending'];
  const bannerTitle = status === 'VERIFIED'
    ? 'Verification Approved'
    : status === 'REJECTED'
      ? 'Verification Request Rejected'
      : 'Verification Request Submitted';
  const bannerMessage = status === 'VERIFIED'
    ? 'Your supervisor account has been verified. You now have full access to supervisor tools.'
    : status === 'REJECTED'
      ? (record?.rejectionReason || 'Your verification request was rejected. Please review the details, update your documents, and resubmit.')
      : 'Your verification request has been submitted successfully. Our team will review your documents. You will be notified once your account has been verified.';

  const showVerifiedCard = status === 'VERIFIED';
  const showForm = !status || status === 'REJECTED';
  const showSummary = status === 'PENDING_VERIFICATION';

  const certsList = record?.certifications || record?.education?.certificationsList || [];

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
            <p style={{ margin: '2px 0 0 0', fontSize: 13, color: '#64748B' }}>Supervisor Verification Portal</p>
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
        <div id="statusBanner" className={`${styles['status-banner']} ${bannerClass}`} style={{ display: showBanner ? 'flex' : 'none' }}>
          <div className={styles['banner-icon']}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 16 14" /></svg>
          </div>
          <div className={styles['banner-text']}>
            <h3 id="bannerTitle">{bannerTitle}</h3>
            <p id="bannerMessage">{bannerMessage}</p>
          </div>
        </div>

        <div id="verifiedCard" className={`${styles.card} ${styles['verified-card']}`} style={{ display: showVerifiedCard ? 'block' : 'none' }}>
          <div className={styles['verified-icon']}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
          </div>
          <h2>Account Verified!</h2>
          <p>Congratulations, your supervisor account has been officially verified by our team. You now have full access to the Supervisor Operations Dashboard.</p>
          <button id="goToDashboardBtn" className={styles['btn-primary']} onClick={handleGoToDashboard}>Proceed to Supervisor Dashboard</button>
        </div>

        <div id="formCard" className={`${styles.card} ${styles['form-card']}`} style={{ display: showForm ? 'block' : 'none' }}>
          <div className={styles['card-header']}>
            <h2>Supervisor Verification & Documentation</h2>
            <p>Please complete your profile details and upload the required verification documents, including your Certified Crop Advisor (CCA) certificate, to request supervisor access.</p>
          </div>

          <form id="verificationForm" onSubmit={handleSubmit}>
            <div className={styles['form-section']}>
              <h3 className={styles['section-title']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                1. Verification Documents
              </h3>
              <p className={styles['section-desc']}>Upload supporting documents (Government ID, Educational Certificates, Experience Certificates, or additional organizational documents). PDF, PNG or JPG, up to 5MB per file.</p>

              <div className={styles['doc-upload-controls']}>
                <div className={styles['form-group']}>
                  <label htmlFor="docType">Document Type <span className={styles.required}>*</span></label>
                  <select id="docType" className={styles['form-select']} value={docType} onChange={(e) => setDocType(e.target.value)}>
                    {DOC_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="docFile">Choose File <span className={styles.required}>*</span></label>
                  <div className={styles['file-input-wrapper']}>
                    <input type="file" id="docFile" ref={docFileRef} className={styles['file-input']} accept=".pdf,.png,.jpg,.jpeg" />
                    <button type="button" id="addDocBtn" className={styles['btn-secondary']} onClick={handleAddDocument} disabled={uploading}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                      {uploading ? 'Uploading...' : 'Add Document'}
                    </button>
                  </div>
                </div>
              </div>

              <div id="uploadedFilesContainer" className={styles['uploaded-files-list']}>
                {uploadedDocuments.length === 0 ? (
                  <p className={styles['no-docs-text']}>No documents added yet. Select a file above and click &quot;Add Document&quot;.</p>
                ) : uploadedDocuments.map((doc, idx) => (
                  <div key={`${doc.name}-${idx}`} className={styles['file-item']}>
                    <div className={styles['file-info']}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      <div>
                        <div className={styles['file-name']}>{doc.name}</div>
                        <span className={styles['file-badge']}>{doc.typeLabel || doc.type}</span>
                      </div>
                    </div>
                    <button type="button" className={styles['btn-remove-file']} onClick={() => handleRemoveDocument(idx)} title="Remove">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles['form-section']}>
              <h3 className={styles['section-title']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></svg>
                2. Educational Qualifications
              </h3>

              <div className={styles['form-grid']}>
                <div className={styles['form-group']}>
                  <label htmlFor="highestQualification">Highest Qualification <span className={styles.required}>*</span></label>
                  <input type="text" id="highestQualification" className={styles['form-input']} placeholder="e.g. B.Sc in Agriculture, M.Sc, Diploma" required value={highestQualification} onChange={(e) => setHighestQualification(e.target.value)} />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="institution">Institution / University <span className={styles.required}>*</span></label>
                  <input type="text" id="institution" className={styles['form-input']} placeholder="e.g. Punjab Agricultural University" required value={institution} onChange={(e) => setInstitution(e.target.value)} />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="fieldOfStudy">Field of Study <span className={styles.required}>*</span></label>
                  <input type="text" id="fieldOfStudy" className={styles['form-input']} placeholder="e.g. Agronomy, Horticulture, Soil Science" required value={fieldOfStudy} onChange={(e) => setFieldOfStudy(e.target.value)} />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="graduationYear">Graduation Year <span className={styles.required}>*</span></label>
                  <input type="number" id="graduationYear" className={styles['form-input']} min="1950" max="2030" placeholder="e.g. 2020" required value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} />
                </div>
              </div>

              <div className={`${styles['certifications-section-wrap']} ${styles['margin-top']}`}>
                <div className={styles['cert-section-header']}>
                  <div>
                    <h4 className={styles['cert-subheading']}>Relevant Certifications</h4>
                    <p className={styles['cert-subdesc']}>Add professional certifications, agricultural licenses, or specialized credentials. Describe what each certificate represents and attach its supporting document.</p>
                  </div>
                </div>

                <div id="certificationsContainer" ref={certsContainerRef} className={styles['certifications-cards-stack']}>
                  {certificationsData.length === 0 ? (
                    <div style={{ background: '#FFFFFF', border: '1.5px dashed #E2E8F0', borderRadius: 10, padding: 18, textAlign: 'center', color: '#64748B', fontSize: 13.5 }}>
                      No certifications added yet. Click <strong>&quot;+ Add Another Certification&quot;</strong> below to attach your certificates.
                    </div>
                  ) : certificationsData.map((cert, idx) => (
                    <div key={idx} className={styles['cert-card-item']}>
                      <div className={styles['cert-card-top']}>
                        <div className={styles['cert-tag-group']}>
                          <span className={styles['cert-badge-pill']}>📜 Certificate #{idx + 1}</span>
                          <span className={styles['cert-card-title-preview']}>{cert.name || 'New Certification'}</span>
                        </div>
                        <button type="button" className={styles['btn-remove-cert']} onClick={() => handleRemoveCertification(idx)} title="Remove this certificate">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                          <span>Remove</span>
                        </button>
                      </div>

                      <div className={styles['form-group']} style={{ marginBottom: 12 }}>
                        <label className={styles['info-label']} style={{ fontWeight: 600, color: '#1E293B', marginBottom: 4, display: 'block' }}>
                          Certification Name / Type <span className={styles.required}>*</span>
                        </label>
                        <input type="text" className={`${styles['form-input']} cert-name-input`} placeholder="e.g. Certified Crop Advisor, Organic Agriculture Specialist" value={cert.name || ''} onChange={(e) => updateCert(idx, { name: e.target.value })} />
                      </div>

                      <div className={styles['form-group']} style={{ marginBottom: 12 }}>
                        <label className={styles['info-label']} style={{ fontWeight: 600, color: '#1E293B', marginBottom: 4, display: 'block' }}>
                          Explain the Certificate / What it represents <span className={styles.required}>*</span>
                        </label>
                        <textarea className={`${styles['cert-field-textarea']} cert-desc-textarea`} rows="2" placeholder="Explain what this certification represents, issuing authority, skills verified, or specialization details..." value={cert.description || ''} onChange={(e) => updateCert(idx, { description: e.target.value })} />
                      </div>

                      <div className={styles['cert-upload-box']}>
                        <div className={styles['cert-file-header']}>
                          <span className={styles['cert-file-label']}>
                            Upload Certificate Document / PDF
                            {(/certified crop advisor|\bcca\b/i.test(cert.name || '')) && <span className={styles.required}> *</span>}
                          </span>
                          {cert.documentUrl && (
                            <a href={cert.documentUrl} target="_blank" rel="noreferrer" className={styles['sum-cert-doc-link']} style={{ padding: '2px 8px', fontSize: 11.5 }}>
                              📄 View Attached Document
                            </a>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <input type="file" className={`${styles['file-input']} cert-file-input`} accept=".pdf,.png,.jpg,.jpeg" style={{ flex: 1, minWidth: 200 }} onChange={(e) => handleCertFile(idx, e.target.files[0])} />
                          {cert.documentName ? (
                            <div className={styles['cert-file-attached']}>
                              <span>📎 <strong>{cert.documentName}</strong></span>
                              <button type="button" className={styles['btn-remove-file']} onClick={() => handleRemoveCertDocument(idx)} title="Remove attached document" style={{ marginLeft: 8 }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                              </button>
                            </div>
                          ) : <span style={{ fontSize: 12, color: '#64748B' }}>No document attached yet</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles['add-cert-action-bar']}>
                  <button type="button" id="btnAddCertCard" className={styles['btn-add-cert']} onClick={handleAddCertCard}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    <span>+ Add Another Certification</span>
                  </button>
                </div>
              </div>
            </div>

            <div className={styles['form-section']}>
              <h3 className={styles['section-title']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                3. Professional Experience (Optional)
              </h3>

              <div className={styles['form-grid']}>
                <div className={styles['form-group']}>
                  <label htmlFor="previousEmployers">Previous Employer(s)</label>
                  <input type="text" id="previousEmployers" className={styles['form-input']} placeholder="e.g. AgriCorp Pvt Ltd, Department of Agriculture" value={previousEmployers} onChange={(e) => setPreviousEmployers(e.target.value)} />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="yearsOfExperience">Years of Experience</label>
                  <input type="text" id="yearsOfExperience" className={styles['form-input']} placeholder="e.g. 5 Years" value={yearsOfExperience} onChange={(e) => setYearsOfExperience(e.target.value)} />
                </div>
              </div>

              <div className={`${styles['form-group']} ${styles['margin-top']}`}>
                <label htmlFor="skills">Key Skills / Specialization</label>
                <input type="text" id="skills" className={styles['form-input']} placeholder="e.g. Pest Management, Drip Irrigation Systems, Crop Yield Analysis" value={skills} onChange={(e) => setSkills(e.target.value)} />
              </div>
            </div>

            <div className={styles['form-actions']}>
              {submitting ? (
                <button type="submit" id="submitBtn" className={styles['btn-primary']} disabled>Submitting...</button>
              ) : isResubmit ? (
                <button type="submit" id="submitBtn" className={styles['btn-primary']} disabled={uploading}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" /></svg>
                  Update & Resubmit Verification Request
                </button>
              ) : (
                <button type="submit" id="submitBtn" className={styles['btn-primary']} disabled={uploading}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                  Submit Verification Request
                </button>
              )}
            </div>
          </form>
        </div>

        <div id="summaryCard" className={`${styles.card} ${styles['summary-card']}`} style={{ display: showSummary ? 'block' : 'none' }}>
          <div className={`${styles['card-header']} ${styles['border-bottom']}`}>
            <div className={styles['header-status-row']}>
              <h2>Submitted Verification Records</h2>
              <span className={`${styles.badge} ${styles['badge-pending']}`}>PENDING VERIFICATION</span>
            </div>
            <p>Here is a summary of the credentials and documents currently under review by administrators.</p>
          </div>

          <div className={styles['summary-body']}>
            <div className={styles['summary-block']}>
              <h4>Educational Background</h4>
              <div className={styles['info-grid']}>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Highest Qualification:</span>
                  <span id="sumQualification" className={styles['info-value']}>{record?.education?.highestQualification || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Institution:</span>
                  <span id="sumInstitution" className={styles['info-value']}>{record?.education?.institution || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Field of Study:</span>
                  <span id="sumField" className={styles['info-value']}>{record?.education?.fieldOfStudy || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Graduation Year:</span>
                  <span id="sumGradYear" className={styles['info-value']}>{record?.education?.graduationYear || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Certifications:</span>
                  <span id="sumCerts" className={styles['info-value']}>{record?.education?.certifications || '—'}</span>
                </div>
              </div>
            </div>

            <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
              <h4>Professional Experience</h4>
              <div className={styles['info-grid']}>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Previous Employer(s):</span>
                  <span id="sumEmployers" className={styles['info-value']}>{record?.experience?.previousEmployers || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Years of Experience:</span>
                  <span id="sumExpYears" className={styles['info-value']}>{record?.experience?.yearsOfExperience || '—'}</span>
                </div>
                <div className={styles['info-item']}>
                  <span className={styles['info-label']}>Skills & Specialization:</span>
                  <span id="sumSkills" className={styles['info-value']}>{record?.experience?.skills || '—'}</span>
                </div>
              </div>
            </div>

            <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
              <h4>Relevant Certifications & Accreditations</h4>
              <div id="sumCertsCardsContainer" className={styles['sum-certs-cards-grid']}>
                {certsList.length === 0 ? (
                  <p className={styles['no-docs-text']}>No certifications submitted.</p>
                ) : certsList.map((cert, idx) => (
                  <div key={idx} className={styles['sum-cert-card']}>
                    <div className={styles['sum-cert-header']}>
                      <span className={styles['sum-cert-title']}>📜 {cert.name || `Certificate #${idx + 1}`}</span>
                      {cert.documentUrl ? (
                        <a href={cert.documentUrl} target="_blank" rel="noreferrer" className={styles['sum-cert-doc-link']} download={cert.documentName || 'certificate'}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                          <span>View / Download Document</span>
                        </a>
                      ) : <span style={{ fontSize: 11.5, color: '#64748B' }}>No document file</span>}
                    </div>
                    {cert.description
                      ? <p className={styles['sum-cert-desc']}>&quot;{cert.description}&quot;</p>
                      : <p className={styles['sum-cert-desc']} style={{ fontStyle: 'italic', color: '#94a3b8' }}>No description provided</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className={`${styles['summary-block']} ${styles['margin-top']}`}>
              <h4>General Verification Documents</h4>
              <div id="sumDocsList" className={styles['sum-docs-list']}>
                {!record?.documents || record.documents.length === 0 ? (
                  <p className={styles['no-docs-text']}>No documents uploaded.</p>
                ) : record.documents.map((doc, idx) => (
                  <div key={idx} className={styles['sum-doc-chip']}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                    <span>{doc.name}</span>
                    <span style={{ fontSize: 11, opacity: 0.7 }}>({doc.typeLabel || doc.type})</span>
                    {doc.url && <a href={doc.url} target="_blank" rel="noreferrer" style={{ marginLeft: 6, color: '#7C3AED', fontWeight: 600, textDecoration: 'underline' }}>View</a>}
                  </div>
                ))}
              </div>
            </div>

            <div id="resubmitContainer" className={`${styles['margin-top']} ${styles['text-right']}`} style={{ display: 'none' }}>
              <button id="resubmitBtn" className={styles['btn-secondary']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                Update Documents & Resubmit
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
