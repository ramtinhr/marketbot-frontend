import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedRoute } from '../src/lib/gateway-policy.ts';
import { safeNext, validIban } from '../src/lib/validation.ts';
test('customer gateway allows documented operations and excludes admin and arbitrary paths', () => {
  for (const [method, path] of [
    ['GET', 'wallet'],
    ['POST', 'auth/web/send'],
    ['POST', 'auth/web/verify'],
    ['GET', 'market/USDT_IRT'],
    ['GET', 'trade/pairs'],
    ['GET', 'trade/candles'],
    ['POST', 'orders/0a0b-1/cancel'],
    ['DELETE', 'bank-accounts/123'],
  ])
    assert.equal(allowedRoute(method, path), true, `${method} ${path}`);
  for (const [method, path] of [
    ['GET', '../admin'],
    ['GET', 'https://example.com'],
    ['POST', 'users/1'],
    ['GET', 'admin'],
    ['POST', 'market/USDT_IRT'],
    ['POST', 'trade/candles'],
    ['PUT', 'wallet'],
    ['GET', 'market/%2e%2e'],
    ['GET', 'auth/web/verify'],
    ['POST', 'auth/telegram'],
  ])
    assert.equal(allowedRoute(method, path), false, `${method} ${path}`);
});
test('post-login redirect remains on this application', () => {
  assert.equal(safeNext('/wallet?action=deposit'), '/wallet?action=deposit');
  for (const url of ['https://evil.example', '//evil.example', '/\\evil.example', null])
    assert.equal(safeNext(url), '/dashboard');
});
test('Iranian IBAN validation checks the country, length, and checksum', () => {
  assert.equal(validIban('IR820540102680020817909002'), true);
  assert.equal(validIban('IR82 0540 1026 8002 0817 9090 02'), true);
  assert.equal(validIban('IR820540102680020817909003'), false);
  assert.equal(validIban('DE820540102680020817909002'), false);
});

test('crypto gateway permits customer funding routes but never admin review or arbitrary methods', () => {
  for (const [method, path] of [
    ['GET', 'crypto/assets'],
    ['GET', 'crypto/deposits'],
    ['GET', 'crypto/withdrawals'],
    ['POST', 'crypto/deposit-address'],
    ['POST', 'crypto/deposits'],
    ['POST', 'crypto/withdrawals'],
    ['POST', 'crypto/withdrawals/0a0b-1/cancel'],
  ])
    assert.equal(allowedRoute(method, path), true, `${method} ${path}`);
  for (const [method, path] of [
    ['POST', 'crypto/withdrawals/0a0b-1/approve'],
    ['POST', 'crypto/withdrawals/0a0b-1/paid'],
    ['GET', 'backoffice/v1/crypto/withdrawals'],
    ['DELETE', 'crypto/withdrawals/1'],
    ['GET', 'crypto/deposit-address'],
    ['POST', 'crypto/withdrawals/../cancel'],
  ])
    assert.equal(allowedRoute(method, path), false, `${method} ${path}`);
});

test('payment gateway exposes only customer use cases and keeps webhook secret paths private', () => {
  for (const [method, path] of [
    ['GET', 'payments/config'],
    ['GET', 'payments'],
    ['GET', 'payments/abc-123'],
    ['POST', 'payments'],
    ['POST', 'payments/abc-123/confirm'],
  ])
    assert.equal(allowedRoute(method, path), true, `${method} ${path}`);
  for (const [method, path] of [
    ['POST', 'payments/webhook/payment_intents'],
    ['POST', 'payments/config'],
    ['DELETE', 'payments/abc-123'],
    ['GET', 'payments/abc-123/confirm'],
    ['POST', 'payment-intents'],
    ['POST', 'payments/../confirm'],
  ])
    assert.equal(allowedRoute(method, path), false, `${method} ${path}`);
});
