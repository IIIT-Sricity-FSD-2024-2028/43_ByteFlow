/**
 * WorkerLoginCard — shows a worker's login details (phone + password) once,
 * right after the farmer creates the worker or resets their password.
 * The password is never stored in plain text, so this is the only time the
 * farmer can see it and pass it on to the worker.
 */
import { useState } from 'react';
import './WorkerLoginCard.css';

export default function WorkerLoginCard({ phone, email, password, title = 'Worker login details' }) {
  const [copied, setCopied] = useState(false);

  const loginId = phone || email || '';
  const shareText = `FarmOps worker login\nLogin ID: ${loginId}\nPassword: ${password}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="worker-login-card" role="status">
      <h3 className="wlc-title">{title}</h3>
      <p className="wlc-hint">
        Share these with the worker. They can sign in from <strong>Worker Login</strong> using their phone number.
        This password won't be shown again.
      </p>
      <div className="wlc-row">
        <span className="wlc-label">Login ID</span>
        <code className="wlc-value">{loginId}</code>
      </div>
      <div className="wlc-row">
        <span className="wlc-label">Password</span>
        <code className="wlc-value" data-testid="worker-password">{password}</code>
      </div>
      <button type="button" className="wlc-copy-btn" onClick={handleCopy}>
        {copied ? 'Copied!' : 'Copy login details'}
      </button>
    </div>
  );
}

/** Random password for a worker reset: no look-alike characters (0/O, 1/l/I). */
export function generateWorkerPassword(length = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}
