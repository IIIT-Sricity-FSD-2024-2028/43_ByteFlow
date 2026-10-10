import React from 'react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AdminRole } from '../../types/auth';

export default function Admin3Login() {
  const role: AdminRole = 'Admin3';

  return (
    <LoginForm
      role={role}
      title="Admin3 Dashboard"
      subtitle="User Management — Enable, Disable, Remove Users"
    />
  );
}