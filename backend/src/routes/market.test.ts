import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-market-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;

const request = require('supertest') as typeof import('supertest');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');
const { signToken } = require('../middleware/auth') as typeof import('../middleware/auth');

describe('market ticker', () => {
  beforeAll(async () => {
    await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  });

  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('returns only database prices with their actual provenance and latest date', async () => {
    const emptyResponse = await request(app).get('/api/market/ticker');
    expect(emptyResponse.status).toBe(200);
    expect(emptyResponse.body.tickers).toEqual([]);

    await query(
      `INSERT INTO historical_prices
         (symbol, trade_date, open, high, low, close, volume, data_source, price_adjustment)
       VALUES
         ('TCS', '2025-01-01', 99, 101, 98, 100, 1000, 'YFINANCE_NS', 'auto'),
         ('TCS', '2025-01-02', 100, 106, 99, 105, 1200, 'YFINANCE_NS', 'auto'),
         ('TCS', '2025-01-03', 300, 306, 299, 305, 1200, 'SYNTHETIC_SAMPLE', 'not_applicable'),
         ('RELIANCE', '2025-01-02', 200, 210, 199, 205, 1500, 'YFINANCE_NS', 'auto')`
    );

    const response = await request(app).get('/api/market/ticker');

    expect(response.status).toBe(200);
    expect(response.body.tickers).toEqual([
      { symbol: 'RELIANCE', value: 205, change: null, type: 'HISTORICAL', lastUpdated: '2025-01-02' },
      { symbol: 'TCS', value: 105, change: 5, type: 'HISTORICAL', lastUpdated: '2025-01-02' },
    ]);
  });

  it('does not expose synthetic rows as simulator prices', async () => {
    await query(`INSERT INTO stocks (symbol, name, sector) VALUES ('SBIN', 'State Bank', 'Banking')`);
    await query(
      `INSERT INTO historical_prices (symbol, trade_date, open, high, low, close, volume, data_source)
       VALUES ('SBIN', '2025-01-04', 100, 110, 99, 105, 1000, 'SYNTHETIC_SAMPLE')`
    );
    const token = signToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'test@example.invalid', displayName: 'Test', role: 'user' });
    const list = await request(app).get('/api/market/stocks').set('Authorization', `Bearer ${token}`);
    expect(list.body).toContainEqual(expect.objectContaining({ symbol: 'SBIN', price: null, priceType: 'UNAVAILABLE' }));
    const details = await request(app).get('/api/market/stocks/SBIN').set('Authorization', `Bearer ${token}`);
    expect(details.body).toEqual(expect.objectContaining({ price: null, priceType: 'UNAVAILABLE', prices: [] }));
  });

  it('keeps the catalog searchable when prices are absent and reports unavailable prices', async () => {
    await query(`INSERT INTO stocks (symbol, name, sector) VALUES ('INFY', 'Infosys', 'Technology')`);
    const token = signToken({ sub: '00000000-0000-0000-0000-000000000001', email: 'test@example.invalid', displayName: 'Test', role: 'user' });

    const list = await request(app).get('/api/market/stocks').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body).toContainEqual(expect.objectContaining({
      symbol: 'INFY', price: null, change: null, priceType: 'UNAVAILABLE', lastUpdated: null,
    }));

    const details = await request(app).get('/api/market/stocks/INFY').set('Authorization', `Bearer ${token}`);
    expect(details.status).toBe(200);
    expect(details.body).toEqual(expect.objectContaining({ price: null, change: null, priceType: 'UNAVAILABLE', prices: [] }));
  });
});
