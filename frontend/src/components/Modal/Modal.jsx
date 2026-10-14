import { useEffect } from 'react';
import './Modal.css';

export default function Modal({ id, active, children, onClose, className = '' }) {
  useEffect(() => {
    if (!active) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, onClose]);

  return (
    <div
      className={`modal-overlay ${active ? 'active' : ''} ${className}`}
      id={id}
      role="presentation"
      onMouseDown={onClose}
    >
      <div role="presentation" onMouseDown={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
