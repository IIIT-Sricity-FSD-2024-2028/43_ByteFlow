import { LoginCredentials, LoginResponse, User, AdminRole } from '../types/auth';

const API_BASE = '/api';

function getAuthHeaders(token?: string): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function getRoleHeader(role: AdminRole): HeadersInit {
  return { 'x-role': role };
}

export async function loginApi(credentials: LoginCredentials, role: AdminRole): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      ...getRoleHeader(role),
    },
    body: JSON.stringify({
      emailOrPhone: credentials.emailOrPhone,
      password: credentials.password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    return {
      success: false,
      message: data.message || 'Login failed. Please check your credentials.',
    };
  }

  return data;
}

export async function refreshTokenApi(refreshToken: string): Promise<{ accessToken: string }> {
  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    throw new Error('Token refresh failed');
  }

  return response.json();
}

export async function getCurrentUserApi(token: string, role: AdminRole): Promise<User> {
  const response = await fetch(`${API_BASE}/auth/me`, {
    headers: {
      ...getAuthHeaders(token),
      ...getRoleHeader(role),
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch user');
  }

  const data = await response.json();
  return data.data || data;
}

export async function logoutApi(token: string): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: getAuthHeaders(token),
  });
}