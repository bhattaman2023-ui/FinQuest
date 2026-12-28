import { Router } from 'express';
import { query } from '../db/pool';
import { requireAuth } from '../middleware/auth';

export const marketRouter = Router();

// ── GET /api/market/ticker ────────────────────────────────────────
// Called by the TickerStrip component
marketRouter.get('/ticker', async (_req, res, next) => {
  try {
    // Get latest price for each stock from historical_prices
    type TickerRow = { symbol: string; close: string; prev_close: string | null; data_source: string; trade_date: string };
    const { rows } = await query<TickerRow>(
      `SELECT DISTINCT ON (symbol) symbol, close, data_source, trade_date,
         LAG(close) OVER (PARTITION BY symbol ORDER BY trade_date) AS prev_close
       FROM historical_prices
       ORDER BY symbol, trade_date DESC`
    );

    const tickers = rows.map(r => {
      const close = parseFloat(r.close);
      const prev = r.prev_close === null ? null : parseFloat(r.prev_close);
      const change = prev !== null && prev > 0 ? Math.round(((close - prev) / prev) * 10000) / 100 : null;
      return {
        symbol: r.symbol,
        value:  close,
        change,
        type:   r.data_source === 'SYNTHETIC_SAMPLE' ? 'SIMULATED' : 'HISTORICAL',
        lastUpdated: new Date(r.trade_date).toISOString().slice(0, 10),
      };
    });
    res.json({ tickers });
  } catch (err) { next(err); }
});

// ── GET /api/market/stocks ────────────────────────────────────────
marketRouter.get('/stocks', requireAuth, async (_req, res, next) => {
  try {
    type StockRow = { symbol: string; name: string; sector: string; close: string | null; prev_close: string | null; data_source: string | null; trade_date: string | null };
    const { rows } = await query<StockRow>(
      `WITH ranked_prices AS (
         SELECT symbol, close, data_source, trade_date,
           LAG(close) OVER (PARTITION BY symbol ORDER BY trade_date) AS prev_close,
           ROW_NUMBER() OVER (PARTITION BY symbol ORDER BY trade_date DESC) AS latest_rank
         FROM historical_prices
       )
       SELECT s.symbol, s.name, s.sector,
         hp.close, hp.prev_close, hp.data_source, hp.trade_date
       FROM stocks s
       LEFT JOIN ranked_prices hp ON hp.symbol = s.symbol AND hp.latest_rank = 1
       WHERE s.is_active = true
       ORDER BY s.symbol`
    );

    res.json(rows.map(r => {
      const close = r.close === null ? null : parseFloat(r.close);
      const prev = r.prev_close === null ? null : parseFloat(r.prev_close);
      const change = close !== null && prev !== null && prev > 0
        ? Math.round(((close - prev) / prev) * 10000) / 100
        : null;
      return {
        symbol:     r.symbol,
        name:       r.name,
        sector:     r.sector,
        price:      close,
        change,
        priceType:  r.data_source === null ? 'UNAVAILABLE' : r.data_source === 'SYNTHETIC_SAMPLE' ? 'SIMULATED' : 'HISTORICAL',
        lastUpdated: r.trade_date === null ? null : new Date(r.trade_date).toISOString().slice(0, 10),
      };
    }));
  } catch (err) { next(err); }
});

// ── GET /api/market/stocks/:symbol ───────────────────────────────
marketRouter.get('/stocks/:symbol', requireAuth, async (req, res, next) => {
  try {
    const symbol = req.params.symbol.toUpperCase();

    type StockRow = { symbol: string; name: string; sector: string; description: string };
    const sr = await query<StockRow>(
      `SELECT symbol, name, sector, description FROM stocks WHERE symbol=$1 AND is_active=true`,
      [symbol]
    );
    if (sr.rows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Stock not found.' });
    }

    // Price history (last 365 days)
    type PriceRow = { trade_date: string; open: string; high: string; low: string; close: string; volume: string; data_source: string };
    const pr = await query<PriceRow>(
      `SELECT trade_date, open, high, low, close, volume, data_source
       FROM historical_prices WHERE symbol=$1 ORDER BY trade_date ASC`,
      [symbol]
    );

    const prices = pr.rows.map(p => ({
      date:       p.trade_date,
      open:       parseFloat(p.open),
      high:       parseFloat(p.high),
      low:        parseFloat(p.low),
      close:      parseFloat(p.close),
      volume:     parseInt(p.volume, 10),
      dataSource: p.data_source,
    }));

    const latest = prices.at(-1);
    const prevDay = prices.at(-2);
    const change = latest && prevDay ? Math.round(((latest.close - prevDay.close) / prevDay.close) * 10000) / 100 : null;

    res.json({
      ...sr.rows[0],
      price:    latest?.close ?? null,
      change,
      priceType: latest ? latest.dataSource === 'SYNTHETIC_SAMPLE' ? 'SIMULATED' : 'HISTORICAL' : 'UNAVAILABLE',
      lastUpdated: latest ? new Date(latest.date).toISOString().slice(0, 10) : null,
      prices,
    });
  } catch (err) { next(err); }
});

// ── GET /api/market/events ────────────────────────────────────────
marketRouter.get('/events', requireAuth, async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, title, description, event_date, event_type FROM market_events ORDER BY event_date DESC LIMIT 20`
    );
    res.json(rows);
  } catch (err) { next(err); }
});
