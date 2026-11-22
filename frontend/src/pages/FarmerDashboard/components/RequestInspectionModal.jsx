import Modal from '../../../components/Modal/Modal';
import { visitRequestLimits } from '../../../utils/dateLimits';

export default function RequestInspectionModal({ active, onClose, onSubmit, submitting = false, error = null }) {
  return (
    <Modal id="requestModal" active={active} onClose={onClose}>
      <div className="request-modal-content">
        <div className="request-modal-header">
          <div className="request-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#266210" strokeWidth="2">
              <path d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16l3.2-2.4a2 2 0 0 1 2.4 0L19 21z" />
            </svg>
          </div>
          <div>
            <h3>Request Inspection</h3>
            <p>Schedule an inspection or request an overview for your farm</p>
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>
        <form id="requestForm" onSubmit={onSubmit}>
          <div className="form-group">
            <label htmlFor="requestType">Request Type</label>
            <div className="select-wrapper">
              <select id="requestType" name="requestType" defaultValue="inspection" required>
                <option value="inspection">🔍 Inspection</option>
                <option value="overview">📋 Overview</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="requestMessage">Message (Optional)</label>
            <textarea
              id="requestMessage"
              name="requestMessage"
              placeholder="Describe what you need..."
              rows="3"
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="preferredDate">Preferred Date</label>
              <input type="date" id="preferredDate" name="preferredDate" {...visitRequestLimits()} />
            </div>
            <div className="form-group">
              <label htmlFor="farmName">Farm Name</label>
              <input type="text" id="farmName" name="farmName" placeholder="Your farm name" />
            </div>
          </div>
          {error ? (
            <p className="request-form-error" role="alert" data-testid="inspection-request-error">
              {error}
            </p>
          ) : null}
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn-confirm"
              data-testid="submit-inspection-request"
              disabled={submitting}
              aria-busy={submitting ? 'true' : 'false'}
            >
              {submitting ? 'Submitting…' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
