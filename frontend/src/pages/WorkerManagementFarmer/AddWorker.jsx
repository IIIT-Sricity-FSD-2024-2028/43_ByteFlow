import { useState, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import { inviteWorker } from '../../services/endpoints';
import WorkerLoginCard from './components/WorkerLoginCard';
import './AddWorker.css';

const EMPTY_FORM = {
  name: '',
  phone: '',
  role: 'Worker',
  status: 'active',
  wageRate: '',
};

export default function AddWorker({ onNavigate }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  // Login details of the worker just created ({ name, phone, password }).
  // The backend returns the generated password only once, in the create response.
  const [createdLogin, setCreatedLogin] = useState(null);

  // Invite-existing-worker path (V0 add-new-worker: invite by email/phone).
  const [inviteIdentifier, setInviteIdentifier] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteResult, setInviteResult] = useState(null); // { ok, message }

  const handleInvite = async () => {
    const identifier = inviteIdentifier.trim();
    if (!identifier) {
      setInviteResult({ ok: false, message: "Please enter the worker's email or phone number" });
      return;
    }
    setInviting(true);
    setInviteResult(null);
    try {
      await inviteWorker(identifier);
      setInviteResult({
        ok: true,
        message: 'Invitation sent! The worker will be notified and must accept before being assigned.',
      });
      setInviteIdentifier('');
    } catch (err) {
      setInviteResult({
        ok: false,
        message: err?.message || 'Worker not found. Please verify the email or phone number.',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const nameParts = formData.name.trim().split(/\s+/).filter(Boolean);
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ');

      const workerData = {
        name: formData.name.trim(),
        firstName,
        lastName,
        phone: formData.phone.trim(),
        role: formData.role,
        status: formData.status,
        field: 'Field A',
      };

      const result = await apiClient.createUser(workerData);
      setSuccess(true);

      if (result?.generatedPassword) {
        // Stay on the page so the farmer can note the password for the worker.
        setCreatedLogin({
          name: result.name || workerData.name,
          phone: result.phone || workerData.phone,
          password: result.generatedPassword,
        });
        return;
      }

      setTimeout(() => {
        if (onNavigate) {
          onNavigate('worker-management-farmer');
        } else {
          window.location.href = '../worker-management-farmer/index.html';
        }
      }, 1500);
    } catch (err) {
      const errorMessage = err.message || 'Failed to add worker. Please try again.';
      setError(errorMessage);
      console.error('Add worker error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (onNavigate) {
      onNavigate('worker-management-farmer');
    } else {
      window.location.href = '../worker-management-farmer/index.html';
    }
  };

  const handleAddAnother = () => {
    setCreatedLogin(null);
    setSuccess(false);
    setFormData(EMPTY_FORM);
  };

  return (
    <div className="add-worker-page">
      <header className="page-header">
        <div className="header-left">
          <BackButton onClick={handleBack} />
          <div className="header-title-group">
            <h1 className="page-title">Add Worker</h1>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="form-container">
          <div className="invite-section" data-testid="invite-worker-section">
            <h2 className="section-title">Invite an Existing Worker</h2>
            <p className="invite-hint">
              The worker must accept the invitation before being assigned tasks.
            </p>
            <div className="invite-row">
              <input
                type="text"
                value={inviteIdentifier}
                onChange={(e) => setInviteIdentifier(e.target.value)}
                placeholder="Worker email or phone number"
                disabled={inviting}
              />
              <button type="button" className="btn btn-primary" onClick={handleInvite} disabled={inviting}>
                {inviting ? 'Sending Invitation...' : 'Send Invitation'}
              </button>
            </div>
            {inviteResult && (
              <div className={inviteResult.ok ? 'invite-result-ok' : 'invite-result-err'} role="status">
                <strong>{inviteResult.ok ? 'Invitation sent!' : 'Could not invite worker'}</strong>
                <br />
                <small>{inviteResult.message}</small>
              </div>
            )}
          </div>

          {createdLogin ? (
            <div className="worker-form" data-testid="worker-created">
              <div className="success-message" role="status">
                {createdLogin.name} was added successfully.
              </div>
              <WorkerLoginCard phone={createdLogin.phone} password={createdLogin.password} />
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={handleAddAnother}>
                  Add Another Worker
                </button>
                <button type="button" className="btn btn-primary" onClick={handleBack}>
                  Done
                </button>
              </div>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="worker-form" noValidate>
            <div className="form-section">
              <h2 className="section-title">Worker Information</h2>
              
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="name">Full Name <span className="required">*</span></label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter worker's full name"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="phone">Phone Number <span className="required">*</span></label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Enter 10-digit phone number"
                    required
                    pattern="[0-9]{10}"
                    maxLength={10}
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="role">Role</label>
                  <select
                    id="role"
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  >
                    <option value="Worker">Worker</option>
                    
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="status">Initial Status</label>
                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="on-leave">On Leave</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="wageRate">Daily Wage Rate (₹) <span className="required">*</span></label>
                <input
                  type="number"
                  id="wageRate"
                  name="wageRate"
                  value={formData.wageRate}
                  onChange={handleChange}
                  placeholder="Enter daily wage rate"
                  required
                  min="0"
                  step="0.01"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="success-message" role="status">
                Worker added successfully! Redirecting...
              </div>
            )}

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={isSubmitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Adding...' : 'Add Worker'}
              </button>
            </div>
          </form>
          )}
        </div>
      </main>
    </div>
  );
}