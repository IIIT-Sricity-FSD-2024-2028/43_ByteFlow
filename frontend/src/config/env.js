// Backend location comes from the environment (see .env.example).
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3100/api').replace(/\/$/, '')
export const LANDING_URL = import.meta.env.VITE_LANDING_URL || 'http://localhost:5180'
