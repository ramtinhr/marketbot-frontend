import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultAppearance, designs, modes, readAppearance } from '../src/lib/appearance.ts';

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
