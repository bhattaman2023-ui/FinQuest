import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '@/api/client';
import useAuthStore from '@/store/authStore';
import LoginPage from './LoginPage';

describe('LoginPage and API auth integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().logout();
    localStorage.clear();
  });

  it('attaches the Zustand auth token to protected API requests', async () => {
    useAuthStore.getState().setAuth({
      id: 'u1',
      email: 'aman@example.test',
      displayName: 'Aman Bhatt',
      avatarInitials: 'AB',
      role: 'user',
    }, 'jwt-from-store');

    const adapter = vi.fn(async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    await api.get('/portfolio/summary', { adapter });

    expect(adapter).toHaveBeenCalledTimes(1);
    const reqHeaders = adapter.mock.calls[0][0].headers;
    expect(reqHeaders.Authorization ?? reqHeaders.get?.('Authorization')).toBe('Bearer jwt-from-store');
  });

  it('displays invalid credential errors without wiping state or redirecting', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { status: 'ok' } } as never);
    vi.spyOn(api, 'post').mockRejectedValue({
      response: { status: 401, data: { error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: ' aman@example.test ' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrongpass' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('logs in, trims email, persists token, and navigates to intended protected route', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { status: 'ok' } } as never);
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: {
        user: { id: 'u1', email: 'aman@example.test', displayName: 'Aman Bhatt', avatarInitials: 'AB', role: 'user' },
        token: 'fresh-jwt',
      },
    } as never);

    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/simulator' } }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/simulator" element={<div>Simulator Target</div>} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: ' aman@example.test ' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(screen.getByText('Simulator Target')).toBeInTheDocument());
    expect(postSpy).toHaveBeenCalledWith('/auth/login', { email: 'aman@example.test', password: 'password123' });
    expect(useAuthStore.getState().token).toBe('fresh-jwt');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('clears stale auth state when a protected endpoint returns 401', async () => {
    useAuthStore.getState().setAuth({
      id: 'u1',
      email: 'aman@example.test',
      displayName: 'Aman Bhatt',
      avatarInitials: 'AB',
      role: 'user',
    }, 'expired-jwt');

    const adapter = vi.fn(async (config) => {
      throw {
        response: { status: 401, data: { error: 'UNAUTHENTICATED' } },
        config,
      };
    });

    await expect(api.get('/simulator/wallet', { adapter })).rejects.toBeDefined();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
  });
});
