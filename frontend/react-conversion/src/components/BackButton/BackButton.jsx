import './BackButton.css';

export default function BackButton({ onClick }) {
  return (
    <button className="btn-back" onClick={onClick} aria-label="Go back">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
    </button>
  );
}
