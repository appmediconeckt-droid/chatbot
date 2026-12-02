import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesTransactionDate } from '../src/Component/DoctorDashboard/Earnings/transactionDate.js';

test('transaction date matches the local day displayed in the wallet', () => {
  assert.equal(matchesTransactionDate(new Date(2026, 10, 16, 0, 0), '2026-11-16'), true);
  assert.equal(matchesTransactionDate(new Date(2026, 10, 16, 23, 59), '2026-11-16'), true);
  assert.equal(matchesTransactionDate(new Date(2026, 10, 17, 0, 0), '2026-11-16'), false);
  assert.equal(matchesTransactionDate('invalid', '2026-11-16'), false);
  assert.equal(matchesTransactionDate(null, '2026-11-16'), false);
});

test('clearing the date includes transactions again', () => {
  assert.equal(matchesTransactionDate('2026-11-16T12:00:00Z', ''), true);
  assert.equal(matchesTransactionDate(null, ''), true);
});
