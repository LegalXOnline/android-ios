import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { ApiError, createApiClient, withTimeout } from './http.ts';

interface Call {
  url: string;
  auth: string | undefined;
  method: string;
  body: string | undefined;
}

function reply(status: number, payload: unknown): Response {
  return new Response(payload === undefined ? '' : JSON.stringify(payload), { status });
}

/** A client over a scripted server: each request takes the next reply. */
function setup(
  replies: ((call: Call) => Response | Promise<Response>)[],
  tokens: { current: string | null; next?: () => Promise<string | null> },
) {
  const calls: Call[] = [];
  let refreshes = 0;
  const api = createApiClient({
    baseUrl: 'https://api.test',
    fetch: async (url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const call = {
        url: String(url),
        auth: headers.Authorization,
        method: init?.method ?? 'GET',
        body: init?.body as string | undefined,
      };
      calls.push(call);
      const next = replies.shift();
      if (!next) throw new Error('unexpected request');
      return next(call);
    },
    getToken: async () => tokens.current,
    refreshToken: async () => {
      refreshes += 1;
      const token = tokens.next ? await tokens.next() : null;
      tokens.current = token;
      return token;
    },
  });
  return { api, calls, refreshCount: () => refreshes };
}

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof ApiError, `expected ApiError, got ${String(err)}`);
    return err;
  }
  throw new Error('expected a rejection');
}

test('sends the bearer token and a JSON body', async () => {
  const { api, calls } = setup([() => reply(200, { ok: 1 })], { current: 'a' });
  assert.deepEqual(await api('/x', { method: 'PUT', body: { n: 1 } }), { ok: 1 });
  assert.equal(calls[0].url, 'https://api.test/x');
  assert.equal(calls[0].auth, 'Bearer a');
  assert.equal(calls[0].body, '{"n":1}');
});

test('public requests carry no token and never refresh', async () => {
  const { api, calls, refreshCount } = setup([() => reply(401, { error: 'no' })], { current: 'a' });
  const err = await rejection(api('/x', { auth: false }));
  assert.equal(err.status, 401);
  assert.equal(calls[0].auth, undefined);
  assert.equal(refreshCount(), 0);
});

test('a 401 refreshes the session and retries once', async () => {
  const { api, calls, refreshCount } = setup(
    [() => reply(401, { error: 'expired' }), () => reply(200, { ok: true })],
    { current: 'old', next: async () => 'new' },
  );
  assert.deepEqual(await api('/x', { method: 'POST', body: {} }), { ok: true });
  assert.equal(refreshCount(), 1);
  assert.deepEqual(calls.map((c) => c.auth), ['Bearer old', 'Bearer new']);
});

test('a second 401 is reported, not retried forever', async () => {
  const { api, calls } = setup(
    [() => reply(401, { error: 'Not authenticated' }), () => reply(401, { error: 'Not authenticated' })],
    { current: 'old', next: async () => 'new' },
  );
  const err = await rejection(api('/x'));
  assert.equal(err.status, 401);
  assert.equal(calls.length, 2);
});

test('when the session cannot be refreshed the 401 stands', async () => {
  const { api, calls } = setup([() => reply(401, { error: 'Not authenticated' })], { current: 'old' });
  const err = await rejection(api('/x'));
  assert.equal(err.status, 401);
  assert.equal(err.message, 'Not authenticated');
  assert.equal(calls.length, 1);
});

test('a refresh that fails on the network is reported as offline', async () => {
  const { api } = setup([() => reply(401, {})], {
    current: 'old',
    next: async () => {
      throw new Error('network');
    },
  });
  assert.equal((await rejection(api('/x'))).status, 0);
});

test('requests that fail together share one refresh', async () => {
  const unauthorised = () => reply(401, {});
  const ok = () => reply(200, {});
  const { api, refreshCount } = setup([unauthorised, unauthorised, ok, ok], {
    current: 'old',
    next: () => new Promise((resolve) => setTimeout(() => resolve('new'), 5)),
  });
  await Promise.all([api('/a'), api('/b')]);
  assert.equal(refreshCount(), 1);
});

