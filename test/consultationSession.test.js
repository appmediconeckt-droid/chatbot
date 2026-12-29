import test from 'node:test';
import assert from 'node:assert/strict';
import { isAppointmentSessionOpen, minutesLeft, sessionSummary } from '../src/Component/common/session/sessionState.js';

const now = Date.parse('2026-12-29T10:00:00Z');
const visit = extra => ({ status: 'confirmed', consultation_mode: 'video', date: '2026-12-29T09:30:00Z', ...extra });
const open = (extra, options) => isAppointmentSessionOpen(visit(extra), { now, ...options });

test('opens from the appointment time until the user completes it', () => {
  assert.equal(open(), true);
  assert.equal(open({ date: '2026-12-29T10:09:00Z' }), true);
  assert.equal(open({ date: '2026-12-29T11:00:00Z' }), false);
  assert.equal(open({ date: '2026-12-26T09:30:00Z' }), false);
  assert.equal(open({ date: '2026-12-26T09:30:00Z', session_started_at: '2026-12-26T09:31:00Z' }), true);
  for (const status of ['pending', 'completed', 'canceled']) assert.equal(open({ status }), false);
});
test('doctor sessions need an online appointment', () => {
  assert.equal(open({}, { doctor: true }), true);
  assert.equal(open({ consultation_mode: 'in-clinic' }, { doctor: true }), false);
  assert.equal(open({ consultation_mode: undefined }, { doctor: true }), false);
});
test('a doctor appointment closes when its minutes are used', () => {
  assert.equal(open({ session_used_seconds: 3000 }, { doctor: true }), true);
  assert.equal(open({ session_used_seconds: 3600 }, { doctor: true }), false);
});
test('shows the talk time left, whatever the date', () => {
  const session = { open: true, minutes: 45, remainingSeconds: 1920, startedAt: '2026-12-01T09:30:00Z' };
  assert.equal(sessionSummary(session, { now }).title, '32 of 45 min left');
  assert.equal(minutesLeft({ ...session, loadedAt: now - 120000 }, now), 32);
  assert.equal(minutesLeft({ ...session, counting: true, loadedAt: now - 120000 }, now), 30);
  assert.equal(sessionSummary({ ...session, remainingSeconds: 290 }, { now }).title, 'Only 5 min left');
});
test('says what to do when the minutes are finished', () => {
  const used = { open: false, status: 'used_up', minutes: 45, remainingSeconds: 0 };
  assert.match(sessionSummary(used).detail, /new package/);
  assert.match(sessionSummary({ ...used, doctor: true }).detail, /new appointment/);
  assert.equal(minutesLeft({ open: true }), null);
  assert.equal(sessionSummary({ open: false, status: 'completed' }, { now }).tone, 'closed');
  assert.equal(sessionSummary(null), null);
});
