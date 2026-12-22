import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { festivalDelay } from '../src/Component/common/festivalSchedule.js';

test('calculates a conservative deadline using server time and response latency', () => {
  assert.equal(festivalDelay('2026-12-22T10:00:05Z', '2026-12-22T10:00:00Z', 1000), 4000);
  assert.equal(festivalDelay('2026-12-22T10:00:00Z', '2026-12-22T10:00:00Z', 0), 0);
  assert.equal(festivalDelay('2026-12-22T09:59:59Z', '2026-12-22T10:00:00Z', 0), 0);
});

test('rejects missing or invalid server schedule times', () => {
  assert.equal(festivalDelay(null, '2026-12-22T10:00:00Z'), null);
  assert.equal(festivalDelay('2026-12-22T10:00:00Z', 'invalid'), null);
});
