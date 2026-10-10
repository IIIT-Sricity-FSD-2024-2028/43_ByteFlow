import React from 'react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AdminRole } from '../../types/auth';

export default function TechnicalAdminLogin() {
  const role: AdminRole = 'TechnicalAdmin';

  return (
    <LoginForm
      role={role}
      title="Farm Operations Platform"
      subtitle="Sign in as Technical Admin"
    />
  );
}