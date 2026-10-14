import Modal from '../../../components/Modal/Modal';

export default function LogoutModal({ active, onClose, onConfirm }) {
  return (
    <Modal id="logoutModal" active={active} onClose={onClose}>
      <div className="modal-content">
        <div className="modal-icon">
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </div>
        <h3 className="modal-title">Logout</h3>
        <p className="modal-desc">Are you sure you want to logout from your account?</p>
        <div className="modal-actions">
          <button className="modal-btn modal-btn-cancel" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="modal-btn modal-btn-confirm" type="button" onClick={onConfirm}>
            Logout
          </button>
        </div>
      </div>
    </Modal>
  );
}
