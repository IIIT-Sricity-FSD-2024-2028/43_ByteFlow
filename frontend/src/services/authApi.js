import {request} from './apiClient'

export const authApi = {
  me: () => request('/auth/me'),
  login: credentials => request('/auth/login', {method: 'POST', body: credentials}),
  register: account => request('/auth/register', {method: 'POST', body: account}),
  logout: () => request('/auth/logout', {method: 'POST'}),
  forgotPassword: body => request('/auth/forgot-password', {method: 'POST', body}),
  resetPassword: body => request('/auth/reset-password', {method: 'POST', body}),
  changePassword: body => request('/auth/change-password', {method: 'POST', body})
}
