import { useState } from 'react';
import { loginAsRole as apiLogin } from '../../services/endpoints';
import { showToast } from '../../components/feedback/Toast';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

// Faithful port of frontend_V0/admin3-login (index.html 47 lines, script.js 52 lines).
// Original references styles.css which does not exist on disk, so the original
// renders UNSTYLED: plain JSX with original ids/classes/text, no module styles.
export default function Admin3Login({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const id = email.trim();
    const pw = password.trim();

    const errors = [];
    if (!id) errors.push('Email or phone number is required');
    if (!pw) errors.push('Password is required');

    if (errors.length > 0) {
      toast(errors.join('<br>'), 'error');
      return;
    }

    setBusy(true);
    try {
      const result = await apiLogin('Admin3', id, pw);
      const user = result.user || result;
      if (user.role !== 'Admin3') {
        localStorage.clear();
        throw new Error(`Access denied. You are registered as a ${user.role}.`);
      }
      toast('Login successful! Redirecting...', 'success');
      setTimeout(() => {
        // Full-page navigation so the auth context rehydrates with the new role.
        window.location.assign('/admin3/dashboard');
      }, 600);
    } catch (error) {
      console.error('Login failed:', error);
      toast(error.message || 'Login failed. Please check your credentials.', 'error');
      setBusy(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="card-header">
          <div className="logo">
            <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="12" fill="#EDE9FE" />
              <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#7C3AED" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="card-title">Farm Operations Platform</h1>
          <p className="card-subtitle">Sign in as Admin3</p>
        </div>

        <div className="card-content">
          <form className="login-form" id="loginForm" onSubmit={handleSubmit}>
            <div className={`form-group${focused === 'email' ? ' focused' : ''}`}>
              <label htmlFor="email" className="form-label">Email or Phone</label>
              <input type="text" id="email" className="form-input" placeholder="Enter your email or phone" value={email} onChange={(ev) => setEmail(ev.target.value)} onFocus={() => setFocused('email')} onBlur={() => setFocused(null)} />
            </div>

            <div className={`form-group${focused === 'password' ? ' focused' : ''}`}>
              <label htmlFor="password" className="form-label">Password</label>
              <input type="password" id="password" className="form-input" placeholder="Enter your password" value={password} onChange={(ev) => setPassword(ev.target.value)} onFocus={() => setFocused('password')} onBlur={() => setFocused(null)} />
            </div>

            <button type="submit" className="login-button" disabled={busy}>{busy ? 'Signing in...' : 'Login'}</button>
          </form>

          <div className="form-footer">
            <span className="footer-text">Go back to</span>
            <a href="../global/index.html" className="register-link">Home</a>
          </div>
        </div>
      </div>
    </div>
  );
}
