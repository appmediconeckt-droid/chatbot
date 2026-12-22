import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { backgroundFromPixels } from '../src/Component/common/festivalPalette.js';

test('creates a light tint from banner colors', () => {
  const pixels = new Uint8ClampedArray(Array.from({ length: 16 }, () => [20, 150, 100, 255]).flat());
  const result = backgroundFromPixels(pixels, 4, 4);
  const channels = result.match(/\d+/g).map(Number);
  assert.ok(channels.every(value => value >= 219));
  assert.ok(channels[1] > channels[0]);
});

test('uses fallback for transparent and neutral images', () => {
  assert.equal(backgroundFromPixels(new Uint8ClampedArray(16 * 4), 4, 4), null);
  const white = new Uint8ClampedArray(Array.from({ length: 16 }, () => [255, 255, 255, 255]).flat());
  assert.equal(backgroundFromPixels(white, 4, 4), null);
});
