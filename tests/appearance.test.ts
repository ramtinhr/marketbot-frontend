import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appearanceCookieValue,
  defaultAppearance,
  designs,
  modes,
  readAppearance,
} from '../src/lib/appearance.ts';

test('all portal designs support light, dark and system modes', () => {
  for (const design of Object.keys(designs))
    for (const mode of Object.keys(modes))
      assert.deepEqual(readAppearance(design + '.' + mode), { design, mode });
});
test('unrecognized appearance preferences restore the default', () => {
  for (const value of [
    undefined,
    '',
    'modern',
    'classic.sepia',
    '__proto__.dark',
    'aurora.dark.extra',
    'compact.constructor',
  ])
    assert.deepEqual(readAppearance(value), defaultAppearance);
});
test('only the appearance preference is shared across the production site and portal', () => {
  for (const host of [
    'parscryptoexchange.com',
    'www.parscryptoexchange.com',
    'portal.parscryptoexchange.com',
  ]) {
    assert.match(
      appearanceCookieValue({ design: 'compact', mode: 'dark' }, host, true),
      /^pce_theme=compact\.dark; .*Secure; Domain=parscryptoexchange\.com$/,
    );
  }
  for (const host of [
    'localhost',
    'test.parscryptoexchange.com',
    'parscryptoexchange.com.example.org',
  ]) {
    assert.doesNotMatch(appearanceCookieValue(defaultAppearance, host, true), /Domain=/);
  }
});
