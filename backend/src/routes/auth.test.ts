import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-auth-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;

const request = require('supertest') as typeof import('supertest');
const bcrypt = require('bcrypt') as typeof import('bcrypt');
const { pool, query } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');

describe('authentication routes', () => {
  const email = 'auth-route-test@example.test';
  const password = 'correct horse battery staple';

  beforeAll(async () => {
    const schema = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
    await pool.query(schema);
    await pool.query(schema);
  });

  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('validates registration input before touching the database', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'short', displayName: 'A' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('VALIDATION_ERROR');
  });

  it('registers a user with the related records and an httpOnly cookie', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email, password, displayName: 'Test User' });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ email, displayName: 'Test User', role: 'user' });
    expect(response.body.token).toEqual(expect.any(String));
    expect(String(response.headers['set-cookie'])).toContain('HttpOnly');

    const userRows = await query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1',
      [email]
    );
    expect(userRows.rows).toHaveLength(1);
    expect(userRows.rows[0].password_hash).not.toBe(password);
    expect(await bcrypt.compare(password, userRows.rows[0].password_hash)).toBe(true);

    for (const table of ['virtual_wallets', 'user_xp', 'user_streaks', 'transactions']) {
      const result = await query<{ count: number }>(
        `SELECT COUNT(*)::INT AS count FROM ${table} WHERE user_id = $1`,
        [response.body.user.id]
      );
      expect(result.rows[0].count).toBe(1);
    }
  });

  it('rejects duplicate email addresses', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email, password, displayName: 'Another User' });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('EMAIL_TAKEN');
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const validResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: `  ${email}  `, password });
    const invalidResponse = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'incorrect password' });

    expect(validResponse.status).toBe(200);
    expect(validResponse.body.user.email).toBe(email);
    expect(validResponse.body.token).toEqual(expect.any(String));
    expect(String(validResponse.headers['set-cookie'])).toContain('HttpOnly');
    expect(invalidResponse.status).toBe(401);
    expect(invalidResponse.body.error).toBe('INVALID_CREDENTIALS');

    const meResponse = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${validResponse.body.token}`);
    expect(meResponse.status).toBe(200);
    expect(meResponse.body.email).toBe(email);

    const unauthMe = await request(app).get('/api/auth/me');
    expect(unauthMe.status).toBe(401);

    const logoutResponse = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${validResponse.body.token}`);
    expect(logoutResponse.status).toBe(200);
  });
});
