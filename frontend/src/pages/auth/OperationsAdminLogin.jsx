import { useState } from 'react';

export default function OperationsAdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, requestedRole: 'OperationsAdmin' }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Login failed');
      }

      const data = await res.json();
      const payload = data.data || data;
      const user = payload.user || payload;

      localStorage.setItem('accessToken', payload.accessToken || payload.token || '');
      localStorage.setItem('userId', String(user.id || user.userId || ''));
      localStorage.setItem('userName', user.name || user.userName || 'Operations Admin');
      localStorage.setItem('userRole', user.role || 'OperationsAdmin');

      // Full-page navigation so AuthProvider re-initialises from the stored
      // session; an SPA navigate here left the auth context stale (bounce to
      // /login, or the previous user's identity still in the header).
      window.location.assign('/admin/operations');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logo}>
            <svg viewBox="0 0 56 56" fill="none" width="56" height="56">
              <rect width="56" height="56" rx="12" fill="#4F46E5" />
              <rect x="14" y="14" width="12" height="12" rx="2" fill="white" />
              <rect x="30" y="14" width="12" height="12" rx="2" fill="white" />
              <rect x="14" y="30" width="12" height="12" rx="2" fill="white" />
              <rect x="30" y="30" width="12" height="12" rx="2" fill="white" />
            </svg>
          </div>
          <h1 style={styles.title}>Operations Admin</h1>
          <p style={styles.subtitle}>Sign in to manage operations</p>
        </div>

        <div style={styles.content}>
          <form style={styles.form} onSubmit={handleSubmit}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                style={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@farmops.com"
                required
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label} htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                style={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            {error && <div style={styles.error}>{error}</div>}

            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div style={styles.footer}>
            <span style={styles.footerText}>Go back to</span>
            <a href="/" style={styles.backLink}>Home</a>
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
    background: '#4F46E5',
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
