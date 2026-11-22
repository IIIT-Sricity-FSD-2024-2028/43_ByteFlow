import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { useApplyLeave } from '../../features/leaves/hooks';
import { leaveEndLimits, leaveStartLimits } from '../../utils/dateLimits';

const LEAVE_TYPES = ['Sick', 'Casual', 'Emergency', 'Unpaid'];

export default function ApplyLeave() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { submit, submitting, error } = useApplyLeave();
  const [form, setForm] = useState({ leaveType: 'Sick', startDate: '', endDate: '', reason: '' });
  const [validation, setValidation] = useState(null);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.reason.trim().length < 10) {
      setValidation('Please give a reason of at least 10 characters.');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setValidation('Pick a start and end date.');
      return;
    }
    if (form.endDate < form.startDate) {
      setValidation('The end date cannot be before the start date.');
      return;
    }
    setValidation(null);
    try {
      await submit({ userId: user.id, ...form, reason: form.reason.trim() });
      showToast('Leave request submitted');
      navigate('/worker/attendance');
    } catch (err) {
      showToast(err?.message || 'Could not submit the leave request', 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>Apply for Leave</h1>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        {(validation || error) && <div className="error-banner">{validation || error}</div>}

        <div className="form-group">
          <label htmlFor="leaveType">Leave type</label>
          <select id="leaveType" value={form.leaveType} onChange={(event) => update('leaveType', event.target.value)}>
            {LEAVE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="startDate">From</label>
            <input
              id="startDate"
              type="date"
              {...leaveStartLimits()}
              value={form.startDate}
              onChange={(event) => update('startDate', event.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="endDate">To</label>
            <input
              id="endDate"
              type="date"
              {...leaveEndLimits(form.startDate)}
              value={form.endDate}
              onChange={(event) => update('endDate', event.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reason">Reason</label>
          <textarea
            id="reason"
            value={form.reason}
            onChange={(event) => update('reason', event.target.value)}
            placeholder="Explain the reason for your leave (at least 10 characters)"
            required
          />
          <p className="form-hint">{form.reason.trim().length}/10 characters minimum</p>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit request'}
          </button>
        </div>
      </form>
    </div>
  );
}
