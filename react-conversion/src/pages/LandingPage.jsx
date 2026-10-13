import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.logo}>
          <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
            <rect width="32" height="32" rx="6" fill="#266210" />
            <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
          </svg>
          <span style={styles.brand}>FarmOps</span>
        </div>
        <nav style={styles.nav}>
          <Link to="/admin-role-select" style={styles.navLink}>Admin Console</Link>
        </nav>
      </header>

      <main style={styles.main}>
        <div style={styles.hero}>
          <h1 style={styles.title}>ByteFlow Admin Console</h1>
          <p style={styles.subtitle}>
            Platform administration for technical, verification, operations, and super admin roles.
          </p>
          <Link to="/admin-role-select" style={styles.primaryBtn}>Enter Admin Console</Link>
        </div>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
    color: '#f8fafc',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 32px',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  brand: {
    fontSize: 20,
    fontWeight: 700,
  },
  nav: {
    display: 'flex',
    gap: 16,
  },
  navLink: {
    color: '#94a3b8',
    textDecoration: 'none',
    fontWeight: 500,
  },
  main: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '32px',
  },
  hero: {
    textAlign: 'center',
    maxWidth: 640,
  },
  title: {
    fontSize: 40,
    fontWeight: 800,
    marginBottom: 16,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    fontSize: 18,
    color: '#94a3b8',
    marginBottom: 24,
    lineHeight: 1.6,
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '12px 24px',
    background: '#266210',
    color: 'white',
    borderRadius: 10,
    fontWeight: 600,
    textDecoration: 'none',
    fontSize: 15,
  },
};
