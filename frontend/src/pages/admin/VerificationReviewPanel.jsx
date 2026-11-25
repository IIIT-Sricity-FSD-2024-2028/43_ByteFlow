/**
 * Identity comparison and per-document review for the admin console.
 *
 * Every document is fetched through the authenticated endpoint as a blob URL,
 * so none of these images is reachable without a reviewer session. Comparison
 * is manual side-by-side review; nothing here is automated face matching.
 */
import { useCallback, useEffect, useState } from 'react';
import { request as apiRequest } from '../../services/apiClient';
import { fetchDocumentObjectUrl, formatBytes } from '../SupervisorVerification/verificationApi';
import './VerificationReviewPanel.css';

const DOC_LABELS = {
  GOVERNMENT_ID: 'Government ID',
  DEGREE_CERTIFICATE: 'Degree certificate',
  CCA_CERTIFICATE: 'CCA certificate',
  PASSPORT_PHOTO: 'Passport photograph',
  LIVE_SELFIE: 'Live selfie',
  EXPERIENCE_CERTIFICATE: 'Experience certificate',
  OTHER: 'Other document',
};

const IDENTITY_TYPES = ['GOVERNMENT_ID', 'PASSPORT_PHOTO', 'LIVE_SELFIE'];

export default function VerificationReviewPanel({ verification, onChanged, readOnly = false }) {
  const [blobUrls, setBlobUrls] = useState({});
  const [loadErrors, setLoadErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [photoMatchesId, setPhotoMatchesId] = useState(
    verification?.latestIdentityCheck?.photoMatchesId ?? null,
  );
  const [identityNotes, setIdentityNotes] = useState(
    verification?.latestIdentityCheck?.notes || '',
  );
  const [reviewerNotes, setReviewerNotes] = useState(verification?.reviewerNotes || '');

  const verificationId = verification?.id;
  const documents = Array.isArray(verification?.documents) ? verification.documents : [];
  const currentVersion = verification?.currentSubmissionVersion;

  const loadDocument = useCallback(
    async (documentId) => {
      if (blobUrls[documentId]) return;
      try {
        const url = await fetchDocumentObjectUrl(verificationId, documentId);
        setBlobUrls((prev) => ({ ...prev, [documentId]: url }));
      } catch (error) {
        setLoadErrors((prev) => ({ ...prev, [documentId]: error.message }));
      }
    },
    [blobUrls, verificationId],
  );

  // Release every blob URL when the panel closes or the application changes.
  useEffect(
    () => () => {
      Object.values(blobUrls).forEach((url) => URL.revokeObjectURL(url));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [verificationId],
  );

  async function act(path, body, successText) {
    setBusy(true);
    setMessage('');
    try {
      await apiRequest(path, { method: 'PATCH', body });
      if (onChanged) await onChanged();
      setMessage(successText || 'Saved.');
      return true;
    } catch (error) {
      setMessage(error.message || 'The action could not be completed.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function reviewDocument(documentId, decision) {
    await act(
      `/verifications/${verificationId}/documents/${documentId}/review`,
      { decision },
      decision === 'VERIFIED' ? 'Document marked valid.' : 'Document marked not valid.',
    );
  }

  async function saveIdentityCheck() {
    if (photoMatchesId === null) {
      setMessage('Record whether the photograph matches the ID.');
      return;
    }
    await act(
      `/verifications/${verificationId}/identity-check`,
      {
        photoMatchesId,
        notes: identityNotes || undefined,
      },
      'Identity comparison recorded.',
    );
  }

  async function saveNotes() {
    await act(
      `/verifications/${verificationId}/notes`,
      { notes: reviewerNotes },
      'Reviewer notes saved.',
    );
  }

  if (!verification) return null;

  const documentsForVersion = documents.filter(
    (doc) =>
      doc.submissionVersion === null ||
      doc.submissionVersion === undefined ||
      doc.submissionVersion === currentVersion,
  );
  const identityDocs = documentsForVersion.filter((doc) =>
    IDENTITY_TYPES.includes(doc.docType),
  );
  const otherDocs = documentsForVersion.filter(
    (doc) => !IDENTITY_TYPES.includes(doc.docType),
  );
  const latestReviewFor = (documentId) =>
    (verification.documentReviews || []).find((review) => review.documentId === documentId);

  return (
    <div className="vrp-wrap">
      <div className="vrp-section">
        <div className="vrp-section-head">
          <h3>Identity comparison</h3>
          <span className="vrp-badge-manual">manual review</span>
        </div>
        <p className="vrp-hint">
          Compare the government ID, the passport photograph and the live selfie. This is a
          visual check by a person — there is no automated face matching or liveness
          detection in this system.
        </p>

        <div className="vrp-compare-row">
          {IDENTITY_TYPES.map((docType) => {
            const doc = identityDocs.find((d) => d.docType === docType);
            return (
              <div key={docType} className="vrp-compare-cell">
                <span className="vrp-compare-label">{DOC_LABELS[docType]}</span>
                {doc ? (
                  blobUrls[doc.id] ? (
                    <img src={blobUrls[doc.id]} alt={DOC_LABELS[docType]} />
                  ) : loadErrors[doc.id] ? (
                    <div className="vrp-doc-error">{loadErrors[doc.id]}</div>
                  ) : (
                    <button
                      type="button"
                      className="vrp-load-btn"
                      onClick={() => loadDocument(doc.id)}
                    >
                      Load {DOC_LABELS[docType]}
                    </button>
                  )
                ) : (
                  <div className="vrp-doc-missing">Not submitted</div>
                )}
                {doc ? (
                  <span className="vrp-compare-meta">
                    {doc.originalName} · {formatBytes(doc.sizeBytes)}
                    {doc.width ? ` · ${doc.width}×${doc.height}` : ''}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="vrp-field-row">
          <label className="vrp-checkbox">
            <input
              type="checkbox"
              checked={photoMatchesId === true}
              disabled={busy || readOnly}
              onChange={(event) => setPhotoMatchesId(event.target.checked)}
            />
            The passport photograph and live selfie match the government ID
          </label>
        </div>
        <div className="vrp-field-row">
          <label htmlFor="vrp-identity-notes">Identity notes</label>
          <textarea
            id="vrp-identity-notes"
            rows={2}
            value={identityNotes}
            disabled={busy || readOnly}
            onChange={(event) => setIdentityNotes(event.target.value)}
            placeholder="e.g. photo age, glasses, name spelling mismatch…"
          />
        </div>
        <button
          type="button"
          className="vrp-btn"
          onClick={saveIdentityCheck}
          disabled={busy || photoMatchesId === null}
        >
          Record identity decision
        </button>
        {verification.latestIdentityCheck ? (
          <p className="vrp-hint">
            Last recorded: {verification.latestIdentityCheck.photoMatchesId ? 'match' : 'no match'}{' '}
            on {new Date(verification.latestIdentityCheck.createdAt).toLocaleString()}
          </p>
        ) : null}
      </div>

      <div className="vrp-section">
        <div className="vrp-section-head">
          <h3>Documents on submission version {currentVersion ?? '—'}</h3>
          <span className="vrp-badge-manual">{documentsForVersion.length} files</span>
        </div>

        {documentsForVersion.length === 0 ? (
          <p className="vrp-doc-missing">No documents attached to this version.</p>
        ) : (
          <div className="vrp-doc-grid">
            {[...identityDocs, ...otherDocs].map((doc) => {
              const review = latestReviewFor(doc.id);
              const isImage = /^image\//.test(doc.mimeType || '');
              return (
                <div key={doc.id} className="vrp-doc-card">
                  <div className="vrp-doc-card-head">
                    <strong>{DOC_LABELS[doc.docType] || doc.docType}</strong>
                    {review ? (
                      <span
                        className={`vrp-decision ${
                          review.decision === 'VERIFIED' ? 'ok' : 'bad'
                        }`}
                      >
                        {review.decision}
                      </span>
                    ) : (
                      <span className="vrp-decision pending">unreviewed</span>
                    )}
                  </div>
                  <div className="vrp-doc-meta">
                    {doc.originalName}
                    <br />
                    {formatBytes(doc.sizeBytes)}
                    {doc.width ? ` · ${doc.width}×${doc.height}` : ''}
                  </div>
                  {isImage ? (
                    blobUrls[doc.id] ? (
                      <img className="vrp-doc-preview" src={blobUrls[doc.id]} alt={doc.originalName} />
                    ) : (
                      <button
                        type="button"
                        className="vrp-load-btn"
                        onClick={() => loadDocument(doc.id)}
                      >
                        Load preview
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      className="vrp-load-btn"
                      onClick={() => loadDocument(doc.id)}
                    >
                      Load PDF
                    </button>
                  )}
                  {blobUrls[doc.id] && !isImage ? (
                    <a
                      className="vrp-open-link"
                      href={blobUrls[doc.id]}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open document
                    </a>
                  ) : null}
                  <div className="vrp-doc-actions">
                    <button
                      type="button"
                      className="vrp-btn-ok"
                      disabled={busy || readOnly}
                      onClick={() => reviewDocument(doc.id, 'VERIFIED')}
                    >
                      Valid
                    </button>
                    <button
                      type="button"
                      className="vrp-btn-bad"
                      disabled={busy || readOnly}
                      onClick={() => reviewDocument(doc.id, 'REJECTED')}
                    >
                      Not valid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="vrp-section">
        <div className="vrp-section-head">
          <h3>Reviewer notes</h3>
        </div>
        <textarea
          rows={3}
          className="vrp-notes"
          value={reviewerNotes}
          disabled={busy || readOnly}
          onChange={(event) => setReviewerNotes(event.target.value)}
          placeholder="Record what you checked. A duplicate-identity flag needs a note here before approval."
        />
        <button type="button" className="vrp-btn" onClick={saveNotes} disabled={busy || readOnly}>
          Save notes
        </button>
      </div>

      {verification.duplicateFlags && verification.duplicateFlags.length > 0 ? (
        <div className="vrp-flag">
          <strong>Duplicate indicators</strong>
          <ul>
            {verification.duplicateFlags.map((flag, index) => (
              <li key={index}>
                {flag.type}: {flag.detail}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message ? <p className="vrp-message">{message}</p> : null}
    </div>
  );
}
