import { useState } from 'react';

// Faithful conversion of frontend/admin3-login (index.html + script.js).
// Legacy loads ../global/global.css for the login card look; like the other
// converted admin logins, those shared styles are reproduced inline.
export default function Admin3Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const errors = [];
    if (!email.trim()) errors.push('Email or phone number is required');
    if (!password.trim()) errors.push('Password is required');
    if (errors.length > 0) {
      setError(errors.join('. '));
      setLoading(false);
      return;
    }

    try {
      // Legacy api.login(): POST /auth/login with email or phone
      const isPhone = /^[0-9]{10,15}$/.test(email.replace(/\s/g, ''));
      const body = { password };
      if (isPhone) body.phone = email.replace(/\s/g, '');
      else body.email = email;

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Login failed. Please check your credentials.');

      const payload = data.data || data;
      const user = payload.user || payload;

      // Legacy script.js: only the Admin3 role may enter
      if (user.role !== 'Admin3') {
        localStorage.clear();
        throw new Error(`Access denied. You are registered as a ${user.role}.`);
      }

      localStorage.setItem('accessToken', payload.accessToken || payload.token || '');
      localStorage.setItem('userId', String(user.id || user.userId || ''));
      localStorage.setItem('userName', user.name || user.userName || 'Admin3');
      localStorage.setItem('userRole', user.role || 'Admin3');

      // Full-page navigation so AuthProvider re-initialises from the stored
      // session; an SPA navigate here left the auth context stale (bounce to
      // /login, or the previous user's identity still in the header).
      window.location.assign('/admin/admin3');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logo}>
            <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="12" fill="#EDE9FE" />
              <path
                d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10"
                stroke="#7C3AED"
                strokeWidth="2.67"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 style={styles.title}>Farm Operations Platform</h1>
          <p style={styles.subtitle}>Sign in as Admin3</p>
        </div>

        <div style={styles.content}>
          <form style={styles.form} onSubmit={handleSubmit}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="email">
                Email or Phone
              </label>
              <input
                type="text"
                id="email"
                style={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email or phone"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label} htmlFor="password">
                Password
              </label>
              <input
                type="password"
                id="password"
                style={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            {error && <div style={styles.error}>{error}</div>}

            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div style={styles.footer}>
            <span style={styles.footerText}>Go back to</span>
            <a href="/" style={styles.backLink}>
              Home
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#F9FAFB',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    background: '#fff',
    borderRadius: 16,
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
    padding: 32,
  },
  header: {
    textAlign: 'center',
    marginBottom: 24,
  },
  logo: {
    display: 'flex',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    color: '#111827',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  content: {
    borderTop: '1px solid #E5E7EB',
    paddingTop: 24,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: '#374151',
  },
  input: {
    padding: '10px 12px',
    border: '1px solid #E5E7EB',
    borderRadius: 8,
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
  },
  button: {
    marginTop: 8,
    padding: '12px 16px',
    background: '#7C3AED',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  error: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: 500,
    padding: '8px 12px',
    background: '#FEF2F2',
    borderRadius: 8,
  },
  footer: {
    marginTop: 20,
    textAlign: 'center',
  },
  footerText: {
    fontSize: 13,
    color: '#6B7280',
  },
  backLink: {
    color: '#15803D',
    fontWeight: 600,
    textDecoration: 'none',
    marginLeft: 6,
  },
};
