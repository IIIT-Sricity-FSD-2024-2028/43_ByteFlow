import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { roleHome } from '../../routes/roles';
import './Login.css';

const DEMO_ACCOUNTS = [
  { label: 'Worker', value: '9876543215 / worker123' },
  { label: 'Farmer', value: 'farmer@farmops.com / farmer123' },
  { label: 'Supervisor', value: 'supervisor@farmops.com / supervisor123' },
  { label: 'Superuser', value: 'superadmin@farmops.com / superadmin123' },
];

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await signIn(identifier.trim(), password);
      // Only honour a stored "return to" target inside THIS role's own home
      // area — a stale path left by another persona's session (e.g. the
      // verification console) must not hijack this login's landing page.
      const home = roleHome(user.role);
      const from = location.state?.from;
      const homeArea = home.split('/').slice(0, 2).join('/'); // '/admin', '/farmer', ...
      const safeFrom = typeof from === 'string' && from.startsWith(homeArea) ? from : home;
      navigate(safeFrom, { replace: true });
    } catch (err) {
      setError(err?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <span className="app-logo">BF</span>
          <h1>FarmOps</h1>
        </div>
        <p className="muted">Sign in with your email address or 10-digit phone number.</p>

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="identifier">Email or phone</label>
          <input
            id="identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="worker@farmops.com or 9876543215"
            autoComplete="username"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" className="btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

        <div className="login-demo">
          <span className="login-demo-title">Demo accounts</span>
          {DEMO_ACCOUNTS.map((account) => (
            <div key={account.label} className="login-demo-row">
              <span>{account.label}</span>
              <code>{account.value}</code>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}
