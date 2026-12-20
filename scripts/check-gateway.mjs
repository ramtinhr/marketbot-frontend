// Exercise the real Next.js gateway against a disposable local API, never production.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
const { WebSocketServer } = createRequire(import.meta.url)('next/dist/compiled/ws');
import { spawn } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
const token = 'disposable-test-session';
let receivedAuthorization;
let receivedIp;
let receivedKey;
const mock = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/v1/auth/web/send' && JSON.parse(body || '{}').phone === 'missing-route') {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'POST /v1/auth/web/send not found' }));
    return;
  }
  if (req.url === '/v1/auth/web/send' && JSON.parse(body || '{}').phone === 'proxy-failure') {
    res.writeHead(503, { 'Content-Type': 'text/html' });
    res.end('<html>Service unavailable</html>');
    return;
  }
  if (req.url === '/v1/auth/web/send') {
    res.end(JSON.stringify({ challenge_id: 'test-challenge', resend_in: 60, expires_in: 120 }));
    return;
  }
  if (req.url === '/v1/auth/signup/phone/verify') {
    res.end(JSON.stringify({ signup_token: 'a'.repeat(43) }));
    return;
  }
  if (req.url === '/v1/auth/signup/complete') {
    assert.equal(JSON.parse(body).signup_token, 'a'.repeat(43));
    res.writeHead(201);
    res.end(JSON.stringify({ token }));
    return;
  }
  if (req.url === '/v1/auth/web/verify') {
    res.end(
      JSON.stringify({
        status: 'ok',
        token,
        user: { id: 1, phone: '+989121234567' },
        verified: true,
      }),
    );
    return;
  }
  receivedAuthorization = req.headers.authorization;
  receivedKey = req.headers['idempotency-key'];
  receivedIp = req.headers['x-forwarded-for'];
  if (req.url === '/v1/me' && req.headers.authorization === 'Bearer expired-session') {
    res.writeHead(401);
    res.end(JSON.stringify({ code: 'unauthorized' }));
    return;
  }
  if (req.url === '/v1/me' && req.headers.authorization === 'Bearer unverified-session') {
    res.end(JSON.stringify({ user: { id: 1 }, verified: false }));
    return;
  }
  if (req.url === '/v1/auth/logout') {
    if (!body && req.headers['content-type'] === 'application/json') {
      res.writeHead(400);
      res.end(JSON.stringify({ code: 'FST_ERR_CTP_EMPTY_JSON_BODY' }));
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }
  res.end(JSON.stringify({ user: { id: 1 }, verified: true }));
});
const wsServer = new WebSocketServer({ noServer: true });
mock.on('upgrade', (req, socket, head) => {
  assert.equal(req.url, '/v1/market/ws');
  assert.match(req.headers.cookie || '', /marketbot_customer_session=/);
  wsServer.handleUpgrade(req, socket, head, (ws) => {
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      assert.equal(msg.symbol, 'USDT_IRT');
      ws.send(JSON.stringify({ type: 'depth', depth: { symbol: msg.symbol, bids: [], asks: [] } }));
    });
  });
});
await new Promise((resolve) => mock.listen(0, '127.0.0.1', resolve));
const backendPort = mock.address().port;
const port = 3302;
const origin = `http://127.0.0.1:${port}`;
const next = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', String(port)],
  {
    env: {
      ...process.env,
      NEXT_BUILD_DIR: '.next-gateway-test',
      MARKETBOT_API_URL: `http://127.0.0.1:${backendPort}`,
      MARKETBOT_APP_ORIGIN: origin,
      MARKETBOT_DEMO_MODE: 'false',
      MARKETBOT_TRUST_INGRESS: 'false',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
let output = '';
next.stdout.on('data', (s) => (output += s));
next.stderr.on('data', (s) => (output += s));
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(origin + '/api/gateway/me');
      if (r.status === 401) {
        ready = true;
        break;
      }
    } catch {}
    await setTimeout(200);
  }
  assert.ok(ready, output);
  for (const [query, destination] of [
    ['', '/dashboard'],
    ['?next=%2Fwallet%3Faction%3Ddeposit', '/wallet?action=deposit'],
    ['?next=%2Flogin', '/dashboard'],
    ['?next=https%3A%2F%2Fevil.example', '/dashboard'],
  ]) {
    const login = await fetch(origin + '/login' + query, {
      headers: { Cookie: `marketbot_customer_session=${token}` },
      redirect: 'manual',
    });
    assert.equal(login.status, 307);
    assert.equal(
      new URL(login.headers.get('location'), origin).pathname +
        new URL(login.headers.get('location'), origin).search,
      destination,
    );
    assert.match(login.headers.get('cache-control'), /no-store/);
    assert.equal(receivedAuthorization, `Bearer ${token}`);
  }
  for (const sessionToken of ['', 'expired-session', 'unverified-session']) {
    const login = await fetch(origin + '/login', {
      headers: sessionToken ? { Cookie: `marketbot_customer_session=${sessionToken}` } : {},
      redirect: 'manual',
    });
    assert.equal(login.status, 200);
    assert.match(await login.text(), /data-ui="login-layout"/);
    if (sessionToken === 'expired-session')
      assert.match(
        login.headers.get('set-cookie'),
        /marketbot_customer_session=;.*(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i,
      );
  }
  const forwardedHome = await fetch(origin + '/', {
    headers: { 'X-Forwarded-Proto': 'https' },
    redirect: 'manual',
  });
  assert.equal(forwardedHome.status, 307);
  const homeDestination = new URL(forwardedHome.headers.get('location'));
  assert.equal(homeDestination.protocol, 'http:');
  assert.equal(homeDestination.pathname, '/dashboard');
  assert.ok(['127.0.0.1', 'localhost'].includes(homeDestination.hostname));
  // Host routing must work when Next normalizes its internal URL to loopback.
  const portalHome = await fetch(origin + '/');
  assert.equal(portalHome.status, 200);
  assert.doesNotMatch(await portalHome.text(), /دنیای دارایی دیجیتال/);
  const landingHtml = await new Promise((resolve, reject) => {
    http
      .get(origin + '/', { headers: { Host: 'parscryptoexchange.com' } }, (res) => {
        assert.equal(res.statusCode, 200);
        let html = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          html += chunk;
        });
        res.on('end', () => resolve(html));
      })
      .on('error', reject);
  });
  assert.match(landingHtml, /دنیای دارایی دیجیتال/);
  assert.match(landingHtml, /https:\/\/portal.parscryptoexchange.com\/login/);
  const post = (path, body = {}, headers = {}) =>
    fetch(origin + '/api/gateway' + path, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await post('/auth/web/send', {}, { Origin: 'https://another.example' })).status,
    403,
  );
  assert.equal((await fetch(origin + '/api/gateway/admin')).status, 404);
  assert.equal((await post('/auth/telegram')).status, 404);
  const missing = await post('/auth/web/send', { phone: 'missing-route' });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'api_route_missing');
  const proxy = await post('/auth/web/send', { phone: 'proxy-failure' });
  assert.equal(proxy.status, 503);
  assert.equal((await proxy.json()).code, 'api_unavailable');
  const send = await post('/auth/web/send', { phone: '09121234567' });
  assert.equal(send.status, 200);
  const proof = await post('/auth/signup/phone/verify', { code: '123456' });
  const result = await proof.json();
  assert.ok(result.flow);
  assert.equal(result.signup_token, undefined);
  const proofCookie = proof.headers.get('set-cookie');
  assert.match(proofCookie, /HttpOnly/i);
  assert.match(proofCookie, /SameSite=strict/i);
  const signupHeaders = { Cookie: proofCookie.split(';')[0] };
  assert.equal((await post('/auth/signup/complete', { flow: 'wrong' }, signupHeaders)).status, 400);
  const signup = await post('/auth/signup/complete', { flow: result.flow }, signupHeaders);
  assert.equal(signup.status, 201);
  assert.equal((await signup.json()).token, undefined);
  assert.match(signup.headers.get('set-cookie'), /marketbot_customer_session=/);
  const verify = await post('/auth/web/verify', { challenge_id: 'test-challenge', code: '123456' });
  assert.equal(verify.status, 200);
  assert.equal(
    (await verify.json()).token,
    undefined,
    'bearer token is stripped from the browser response',
  );
  const cookie = verify.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=lax/i);
  const cookieHeader = cookie.split(';')[0];
  const me = await fetch(origin + '/api/gateway/me', {
    headers: {
      Cookie: cookieHeader,
      'x-real-ip': '203.0.113.99',
      'x-forwarded-for': '203.0.113.99',
    },
  });
  assert.equal(me.status, 200);
  assert.equal(receivedAuthorization, `Bearer ${token}`);
  assert.equal(receivedIp, undefined, 'untrusted forwarding headers are not propagated');
  const funding = await fetch(origin + '/api/gateway/crypto/deposits', {
    method: 'POST',
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'crypto-test-retry-key',
    },
    body: JSON.stringify({ asset: 'USDT', network: 'BEP20', tx_id: 'test' }),
  });
  assert.equal(funding.status, 200);
  assert.equal(receivedKey, 'crypto-test-retry-key');
  assert.equal(receivedAuthorization, `Bearer ${token}`);
  assert.equal(
    (
      await fetch(origin + '/api/gateway/crypto/withdrawals/one/approve', {
        method: 'POST',
        headers: { Origin: origin, Cookie: cookieHeader },
      })
    ).status,
    404,
  );
  const p2p = await fetch(origin + '/api/gateway/p2p/orders', {
    method: 'POST',
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'p2p-test-retry-key',
    },
    body: JSON.stringify({ amount: '1000000', description: 'disposable gateway test' }),
  });
  assert.equal(p2p.status, 200);
  assert.equal(receivedKey, 'p2p-test-retry-key');
  assert.equal(receivedAuthorization, `Bearer ${token}`);
  assert.equal(
    (
      await fetch(origin + '/api/gateway/p2p/payments/one/review', {
        method: 'POST',
        headers: { Origin: origin, Cookie: cookieHeader },
      })
    ).status,
    404,
  );
  const payment = await fetch(origin + '/api/gateway/payments', {
    method: 'POST',
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'payment-test-retry-key',
    },
    body: JSON.stringify({ amount: '10000', provider: 'payment_intents' }),
  });
  assert.equal(payment.status, 200);
  assert.equal(receivedKey, 'payment-test-retry-key');
  assert.equal(receivedAuthorization, `Bearer ${token}`);
  assert.equal(
    (
      await fetch(origin + '/api/gateway/payments/one/confirm', {
        method: 'POST',
        headers: { Origin: origin, Cookie: cookieHeader },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await fetch(origin + '/api/gateway/payments/webhook/payment_intents', {
        method: 'POST',
        headers: { Origin: origin, Cookie: cookieHeader },
      })
    ).status,
    404,
  );
  for (const [path, method] of [
    ['/orders?scope=all', 'GET'],
    ['/orders', 'POST'],
    ['/auction/orders?scope=all', 'GET'],
    ['/auction/USDT_IRT', 'GET'],
    ['/auction/orders/cancel-all', 'POST'],
  ]) {
    const response = await fetch(origin + '/api/gateway' + path, {
      method,
      headers: {
        Origin: origin,
        Cookie: cookieHeader,
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(method === 'POST' ? { body: '{}' } : {}),
    });
    assert.equal(response.status, 200, `${method} ${path}`);
    assert.equal(receivedAuthorization, `Bearer ${token}`);
  }
  const { WebSocket: TestSocket } = createRequire(import.meta.url)('next/dist/compiled/ws');
  await new Promise((resolve, reject) => {
    const socket = new TestSocket(origin.replace('http:', 'ws:') + '/api/live', {
      headers: { Cookie: cookieHeader, Origin: origin },
    });
    const timeout = globalThis.setTimeout(() => {
      socket.terminate();
      reject(new Error('WebSocket proxy timed out'));
    }, 10000);
    socket.on('open', () => socket.send(JSON.stringify({ type: 'subscribe', symbol: 'USDT_IRT' })));
    socket.on('message', (raw) => {
      assert.equal(JSON.parse(String(raw)).type, 'depth');
      clearTimeout(timeout);
      socket.close();
      resolve();
    });
    socket.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  const logout = await fetch(origin + '/api/gateway/auth/logout', {
    method: 'POST',
    headers: { Origin: origin, Cookie: cookieHeader, 'Content-Type': 'application/json' },
  });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0|Expires=Thu, 01 Jan 1970/i);
  console.log(
    'PASS: gateway cookies, bearer isolation, same-origin writes, route allowlist, forwarding policy, logout',
  );
} catch (error) {
  console.error(output.slice(-5000));
  throw error;
} finally {
  next.kill('SIGTERM');
  wsServer.close();
  mock.close();
}
