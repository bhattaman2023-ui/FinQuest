import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-insights-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;
process.env.NODE_ENV = 'test';

const request = require('supertest') as typeof import('supertest');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');
const { signToken } = require('../middleware/auth') as typeof import('../middleware/auth');

const userId = '00000000-0000-0000-0000-00000000000c';

describe('technical indicator API', () => {
  beforeAll(async () => {
    await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
    await query(
      `INSERT INTO users (id, email, password_hash, display_name)
       VALUES ($1, 'indicator-test@example.invalid', 'test-only', 'Indicator Test')`, [userId]
    );
    const values: unknown[] = [];
    const tuples = Array.from({ length: 60 }, (_, i) => {
      const close = 100 + i;
      const date = new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10);
      const offset = i * 9;
      values.push('TCS', date, close, close + 2, close - 2, close, 1000 + i, 'YFINANCE_NS', 'auto');
      return `(${Array.from({ length: 9 }, (_unused, column) => `$${offset + column + 1}`).join(', ')})`;
    });
    await query(
      `INSERT INTO historical_prices
       (symbol, trade_date, open, high, low, close, volume, data_source, price_adjustment)
       VALUES ${tuples.join(', ')}`,
      values
    );
  });

  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('returns rolling Bollinger bands with the historical series and provenance', async () => {
    const token = signToken({ sub: userId, email: 'indicator-test@example.invalid', displayName: 'Test', role: 'user' });
    const response = await request(app)
      .get('/api/insights/indicators/TCS')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.dataSource).toBe('YFINANCE_NS');
    expect(response.body.current).toEqual(expect.objectContaining({
      close: 159,
      bollingerMiddle: 149.5,
      bollingerUpper: expect.any(Number),
      bollingerLower: expect.any(Number),
    }));
    expect(response.body.current.bollingerUpper).toBeCloseTo(161.331, 2);
    expect(response.body.current.bollingerLower).toBeCloseTo(137.669, 2);
    expect(response.body.history[0].bollingerUpper).toBeNull();
  });
});