test('a token refreshed elsewhere is reused without refreshing again', async () => {
  const tokens: { current: string | null } = { current: 'old' };
  const { api, calls, refreshCount } = setup(
    [
      () => {
        tokens.current = 'new';
        return reply(401, {});
      },
      () => reply(200, {}),
    ],
    tokens,
  );
  await api('/x');
  assert.equal(refreshCount(), 0);
  assert.equal(calls[1].auth, 'Bearer new');
});

test('the first field error wins over "Validation failed", and all are kept', async () => {
  const details = { pricePaise: ['Price must be at least ₹99 (9900 paise)'] };
  const { api } = setup([() => reply(400, { error: 'Validation failed', details })], { current: 'a' });
  const err = await rejection(api('/x'));
  assert.equal(err.message, 'Price must be at least ₹99 (9900 paise)');
  assert.deepEqual(err.details, details);
});

test('server message and code are passed through', async () => {
  const { api } = setup(
    [() => reply(400, { error: 'Set a price before enabling this service', code: 'PRICE_REQUIRED' })],
    { current: 'a' },
  );
  const err = await rejection(api('/x'));
  assert.equal(err.message, 'Set a price before enabling this service');
  assert.equal(err.code, 'PRICE_REQUIRED');
});

test('a non-JSON error page gets a readable message', async () => {
  const { api } = setup([() => new Response('<html>', { status: 502 })], { current: 'a' });
  const err = await rejection(api('/x'));
  assert.equal(err.status, 502);
  assert.match(err.message, /having trouble/);
});

test('a success that is not JSON is an error, not empty data', async () => {
  const { api } = setup([() => new Response('<html>', { status: 200 })], { current: 'a' });
  assert.equal((await rejection(api('/x'))).status, 200);
});

test('an unreachable server is status 0', async () => {
  const { api } = setup(
    [
      () => {
        throw new TypeError('Network request failed');
      },
    ],
    { current: 'a' },
  );
  assert.equal((await rejection(api('/x'))).status, 0);
});

/** Answers only by being aborted, like a stalled server. */
const stalled = (_url: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, rejectIt) => {
    init?.signal?.addEventListener('abort', () => rejectIt(new Error('aborted')));
  });

test('a server that never answers is given up on after 30 seconds, and says it is slow', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const api = createApiClient({
      baseUrl: 'https://api.test',
      fetch: stalled,
      getToken: async () => null,
      refreshToken: async () => null,
    });
    let settled = false;
    const failed = rejection(api('/x')).finally(() => {
      settled = true;
    });
    await new Promise(setImmediate);
    mock.timers.tick(29_999);
    await new Promise(setImmediate);
    assert.equal(settled, false);
    mock.timers.tick(1);
    const err = await failed;
    assert.equal(err.status, 0);
    assert.equal(err.message, 'Server slow hai, dobara try karo');
  } finally {
    mock.timers.reset();
  }
});

test('a body that stalls after the headers times out too', async () => {
  const api = createApiClient({
    baseUrl: 'https://api.test',
    timeoutMs: 10,
    fetch: async (url, init) =>
      ({ status: 200, ok: true, text: () => stalled(url, init) }) as unknown as Response,
    getToken: async () => null,
    refreshToken: async () => null,
  });
  assert.equal((await rejection(api('/x'))).message, 'Server slow hai, dobara try karo');
});

test('being offline is not blamed on the server', async () => {
  const { api } = setup(
    [
      () => {
        throw new TypeError('Network request failed');
      },
    ],
    { current: 'a' },
  );
  assert.match((await rejection(api('/x'))).message, /Check your connection/);
});

test('a refusal keeps the numbers that came with it', async () => {
  const { api } = setup(
    [() => reply(402, { error: 'x', code: 'BALANCE_EXHAUSTED', closed: false, graceSecondsRemaining: 90 })],
    { current: 'a' },
  );
  assert.equal((await rejection(api('/x'))).body?.graceSecondsRemaining, 90);
});

test('sign-in requests to Supabase time out as well', async () => {
  const slow = withTimeout(stalled, 10);
  await assert.rejects(slow('https://auth.test'), /Server slow hai/);
  const quick = withTimeout(async () => reply(200, { ok: 1 }), 10);
  assert.equal((await quick('https://auth.test')).status, 200);
});
