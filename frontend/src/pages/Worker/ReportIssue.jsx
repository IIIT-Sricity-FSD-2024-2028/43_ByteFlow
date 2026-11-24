import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES } from '../../features/issues/api';
import { useReportIssue } from '../../features/issues/hooks';
import { uploadIssueAttachment } from '../../services/endpoints';

export default function ReportIssue({ embedded = false, onDone, onCancel }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  // A task's "Report an issue" link prefills the task reference here.
  const taskId = searchParams.get('taskId');
  const taskTitle = searchParams.get('taskTitle') || '';
  const { submit, submitting, error } = useReportIssue(async (issue) => {
    if (photo) {
      try {
        await uploadIssueAttachment(issue.id, photo);
        showToast('Issue reported with photo');
      } catch (uploadError) {
        showToast(
          `Issue reported, but the photo failed to upload: ${uploadError?.message || 'unknown error'}`,
          'error',
        );
      }
    } else {
      showToast('Issue reported');
    }
    if (onDone) onDone(issue);
    else navigate('/worker/issues');
  });
  const [form, setForm] = useState({
    title: taskTitle ? `Issue with task: ${taskTitle}` : '',
    category: 'equipment',
    priority: 'Medium',
    location: searchParams.get('location') || '',
    description: taskId ? `Task #${taskId}${taskTitle ? ` (${taskTitle})` : ''}: ` : '',
  });
  const [validation, setValidation] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setPhotoError('Choose a PNG or JPEG image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be 5 MB or smaller.');
      return;
    }
    setPhotoError('');
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function clearPhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(null);
    setPhotoPreview('');
    setPhotoError('');
  }

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleCancel() {
    if (onCancel) onCancel();
    else navigate(-1);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.description.trim().length < 20) {
      setValidation('Please describe the issue in at least 20 characters.');
      return;
    }
    setValidation(null);
    try {
      await submit({
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        location: form.location.trim() || undefined,
        description: form.description.trim(),
      });
    } catch (err) {
      showToast(err?.message || 'Could not report the issue', 'error');
    }
  }

  const formCard = (
    <form className={`card${embedded ? ' issue-form-card' : ''}`} onSubmit={handleSubmit}>
      {embedded && (
        <div className="panel-head">
          <h2>Report a new issue</h2>
          <p className="muted">Give your team enough detail so they can act on it quickly.</p>
        </div>
      )}

      {taskId && (
        <div className="task-hold-panel" role="note">
          <strong>This issue is about task #{taskId}{taskTitle ? ` (${taskTitle})` : ''}.</strong>
          The task will be on hold until your farmer resolves the issue and you confirm the fix in My Issues.
        </div>
      )}

      {(validation || error) && <div className="error-banner">{validation || error}</div>}

      <div className="form-group">
        <label htmlFor="title">Title</label>
        <input
          id="title"
          value={form.title}
          onChange={(event) => update('title', event.target.value)}
          placeholder="e.g. Broken irrigation pipe in Field B"
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="category">Category</label>
          <select id="category" value={form.category} onChange={(event) => update('category', event.target.value)}>
            {ISSUE_CATEGORIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="priority">Priority</label>
          <select id="priority" value={form.priority} onChange={(event) => update('priority', event.target.value)}>
            {ISSUE_PRIORITIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="location">Location</label>
        <input
          id="location"
          value={form.location}
          onChange={(event) => update('location', event.target.value)}
          placeholder="Field, equipment or area"
        />
      </div>

      <div className="form-group">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
          placeholder="What happened, when, and what is affected?"
          required
        />
        <p className="form-hint">{form.description.trim().length}/20 characters minimum</p>
      </div>

      <div className="form-group">
        <label htmlFor="issue-photo">Photo (optional)</label>
        <input
          id="issue-photo"
          type="file"
          accept="image/png,image/jpeg"
          capture="environment"
          onChange={handlePhotoChange}
        />
        <p className="form-hint">PNG or JPEG, up to 5 MB.</p>
        {photoError && (
          <p className="form-hint" style={{ color: '#b91c1c' }} role="alert">
            {photoError}
          </p>
        )}
        {photoPreview && (
          <div style={{ marginTop: '10px' }}>
            <img
              src={photoPreview}
              alt="Selected issue photo preview"
              style={{ maxWidth: '220px', borderRadius: '10px', display: 'block' }}
            />
            <button type="button" className="btn-secondary" style={{ marginTop: '8px' }} onClick={clearPhoto}>
              Remove photo
            </button>
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={handleCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit issue'}
        </button>
      </div>
    </form>
  );

  if (embedded) return formCard;

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate(-1)} />
        <h1>Report an Issue</h1>
      </div>
      {formCard}
    </div>
  );
}
