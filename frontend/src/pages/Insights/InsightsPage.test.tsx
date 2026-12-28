import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '@/api/client';
import InsightsPage from './InsightsPage';

describe('Insights ML tab', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows mapped UP, DOWN and SIDEWAYS probabilities, horizon and Yahoo provenance', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path.includes('/ml-prediction/')) {
        return { data: {
          prediction: 'UP',
          probabilities: { UP: 0.61, DOWN: 0.17, SIDEWAYS: 0.22 },
          confidenceUp: 0.61,
          confidenceDown: 0.17,
          confidenceSideways: 0.22,
          keyIndicators: { rsi: 55, macd: 1.2, macd_signal: 1.1, daily_return: 0.8, volatility: 1.4 },
          horizonDays: 5,
          confidenceLevel: 'LOW',
          insights: ['RSI is 55: momentum is in the normal 30-70 range.'],
          dataSource: 'YFINANCE_NS',
          lastDataDate: '2026-11-27',
          predictedAt: '2026-11-28T10:15:00Z',
          source: 'ml_service',
        } } as never;
      }
      if (path.includes('/model-info')) {
        return { data: { modelVersion: 'v2', confidenceTiers: { test: { high: { accuracy: 0.45 }, low: { accuracy: 0.35 } } } } } as never;
      }
      if (path.includes('/indicators/')) {
        return { data: {
          symbol: 'RELIANCE', dataSource: 'YFINANCE_NS',
          current: { close: 150, rsi: 55, macd: 1.2, macdSignal: 1.1, ma20: 145, bollingerUpper: 160, bollingerMiddle: 145, bollingerLower: 130 },
          history: [{ date: '2026-11-27', close: 150, ma5: 148, ma20: 145, ma50: 140, bollingerUpper: 160, bollingerMiddle: 145, bollingerLower: 130 }],
          education: { ma: '', rsi: '', macd: '' },
        } } as never;
      }
      return { data: { metrics: { totalReturnPct: 1, volatilityPct: 1, maxDrawdownPct: 1, dataPoints: 1 }, prices: [] } } as never;
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InsightsPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'ML Classifier' }));

    expect(await screen.findByText('5-day movement classification')).toBeInTheDocument();
    expect(screen.getByText(/Data: YFINANCE_NS/)).toBeInTheDocument();
    expect(screen.getByText(/latest session 2026-11-27/)).toBeInTheDocument();
    expect(screen.getByText(/Predicted at:/)).toBeInTheDocument();
    expect(screen.getByText('Low confidence · weak signal')).toBeInTheDocument();
    expect(await screen.findByText(/were right 35% of the time/)).toBeInTheDocument();
    expect(screen.getByText(/RSI is 55/)).toBeInTheDocument();
    expect(screen.getByText('Latest model indicators')).toBeInTheDocument();
    expect(screen.getByText('RSI (14)')).toBeInTheDocument();
    expect(screen.getByText('0.80%')).toBeInTheDocument();
    expect(screen.getByText('61.0%')).toBeInTheDocument();
    expect(screen.getByText('17.0%')).toBeInTheDocument();
    expect(screen.getByText('22.0%')).toBeInTheDocument();
  });

  it('renders Bollinger bands from the indicators API response', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path.includes('/indicators/')) {
        return { data: {
          symbol: 'RELIANCE', dataSource: 'YFINANCE_NS',
          current: { close: 150, rsi: 55, macd: 1.2, macdSignal: 1.1, ma20: 145, bollingerUpper: 160, bollingerMiddle: 145, bollingerLower: 130 },
          history: [{ date: '2026-11-27', close: 150, ma5: 148, ma20: 145, ma50: 140, bollingerUpper: 160, bollingerMiddle: 145, bollingerLower: 130 }],
          education: { ma: '', rsi: '', macd: '' },
        } } as never;
      }
      return { data: {} } as never;
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><InsightsPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Technical Indicators' }));

    expect(await screen.findByText('Bollinger (20, 2σ)')).toBeInTheDocument();
    expect(screen.getByText(/Lower – upper band/)).toBeInTheDocument();
  });
});
