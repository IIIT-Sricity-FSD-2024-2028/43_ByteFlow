import React from 'react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AdminRole } from '../../types/auth';

export default function SuperAdminLogin() {
  const role: AdminRole = 'Superuser';

  return (
    <LoginForm
      role={role}
      title="Super Admin"
      subtitle="Sign in with full system access"
    />
  );
}