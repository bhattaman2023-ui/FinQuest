import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'finquest-health-test-'));
process.env.DB_DRIVER = 'pglite';
process.env.PGLITE_DATA_DIR = testDbPath;
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_GENERAL = '1';

const request = require('supertest') as typeof import('supertest');
const { pool } = require('../db/pool') as typeof import('../db/pool');
const { default: app } = require('../index') as typeof import('../index');

describe('health endpoint rate limiting', () => {
  afterAll(async () => {
    await pool.end();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  });

  it('keeps Render health checks outside the general request limit', async () => {
    const first = await request(app).get('/api/health');
    const second = await request(app).get('/api/health');
    const regularFirst = await request(app).get('/api/unknown-health-test-route');
    const regularSecond = await request(app).get('/api/unknown-health-test-route');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(regularFirst.status).toBe(404);
    expect(regularSecond.status).toBe(429);
  }, 30000);
});
