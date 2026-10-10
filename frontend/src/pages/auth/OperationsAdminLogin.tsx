import React from 'react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AdminRole } from '../../types/auth';

export default function OperationsAdminLogin() {
  const role: AdminRole = 'OperationsAdmin';

  return (
    <LoginForm
      role={role}
      title="Operational Admin"
      subtitle="Sign in to manage operations"
    />
  );
}