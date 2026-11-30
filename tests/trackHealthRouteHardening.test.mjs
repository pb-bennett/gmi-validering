import assert from 'node:assert/strict';
import test from 'node:test';

const credentials = {
  SUPABASE_URL: 'https://storage.example.test',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-role',
  TRACKING_KEEPALIVE_SECRET: 'synthetic-keepalive',
};
const providerError = 'synthetic private provider detail';

test('tracking health authentication and response disclosure', async (t) => {
  const originalEnvironment = { ...process.env };
  Object.assign(process.env, credentials);
  t.after(() => {
    for (const name of Object.keys(credentials)) {
      if (originalEnvironment[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnvironment[name];
    }
  });

  const requests = [];
  let providerResponse;
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url: new URL(url), ...options });
    return providerResponse(options);
  });
  const { GET } = await import('../src/app/api/track/health/route.js');
  const request = (query = '', headers = {}) => GET(new Request(
    `https://example.test/api/track/health${query}`, { headers },
  ));

  await t.test('rejects URL credentials and fails closed before storage access', async () => {
    const correct = credentials.TRACKING_KEEPALIVE_SECRET;
    for (const [query, headers] of [
      ['?write=true'],
      [`?write=true&secret=${correct}`],
      [`?write=true&secret=${correct}`, { authorization: 'Bearer wrong' }],
    ]) {
      const response = await request(query, headers);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    delete process.env.TRACKING_KEEPALIVE_SECRET;
    try {
      assert.equal((await request('?write=true', { authorization: `Bearer ${correct}` })).status, 401);
    } finally {
      process.env.TRACKING_KEEPALIVE_SECRET = correct;
    }
    assert.equal(fetch.mock.callCount(), 0);
  });

  await t.test('public probe sends only a read and returns no provider sample', async () => {
    providerResponse = () => Response.json([{ date: '2000-01-01' }]);
    const response = await request();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ok: true, configured: true, keepaliveConfigured: true, canQuery: true, wrote: false,
    });
    assert.deepEqual(requests.splice(0).map(({ method, url }) => [method, url.pathname]), [
      ['HEAD', '/rest/v1/aggregates'],
    ]);
  });

  await t.test('both authorized headers still increment the health aggregate', async () => {
    providerResponse = () => new Response(null, { status: 204 });
    const secret = credentials.TRACKING_KEEPALIVE_SECRET;
    for (const headers of [{ authorization: `Bearer ${secret}` }, { 'x-keepalive-secret': secret }]) {
      const response = await request('?write=true', headers);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).wrote, true);
      const [read, write] = requests.splice(0);
      assert.equal(read.method, 'HEAD');
      assert.equal(write.method, 'POST');
      assert.equal(write.url.pathname, '/rest/v1/rpc/increment_aggregate');
      assert.equal(JSON.parse(write.body).p_event_type, 'health_check');
    }
  });

  await t.test('provider failures expose only fixed responses and fixed write logs', async (t) => {
    providerResponse = () => Response.json({ message: providerError }, { status: 403 });
    const read = await request();
    assert.deepEqual(await read.json(), {
      ok: false, configured: true, keepaliveConfigured: true, canQuery: false,
      error: 'Tracking storage check failed',
    });
    const invalid = await GET({ url: { toString() { throw new Error(providerError); } } });
    assert.equal(invalid.status, 500);
    assert.deepEqual(await invalid.json(), { ok: false, error: 'Tracking health check failed' });

    const log = t.mock.method(console, 'error', () => {});
    providerResponse = ({ method }) => method === 'HEAD'
      ? new Response(null, { status: 204 })
      : Response.json({ message: providerError }, { status: 403 });
    const write = await request('?write=true', { 'x-keepalive-secret': credentials.TRACKING_KEEPALIVE_SECRET });
    assert.deepEqual(await write.json(), {
      ok: true, configured: true, keepaliveConfigured: true, canQuery: true, wrote: false,
    });
    assert.deepEqual(log.mock.calls.map(({ arguments: args }) => args), [['Supabase tracking increment failed']]);
  });
});
