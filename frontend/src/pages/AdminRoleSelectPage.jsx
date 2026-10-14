import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const ROLE_LOGIN_MAP = {
  TechnicalAdmin: '/auth/technical-admin-login',
  SupervisorVerificationAdmin: '/auth/verification-admin-login',
  OperationsAdmin: '/auth/operations-admin-login',
  Superuser: '/auth/super-admin-login',
};

export default function AdminRoleSelectPage() {
  const navigate = useNavigate();

  useEffect(() => {
    sessionStorage.removeItem('selectedAdminRole');
    return () => {
      sessionStorage.removeItem('selectedAdminRole');
    };
  }, []);

  function selectRole(role) {
    sessionStorage.setItem('selectedAdminRole', role);
    const loginUrl = ROLE_LOGIN_MAP[role];
    if (loginUrl) {
      navigate(loginUrl);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.logo}>
        <svg viewBox="0 0 56 56" fill="none" width="80" height="80">
          <rect width="56" height="56" rx="12" fill="#DCFCE7" />
          <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <h1 style={styles.title}>Select Admin Role</h1>
      <p style={styles.subtitle}>Choose your administrative role to continue</p>

      <div style={styles.grid}>
        <div style={styles.card} onClick={() => selectRole('TechnicalAdmin')}>
          <div style={{ ...styles.icon, ...styles.iconTechnical }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <div style={styles.name}>Technical Admin</div>
          <div style={styles.desc}>System errors &amp; diagnostics</div>
        </div>

        <div style={styles.card} onClick={() => selectRole('SupervisorVerificationAdmin')}>
          <div style={{ ...styles.icon, ...styles.iconVerification }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 12l2 2 4-4" />
              <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" />
            </svg>
          </div>
          <div style={styles.name}>Verification Admin</div>
          <div style={styles.desc}>Approve supervisors</div>
        </div>

        <div style={styles.card} onClick={() => selectRole('OperationsAdmin')}>
          <div style={{ ...styles.icon, ...styles.iconOperations }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </div>
          <div style={styles.name}>Operations Admin</div>
          <div style={styles.desc}>Manage operations</div>
        </div>

        <div style={styles.card} onClick={() => selectRole('Superuser')}>
          <div style={{ ...styles.icon, ...styles.iconSuper }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          </div>
          <div style={styles.name}>Super Admin</div>
          <div style={styles.desc}>Full system access</div>
        </div>
      </div>

      <div style={styles.back}>
        <a href="/" style={styles.backLink}>← Back to Home</a>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: "url('https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1920&q=80') center/cover no-repeat",
    padding: 20,
    textAlign: 'center',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  logo: {
    marginBottom: 24,
  },
  title: {
    fontSize: 36,
    fontWeight: 700,
    color: '#111827',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 18,
    color: '#6B7280',
    marginBottom: 40,
    maxWidth: 500,
  },
  grid: {
    display: 'flex',
    gap: 20,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  card: {
    background: '#fff',
    border: '1px solid #E5E7EB',
    borderRadius: 16,
    padding: '32px 40px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    minWidth: 200,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 16px',
  },
  iconTechnical: {
    background: '#FEE2E2',
    color: '#DC2626',
  },
  iconVerification: {
    background: '#DCFCE7',
    color: '#15803D',
  },
  iconOperations: {
    background: '#E0E7FF',
    color: '#4F46E5',
  },
  iconSuper: {
    background: '#FCE7F3',
    color: '#DB2777',
  },
  name: {
    fontSize: 18,
    fontWeight: 600,
    color: '#111827',
  },
  desc: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  back: {
    marginTop: 40,
  },
  backLink: {
    color: '#15803D',
    fontWeight: 500,
    textDecoration: 'none',
  },
};
