import test from 'node:test';
import assert from 'node:assert/strict';
import { cancellationNotice, indiaDate, nextAvailabilityError } from '../src/utils/nextAvailability.js';

const now = Date.parse('2026-12-28T12:00:00+05:30');
const next_availability = { date: '2026-12-28', startTime: '17:00', endTime: '19:30' };

test('uses the India date', () => assert.equal(indiaDate(Date.parse('2026-12-27T20:00:00Z')), '2026-12-28'));
test('checks the offered time', () => {
  assert.equal(nextAvailabilityError(next_availability, now), '');
  assert.match(nextAvailabilityError({ ...next_availability, endTime: '' }, now), /from and until/);
  assert.match(nextAvailabilityError({ ...next_availability, endTime: '16:00' }, now), /after the start/);
  assert.match(nextAvailabilityError({ ...next_availability, startTime: '09:00', endTime: '11:00' }, now), /future/);
});
test('shows the message and the time, and allows booking until the time is over', () => {
  const row = { status: 'canceled', cancellation_reason: 'I am not available', next_availability };
  assert.deepEqual(cancellationNotice(row, now), { message: 'I am not available', date: '2026-12-28', time: '5:00 PM – 7:30 PM', canBook: true });
  assert.equal(cancellationNotice(row, now + 86400000).canBook, false);
});
test('hides internal codes and active appointments', () => {
  assert.equal(cancellationNotice({ status: 'canceled', cancellation_reason: 'PATIENT_REQUEST' }, now), null);
  assert.equal(cancellationNotice({ status: 'pending', next_availability }, now), null);
});
