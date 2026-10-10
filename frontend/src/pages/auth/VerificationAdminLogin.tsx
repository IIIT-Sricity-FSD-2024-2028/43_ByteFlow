import React from 'react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AdminRole } from '../../types/auth';

export default function VerificationAdminLogin() {
  const role: AdminRole = 'SupervisorVerificationAdmin';

  return (
    <LoginForm
      role={role}
      title="Verification Admin"
      subtitle="Sign in to manage supervisor verifications"
    />
  );
}