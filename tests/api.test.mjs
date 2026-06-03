/**
 * API integration tests — run against a live gateway at localhost:3000
 * Usage: node --test tests/api.test.mjs
 */
import { describe, it, before } from 'node:test';
import assert from 'node:assert';

const BASE = process.env.API_BASE ?? 'http://localhost:3000';
let accessToken = '';
let extinguisherId = '';

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

describe('Fire Management API', () => {
  it('health check', async () => {
    const { status, body } = await req('/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
  });

  it('registers user or accepts duplicate', async () => {
    const email = `test_${Date.now()}@example.com`;
    const { status } = await req('/api/users/register', {
      method: 'POST',
      body: JSON.stringify({
        firstName: 'Test',
        lastName: 'User',
        email,
        password: 'Test@1234',
      }),
    });
    assert.ok([201, 409].includes(status));
  });

  it('admin login', async () => {
    const { status, body } = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@tzw-ltd.com',
        password: 'Admin@123',
      }),
    });
    assert.equal(status, 200);
    assert.ok(body.data?.accessToken);
    accessToken = body.data.accessToken;
  });

  it('logout requires confirmation', async () => {
    const { status, body } = await req('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(status, 428);
    assert.equal(body.error?.code, 'CONFIRMATION_REQUIRED');
    assert.ok(body.error?.details?.alert);
  });

  it('lists extinguishers', async () => {
    const { status, body } = await req('/api/extinguishers');
    assert.equal(status, 200);
    assert.ok(Array.isArray(body.data));
    if (body.data.length) extinguisherId = body.data[0].id;
  });

  it('inventory report', async () => {
    const { status, body } = await req('/api/reports/inventory');
    assert.equal(status, 200);
    assert.ok(typeof body.data?.totalNumber === 'number');
  });

  it('dashboard report', async () => {
    const { status, body } = await req('/api/reports/dashboard');
    assert.equal(status, 200);
    assert.ok(body.data?.inventory);
  });
});
