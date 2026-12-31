import test from 'node:test';
import assert from 'node:assert/strict';
import { areCallsClosed, isAppointmentSessionOpen, minuteRateOf, minutesLeft, sessionPrompt, sessionSummary } from '../src/Component/common/session/sessionState.js';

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
  assert.equal(open({ allotted_seconds: 600, session_used_seconds: 300 }, { doctor: true }), true);
  assert.equal(open({ allotted_seconds: 600, session_used_seconds: 595 }, { doctor: true }), false);
});
test('chat opens on confirmation and calls at the appointment time', () => {
  const session = { open: true, minutes: 60, remainingSeconds: 3600, callsOpenAt: '2026-12-30T09:20:00Z' };
  assert.equal(areCallsClosed(session, now), true);
  assert.match(sessionSummary(session, { now }).title, /chat is open/);
  assert.equal(areCallsClosed(session, Date.parse('2026-12-30T09:21:00Z')), false);
  assert.equal(areCallsClosed({ open: true }, now), false);
  assert.equal(areCallsClosed(null, now), false);
});
test('shows the talk time left, whatever the date', () => {
  const session = { open: true, minutes: 45, remainingSeconds: 1920, startedAt: '2026-12-01T09:30:00Z' };
  assert.equal(sessionSummary(session, { now }).title, '32 of 45 min left');
  assert.equal(minutesLeft({ ...session, loadedAt: now - 120000 }, now), 32);
  assert.equal(minutesLeft({ ...session, counting: true, loadedAt: now - 120000 }, now), 30);
  assert.equal(sessionSummary({ ...session, remainingSeconds: 290 }, { now }).title, '5 of 45 min left');
  assert.equal(sessionSummary({ ...session, remainingSeconds: 110 }, { now }).title, 'Only 2 min left');
});
test('says what to do when the minutes are finished', () => {
  const used = { open: false, status: 'used_up', minutes: 45, remainingSeconds: 0 };
  assert.match(sessionSummary(used).detail, /Book an appointment/);
  assert.match(sessionSummary({ ...used, doctor: true }).detail, /new appointment/);
  assert.equal(minutesLeft({ open: true }), null);
  assert.equal(sessionSummary({ open: false, status: 'completed' }, { now }).tone, 'closed');
  assert.equal(sessionSummary(null), null);
});
test('asks to continue or end two minutes before the time is over', () => {
  const session = { open: true, minutes: 45, remainingSeconds: 130, walletBalance: 100, overtime: { rate: 10, accepted: false } };
  assert.equal(sessionPrompt(session, now), null);
  assert.deepEqual(sessionPrompt({ ...session, remainingSeconds: 120 }, now), { kind: 'continue', rate: 10, balance: 100, short: false, minutes: 2 });
  // During a call the time runs on without a new answer from the server.
  assert.equal(sessionPrompt({ ...session, counting: true, loadedAt: now - 15000 }, now).minutes, 2);
  assert.equal(sessionPrompt({ ...session, remainingSeconds: 60, walletBalance: 5 }, now).short, true);
  assert.equal(sessionPrompt({ ...session, remainingSeconds: 0, overtime: { rate: 10, accepted: false, waiting: true } }, now).minutes, 0);
  // The consultant has no wallet balance in the state and is not asked.
  assert.equal(sessionPrompt({ ...session, remainingSeconds: 60, walletBalance: undefined }, now), null);
});
test('asks for money only when the wallet runs low in per-minute time', () => {
  const session = { open: true, remainingSeconds: null, walletBalance: 100, overtime: { rate: 10, accepted: true, active: true, minutes: 3, amount: 30 } };
  assert.equal(sessionPrompt(session, now), null);
  assert.equal(sessionPrompt({ ...session, walletBalance: 15 }, now).empty, false);
  assert.equal(sessionPrompt({ ...session, walletBalance: 5, overtime: { ...session.overtime, needsPayment: true } }, now).empty, true);
  assert.match(sessionSummary(session, { now }).detail, /3 min paid so far \(\u20b930\)/);
  assert.equal(minuteRateOf({ consultationFee: 800, sessionMinutes: 45 }), 17.78);
  assert.equal(minuteRateOf({ consultationFee: 800, perMinuteRate: 12 }), 12);
});
