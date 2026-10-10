export type AdminRole = 'TechnicalAdmin' | 'SupervisorVerificationAdmin' | 'OperationsAdmin' | 'Superuser' | 'Admin3';

export interface LoginCredentials {
  emailOrPhone: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  data?: {
    accessToken: string;
    refreshToken: string;
    user: User;
  };
  message?: string;
}

export interface User {
  id: string | number;
  name: string;
  email: string;
  phone?: string;
  role: AdminRole;
  status: 'active' | 'pending' | 'blocked' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  avatar?: string;
  createdAt: string;
}

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthContextType extends AuthState {
  login: (credentials: LoginCredentials, role: AdminRole) => Promise<void>;
  logout: () => void;
  refreshAccessToken: () => Promise<void>;
  clearError: () => void;
}

export const ROLE_LOGIN_MAP: Record<AdminRole, string> = {
  TechnicalAdmin: '/auth/technical-admin-login',
  SupervisorVerificationAdmin: '/auth/verification-admin-login',
  OperationsAdmin: '/auth/operations-admin-login',
  Superuser: '/auth/super-admin-login',
  Admin3: '/auth/admin3-login',
};

export const ROLE_DASHBOARD_MAP: Record<AdminRole, string> = {
  TechnicalAdmin: '/dashboard/technical-admin',
  SupervisorVerificationAdmin: '/dashboard/verification-admin',
  OperationsAdmin: '/dashboard/operations-admin',
  Superuser: '/dashboard/super-admin',
  Admin3: '/dashboard/admin3',
};

export const ROLE_DISPLAY_NAMES: Record<AdminRole, string> = {
  TechnicalAdmin: 'Technical Admin',
  SupervisorVerificationAdmin: 'Verification Admin',
  OperationsAdmin: 'Operations Admin',
  Superuser: 'Super Admin',
  Admin3: 'Admin3',
};

export const ROLE_THEMES: Record<AdminRole, LoginTheme> = {
  TechnicalAdmin: {
    primaryColor: '#DC2626',
    primaryLight: '#FEE2E2',
    primaryDark: '#B91C1C',
    logoBg: '#FEE2E2',
    logoStroke: '#DC2626',
    iconPaths: [
      'M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83',
      'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z'
    ],
  },
  SupervisorVerificationAdmin: {
    primaryColor: '#059669',
    primaryLight: '#DCFCE7',
    primaryDark: '#047857',
    logoBg: '#059669',
    logoStroke: 'white',
    iconPaths: [
      'M28 14C20.268 14 14 20.268 14 28C14 35.732 20.268 42 28 42C35.732 42 42 35.732 42 28C42 20.268 35.732 14 28 14Z',
      'M28 38C22.477 38 18 33.523 18 28C18 22.477 22.477 18 28 18C33.523 18 38 22.477 38 28C38 33.523 33.523 38 28 38Z',
      'M28 22C24.686 22 22 24.686 22 28C22 31.314 24.686 34 28 34C31.314 34 34 31.314 34 28C34 24.686 31.314 22 28 22Z'
    ],
  },
  OperationsAdmin: {
    primaryColor: '#4F46E5',
    primaryLight: '#EEF2FF',
    primaryDark: '#4338CA',
    logoBg: '#EEF2FF',
    logoStroke: '#4F46E5',
    iconPaths: [
      'M28 16L36 24L28 32L20 24L28 16Z',
      'M20 32L28 40L36 32'
    ],
  },
  Superuser: {
    primaryColor: '#DB2777',
    primaryLight: '#FCE7F3',
    primaryDark: '#BE185D',
    logoBg: '#FCE7F3',
    logoStroke: '#DB2777',
    iconPaths: [
      'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'
    ],
  },
  Admin3: {
    primaryColor: '#7C3AED',
    primaryLight: '#F3E8FF',
    primaryDark: '#6D28D9',
    logoBg: '#F3E8FF',
    logoStroke: '#7C3AED',
    iconPaths: [
      'M12 2L2 7l10 5 10-5-10-5z',
      'M2 17l10 5 10-5',
      'M2 12l10 5 10-5'
    ],
  },
};

export interface LoginTheme {
  primaryColor: string;
  primaryLight: string;
  primaryDark: string;
  logoBg: string;
  logoStroke: string;
  iconPaths: string[];
}