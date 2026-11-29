import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboardStats } from '../src/api/analytics.js';

const stats = {
  active_cases: 0,
  pending_tasks: 3,
  completed_today: 2,
  blocked_or_overdue: 0,
};

test('dashboard uses the session cookie and accepts zero counts and extra fields', async t => {
  const data = { ...stats, attention_tasks: [], assigned_tasks: [], department_workload: [] };
  const { signal } = new AbortController();
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/api/analytics/dashboard/');
    assert.deepEqual(options, { credentials: 'include', signal });
    return Response.json(data);
  });

  assert.deepEqual(await getDashboardStats({ signal }), data);
});

test('dashboard distinguishes unauthorized, forbidden and unavailable responses', async t => {
  for (const [status, message] of [
    [401, /Sign in/],
    [403, /permission/],
    [404, /unavailable/],
    [503, /unavailable/],
  ]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status }));
    await assert.rejects(getDashboardStats(), message);
    fetch.mock.restore();
  }
});

test('dashboard rejects invalid statistics instead of substituting counts', async t => {
  for (const response of [
    new Response('<html></html>'),
    Response.json({ active_cases: 0 }),
    Response.json({ ...stats, pending_tasks: '3' }),
    Response.json({ ...stats, completed_today: -1 }),
  ]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => response);
    await assert.rejects(getDashboardStats(), /Unexpected statistics response/);
    fetch.mock.restore();
  }
});

test('dashboard reports a network failure', async t => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });

  await assert.rejects(getDashboardStats(), /Unable to reach/);
});
