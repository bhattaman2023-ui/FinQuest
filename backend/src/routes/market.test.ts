import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-market-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;

const request = require('supertest') as typeof import('supertest');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');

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
         ('RELIANCE', '2025-01-02', 200, 210, 199, 205, 1500, 'YFINANCE_NS', 'auto')`
    );

    const response = await request(app).get('/api/market/ticker');

    expect(response.status).toBe(200);
    expect(response.body.tickers).toEqual([
      { symbol: 'RELIANCE', value: 205, change: 0, type: 'HISTORICAL', lastUpdated: '2025-01-02' },
      { symbol: 'TCS', value: 105, change: 5, type: 'HISTORICAL', lastUpdated: '2025-01-02' },
    ]);
  });
});
