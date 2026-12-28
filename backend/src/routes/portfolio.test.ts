import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-portfolio-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;
process.env.NODE_ENV = 'test';

const request = require('supertest') as typeof import('supertest');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');
const { signToken } = require('../middleware/auth') as typeof import('../middleware/auth');

const userA = '00000000-0000-0000-0000-00000000000a';
const userB = '00000000-0000-0000-0000-00000000000b';
const tokenFor = (id: string) => signToken({
  sub: id, email: `${id}@example.invalid`, displayName: 'Test', role: 'user',
});

describe('portfolio and simulator ownership with unavailable market data', () => {
  beforeAll(async () => {
    await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
    await query(
      `INSERT INTO users (id, email, password_hash, display_name) VALUES
       ($1, 'user-a@example.invalid', 'test-only', 'User A'),
       ($2, 'user-b@example.invalid', 'test-only', 'User B')`, [userA, userB]
    );
    await query(`INSERT INTO virtual_wallets (user_id, balance) VALUES ($1, 90000), ($2, 80000)`, [userA, userB]);
    await query(`INSERT INTO stocks (symbol, name, sector) VALUES ('TCS', 'TCS', 'Technology')`);
    await query(`INSERT INTO holdings (user_id, symbol, quantity, avg_cost) VALUES ($1, 'TCS', 2, 100)`, [userA]);
    await query(`INSERT INTO transactions (user_id, type, amount, balance_after, description) VALUES ($1, 'INITIAL_DEPOSIT', 100000, 90000, 'Test-only transaction')`, [userA]);
  });

  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('returns only the authenticated user’s wallet, holdings, and transactions', async () => {
    const a = tokenFor(userA);
    const b = tokenFor(userB);

    const [walletA, walletB, holdingsA, holdingsB, transactionsA, transactionsB] = await Promise.all([
      request(app).get('/api/simulator/wallet').set('Authorization', `Bearer ${a}`),
      request(app).get('/api/simulator/wallet').set('Authorization', `Bearer ${b}`),
      request(app).get('/api/simulator/holdings').set('Authorization', `Bearer ${a}`),
      request(app).get('/api/simulator/holdings').set('Authorization', `Bearer ${b}`),
      request(app).get('/api/portfolio/transactions').set('Authorization', `Bearer ${a}`),
      request(app).get('/api/portfolio/transactions').set('Authorization', `Bearer ${b}`),
    ]);

    expect(walletA.body.balance).toBe(90000);
    expect(walletB.body.balance).toBe(80000);
    expect(holdingsA.body).toHaveLength(1);
    expect(holdingsA.body[0]).toEqual(expect.objectContaining({ symbol: 'TCS', currentPrice: null, unrealisedPnl: null, priceType: 'UNAVAILABLE' }));
    expect(holdingsB.body).toEqual([]);
    expect(transactionsA.body).toHaveLength(1);
    expect(transactionsB.body).toEqual([]);
  });

  it('marks incomplete valuations unavailable and refuses an order without creating a trade', async () => {
    const token = tokenFor(userA);
    const summary = await request(app).get('/api/portfolio/summary').set('Authorization', `Bearer ${token}`);
    expect(summary.status).toBe(200);
    expect(summary.body).toEqual(expect.objectContaining({
      cash: 90000, invested: 200, currentValue: null, totalValue: null,
      unrealisedPnl: null, valuationComplete: false,
    }));

    const before = await query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM orders WHERE user_id=$1`, [userA]);
    const order = await request(app)
      .post('/api/simulator/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ symbol: 'TCS', side: 'BUY', quantity: 1 });
    const after = await query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM orders WHERE user_id=$1`, [userA]);

    expect(order.status).toBe(503);
    expect(order.body.error).toBe('MARKET_DATA_UNAVAILABLE');
    expect(after.rows[0].count).toBe(before.rows[0].count);
  });
});
