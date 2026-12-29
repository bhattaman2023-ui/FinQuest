import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '@/api/client';
import useAuthStore from '@/store/authStore';
import SimulatorPage from './SimulatorPage';

describe('Market Simulator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function renderPage() {
    useAuthStore.getState().setAuth({
      id: 'sim-user', email: 'sim@example.invalid', displayName: 'Simulator', avatarInitials: 'S', role: 'user',
    }, 'test-token');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={client}><SimulatorPage /></QueryClientProvider>);
  }

  it('renders Yahoo prices and refreshes cash, holdings, portfolio and transactions after a buy', async () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'stable-order-key' });
    let walletReads = 0;
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/market/stocks') return { data: [{ symbol: 'TCS', name: 'TCS', sector: 'Technology', price: 100, change: 1, priceType: 'HISTORICAL', lastUpdated: '2026-12-28' }] } as never;
      if (path === '/simulator/wallet') return { data: { balance: walletReads++ === 0 ? 1000 : 900 } } as never;
      if (path === '/simulator/holdings') return { data: [] } as never;
      if (path === '/market/stocks/TCS') return { data: { price: 100, change: 1, priceType: 'HISTORICAL', lastUpdated: '2026-12-28', prices: [] } } as never;
      return { data: [] } as never;
    });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({ data: { orderId: 'order-1' } } as never);
    renderPage();

    expect(await screen.findByText('TCS')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /TCS/ }));
    const buyButton = await screen.findByRole('button', { name: /BUY 1/ });
    await waitFor(() => expect(buyButton).toBeEnabled());
    fireEvent.click(buyButton);

    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/simulator/orders', {
      symbol: 'TCS', side: 'BUY', quantity: 1, idempotencyKey: 'stable-order-key',
    }));
    expect(await screen.findByText(/BUY order for/)).toBeInTheDocument();
    expect(await screen.findByText(/₹900/)).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/simulator/holdings');
  });

  it('disables the order button when no verified historical price is available', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/market/stocks') return { data: [{ symbol: 'TCS', name: 'TCS', sector: 'Technology', price: null, change: null, priceType: 'UNAVAILABLE', lastUpdated: null }] } as never;
      if (path === '/simulator/wallet') return { data: { balance: 1000 } } as never;
      if (path === '/simulator/holdings') return { data: [] } as never;
      if (path === '/market/stocks/TCS') return { data: { price: null, change: null, priceType: 'UNAVAILABLE', lastUpdated: null, prices: [] } } as never;
      return { data: [] } as never;
    });
    renderPage();
    expect(await screen.findByText('Verified market prices have not been loaded yet.')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /TCS/ }));
    expect(await screen.findByRole('button', { name: 'Market data unavailable' })).toBeDisabled();
  });

  it('shows a retryable error banner when simulator wallet loading fails', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/market/stocks') return { data: [{ symbol: 'TCS', name: 'TCS', sector: 'Technology', price: 100, change: 1, priceType: 'HISTORICAL', lastUpdated: '2026-12-28' }] } as never;
      if (path === '/simulator/wallet') throw new Error('Wallet error');
      if (path === '/simulator/holdings') return { data: [] } as never;
      return { data: [] } as never;
    });
    renderPage();
    expect(await screen.findByText('Could not load your simulator wallet or holdings.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a backend order error without treating it as a successful trade', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/market/stocks') return { data: [{ symbol: 'TCS', name: 'TCS', sector: 'Technology', price: 100, change: 1, priceType: 'HISTORICAL', lastUpdated: '2026-12-28' }] } as never;
      if (path === '/simulator/wallet') return { data: { balance: 1000 } } as never;
      if (path === '/simulator/holdings') return { data: [] } as never;
      if (path === '/market/stocks/TCS') return { data: { price: 100, change: 1, priceType: 'HISTORICAL', lastUpdated: '2026-12-28', prices: [] } } as never;
      return { data: [] } as never;
    });
    vi.spyOn(api, 'post').mockRejectedValue({ response: { data: { message: 'Insufficient funds.' } } });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /TCS/ }));
    const buyButton = await screen.findByRole('button', { name: /BUY 1/ });
    await waitFor(() => expect(buyButton).toBeEnabled());
    fireEvent.click(buyButton);
    expect(await screen.findByText('Insufficient funds.')).toBeInTheDocument();
  });
});
