// Shared API client for FINQUEST frontend
// All requests go through Express (/api/*) — React never calls FastAPI directly.

import axios from 'axios';
import useAuthStore from '@/store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from auth store (fallback to legacy key if present) so auth works
// even when cross-origin or proxy cookies are blocked or unavailable.
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token ?? localStorage.getItem('fq_token');
  if (token && !config.headers['Authorization']) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 on protected routes → clear stale auth and redirect to login.
// Never hijack 401 responses on /auth/login or /auth/register so form errors render cleanly.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const requestUrl = String(err.config?.url ?? '');
    const isAuthAttempt = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (err.response?.status === 401 && !isAuthAttempt) {
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;
