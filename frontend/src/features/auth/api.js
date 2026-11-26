// The only place login, registration and password reset talk to the backend.
// AuthController: login, register, forgot-password, reset-password.
// UsersController: DELETE /users/me.
import { request } from '../../services/apiClient';
import {
  changePassword as changePasswordRequest,
  deleteAccount,
  forgotPassword,
  resetPassword,
} from '../../services/endpoints';

export const authApi = {
  login({ identifier, password }) {
    const body = identifier.includes('@') ? { email: identifier, password } : { phone: identifier, password };
    return request('/auth/login', { method: 'POST', body });
  },
  register: (body) => request('/auth/register', { method: 'POST', body }),
  forgotPassword: (identifier) => forgotPassword(identifier),
  resetPassword: ({ identifier, code, password }) =>
    resetPassword({ identifier, resetToken: code, newPassword: password }),
  changePassword: (currentPassword, newPassword) =>
    changePasswordRequest(currentPassword, newPassword),
  deleteAccount,
};
