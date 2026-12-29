import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-simulator-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;
process.env.NODE_ENV = 'test';

const request = require('supertest') as typeof import('supertest');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');
const { signToken } = require('../middleware/auth') as typeof import('../middleware/auth');

const userA = '00000000-0000-0000-0000-00000000001a';
const userB = '00000000-0000-0000-0000-00000000001b';
const tokenFor = (id: string) => signToken({ sub: id, email: `${id}@example.invalid`, displayName: 'Test', role: 'user' });
const auth = (id: string) => ({ Authorization: `Bearer ${tokenFor(id)}` });

async function addPrice(symbol: string, date: string, close: number, source = 'YFINANCE_NS') {
  await query(
    `INSERT INTO historical_prices (symbol, trade_date, open, high, low, close, volume, data_source, price_adjustment)
     VALUES ($1, $2, $3, $3, $3, $3, 1000, $4, $5)`,
    [symbol, date, close, source, source === 'YFINANCE_NS' ? 'auto' : 'not_applicable']
  );
}

describe('Market Simulator', () => {
  beforeAll(async () => {
    await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
    await query(
      `INSERT INTO users (id, email, password_hash, display_name) VALUES
       ($1, 'sim-a@example.invalid', 'test-only', 'User A'),
       ($2, 'sim-b@example.invalid', 'test-only', 'User B')`, [userA, userB]
    );
    await query(`INSERT INTO virtual_wallets (user_id, balance) VALUES ($1, 1000), ($2, 200)`, [userA, userB]);
    await query(`INSERT INTO user_xp (user_id) VALUES ($1), ($2)`, [userA, userB]);
    await query(
      `INSERT INTO stocks (symbol, name, sector) VALUES
       ('TCS', 'TCS', 'Technology'), ('INFY', 'Infosys', 'Technology')`
    );
    await addPrice('TCS', '2025-01-01', 100, 'SYNTHETIC_SAMPLE');
    await addPrice('INFY', '2025-01-01', 100);
  });

  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('rejects synthetic-only prices and leaves wallet, holdings, and order history unchanged', async () => {
    const before = await request(app).get('/api/simulator/wallet').set(auth(userA));
    const order = await request(app).post('/api/simulator/orders').set(auth(userA))
      .send({ symbol: 'TCS', side: 'BUY', quantity: 1 });
    const after = await request(app).get('/api/simulator/wallet').set(auth(userA));
    const holdings = await request(app).get('/api/simulator/holdings').set(auth(userA));
    const history = await request(app).get('/api/simulator/orders').set(auth(userA));
    expect(order.status).toBe(503);
    expect(order.body.error).toBe('MARKET_DATA_UNAVAILABLE');
    expect(after.body.balance).toBe(before.body.balance);
    expect(holdings.body).toEqual([]);
    expect(history.body).toEqual([]);
  });

  it('buys, retries idempotently, sells, and calculates weighted average and realised P&L', async () => {
    await addPrice('TCS', '2025-01-02', 100);
    const first = await request(app).post('/api/simulator/orders').set(auth(userA))
      .send({ symbol: 'TCS', side: 'BUY', quantity: 2, idempotencyKey: 'buy-tcs-1' });
    const retry = await request(app).post('/api/simulator/orders').set(auth(userA))
      .send({ symbol: 'TCS', side: 'BUY', quantity: 2, idempotencyKey: 'buy-tcs-1' });
    expect(first.status).toBe(201);
    expect(first.body).toEqual(expect.objectContaining({ price: 100, total: 200, newBalance: 800, priceType: 'HISTORICAL' }));
    expect(retry.status).toBe(200);
    expect(retry.body).toEqual({ orderId: first.body.orderId, duplicate: true });

    await addPrice('TCS', '2025-01-03', 200);
    const secondBuy = await request(app).post('/api/simulator/orders').set(auth(userA))
      .send({ symbol: 'TCS', side: 'BUY', quantity: 2, idempotencyKey: 'buy-tcs-2' });
    const sell = await request(app).post('/api/simulator/orders').set(auth(userA))
      .send({ symbol: 'TCS', side: 'SELL', quantity: 1, idempotencyKey: 'sell-tcs-1' });

    expect(secondBuy.status).toBe(201);
    expect(sell.status).toBe(201);
    const wallet = await request(app).get('/api/simulator/wallet').set(auth(userA));
    const holdings = await request(app).get('/api/simulator/holdings').set(auth(userA));
    const summary = await request(app).get('/api/portfolio/summary').set(auth(userA));
    const transactions = await request(app).get('/api/portfolio/transactions').set(auth(userA));
    expect(wallet.body.balance).toBe(600);
    expect(holdings.body[0]).toEqual(expect.objectContaining({ symbol: 'TCS', quantity: 3, avgCost: 150, currentPrice: 200, unrealisedPnl: 150 }));
    expect(summary.body).toEqual(expect.objectContaining({ cash: 600, currentValue: 600, totalValue: 1200, unrealisedPnl: 150, realisedPnl: 50, valuationComplete: true }));
    expect(transactions.body).toHaveLength(3);
    expect(transactions.body[0].balanceAfter).toBe(600);
  });

  it('rejects invalid quantity, insufficient cash, and insufficient shares without partial updates', async () => {
    const invalid = await request(app).post('/api/simulator/orders').set(auth(userB))
      .send({ symbol: 'INFY', side: 'BUY', quantity: 0 });
    const insufficientCash = await request(app).post('/api/simulator/orders').set(auth(userB))
      .send({ symbol: 'INFY', side: 'BUY', quantity: 3 });
    const insufficientShares = await request(app).post('/api/simulator/orders').set(auth(userB))
      .send({ symbol: 'INFY', side: 'SELL', quantity: 1 });
    const wallet = await request(app).get('/api/simulator/wallet').set(auth(userB));
    const holdings = await request(app).get('/api/simulator/holdings').set(auth(userB));
    const history = await request(app).get('/api/simulator/orders').set(auth(userB));

    expect(invalid.status).toBe(400);
    expect(insufficientCash.status).toBe(422);
    expect(insufficientCash.body.error).toBe('INSUFFICIENT_FUNDS');
    expect(insufficientShares.status).toBe(422);
    expect(insufficientShares.body.error).toBe('INSUFFICIENT_SHARES');
    expect(wallet.body.balance).toBe(200);
    expect(holdings.body).toEqual([]);
    expect(history.body).toEqual([]);
  });

  it('serializes concurrent buys so the wallet cannot overspend', async () => {
    const results = await Promise.all(Array.from({ length: 3 }, () =>
      request(app).post('/api/simulator/orders').set(auth(userB))
        .send({ symbol: 'INFY', side: 'BUY', quantity: 1 })
    ));
    expect(results.filter(result => result.status === 201)).toHaveLength(2);
    expect(results.filter(result => result.status === 422)).toHaveLength(1);
    const wallet = await request(app).get('/api/simulator/wallet').set(auth(userB));
    const holdings = await request(app).get('/api/simulator/holdings').set(auth(userB));
    expect(wallet.body.balance).toBe(0);
    expect(holdings.body[0].quantity).toBe(2);
  });

  it('keeps wallet and order data isolated by authenticated user', async () => {
    const a = await request(app).get('/api/simulator/wallet').set(auth(userA));
    const b = await request(app).get('/api/simulator/wallet').set(auth(userB));
    expect(a.body.balance).toBe(600);
    expect(b.body.balance).toBe(0);
    const historyA = await request(app).get('/api/simulator/orders').set(auth(userA));
    const historyB = await request(app).get('/api/simulator/orders').set(auth(userB));
    expect(historyA.body).toHaveLength(3);
    expect(historyB.body).toHaveLength(2);
  });
});
