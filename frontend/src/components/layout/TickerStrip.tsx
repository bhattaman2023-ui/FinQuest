import { useEffect, useState } from 'react';
import { formatDateIST } from '@/lib/formatters';
import styles from './TickerStrip.module.css';

interface TickerItem {
  symbol: string;
  value: number;
  change: number | null;
  type: 'SIMULATED' | 'HISTORICAL' | 'LIVE';
  lastUpdated?: string;
}

export default function TickerStrip() {
  const [tickers, setTickers] = useState<TickerItem[]>([]);
  const [now, setNow] = useState(new Date());
  const [paused, setPaused] = useState(false);

  // Update clock every minute
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Show only prices returned by the backend; never substitute demo prices.
  useEffect(() => {
    fetch('/api/market/ticker')
      .then((response) => {
        if (!response.ok) throw new Error(`Ticker request failed: ${response.status}`);
        return response.json();
      })
      .then((data: { tickers?: TickerItem[] }) => {
        if (data.tickers) setTickers(data.tickers);
      })
      .catch((error: unknown) => {
        console.error('Failed to load verified market data.', error);
      });
  }, []);

  return (
    <div
      className={styles.strip}
      role="marquee"
      aria-label="Market data ticker"
      aria-live="off"
    >
      <div className={styles.left}>
        <time className={styles.date} dateTime={now.toISOString()}>
          {formatDateIST(now, 'short')}
        </time>
        <span className={styles.disclaimer} role="note">
          {tickers.some(item => item.type === 'HISTORICAL')
            ? 'Historical closing prices — not live market data'
            : tickers.some(item => item.type === 'SIMULATED')
              ? 'Synthetic prices — educational only'
              : 'Verified market data unavailable'}
        </span>
      </div>

      <div
        className={styles.trackOuter}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          className={styles.track}
          style={{ animationPlayState: paused ? 'paused' : 'running' }}
        >
          {tickers.length > 0
            ? [...tickers, ...tickers].map((item, i) => (
                <TickerCell key={`${item.symbol}-${i}`} item={item} />
              ))
            : <span className={styles.cell}>No verified market prices are currently available.</span>}
        </div>
      </div>
    </div>
  );
}

function TickerCell({ item }: { item: TickerItem }) {
  const isGain = item.change !== null && item.change >= 0;
  const changeText = item.change === null ? '—' : `${isGain ? '▲' : '▼'} ${Math.abs(item.change).toFixed(2)}%`;

  return (
    <span className={styles.cell}>
      <span className={styles.symbol}>{item.symbol}</span>
      <span className={`${styles.value} tabular`}>
        {item.value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
      </span>
      <span
        className={`${styles.change} tabular ${item.change === null ? '' : isGain ? styles.gain : styles.loss}`}
        aria-label={item.change === null ? 'daily change unavailable' : `${isGain ? 'up' : 'down'} ${Math.abs(item.change)}%`}
      >
        {changeText}
      </span>
      <span
        className={styles.dataType}
        title={item.type === 'SIMULATED'
          ? 'Synthetic price for local educational simulation'
          : item.type === 'HISTORICAL'
            ? `Last available historical close${item.lastUpdated ? `: ${item.lastUpdated}` : ''}; not live`
            : 'Live market price'}
      >
        {item.type}
      </span>
      <span className={styles.sep} aria-hidden="true">·</span>
    </span>
  );
}
