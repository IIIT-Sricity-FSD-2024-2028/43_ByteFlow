import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { roleHome } from '../routes/roles';

export default function Placeholder() {
  const { user } = useAuth();

  return (
    <div className="page">
      <div className="card">
        <h2>Not migrated yet</h2>
        <p className="muted">
          This screen has no React route yet. Add it in your own route file
          (<code>src/routes/&lt;role&gt;.routes.jsx</code>) and it will appear here.
        </p>
        <div className="form-actions">
          <Link className="btn-primary" to={roleHome(user?.role)}>
            Back to my dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
