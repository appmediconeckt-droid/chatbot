import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashboardIndiaDate, getDoctorDashboardSummary, getTodayCompletedAppointments, getTodayCancelledAppointments, getTodayActiveAppointments, getActiveAppointmentQueue } from '../src/Component/DoctorDashboard/Dashboard/doctorDashboardSummary.js';

const now = Date.parse('2026-10-10T12:00:00+05:30');
test('cancelled dashboard tab includes only today online, walk-in and emergency appointments', () => {
  const records = [
    { id: 'online', appointment_date: '2026-10-10', status: 'canceled' },
    { id: 'walkin', appointmentDate: '2026-10-10', __appointmentSource: 'walkin', appointment_status: 'cancelled' },
    { id: 'emergency', date: '2026-10-10T09:00:00+05:30', priority: 'emergency', status: 'canceled' },
    { id: 'old', appointment_date: '2026-09-10', status: 'canceled', canceled_at: '2026-10-10T08:00:00Z' },
    { id: 'future', appointment_date: '2026-10-11', status: 'canceled' },
    { id: 'missing', status: 'canceled' },
    { id: 'pending', appointment_date: '2026-10-10', status: 'pending' },
  ];
  assert.deepEqual(getTodayCancelledAppointments([...records, records[0]], now).map(row => row.id), ['online', 'walkin', 'emergency']);
  assert.equal(records.length, 7);
});
test('cancelled dashboard tab rolls over at India midnight', () => {
  const records = [
    { id: 'before', status: 'canceled', date: '2026-10-10T18:29:59Z' },
    { id: 'after', status: 'canceled', date: '2026-10-10T18:30:00Z' },
  ];
  assert.deepEqual(getTodayCancelledAppointments(records, Date.parse('2026-10-10T18:29:59Z')).map(row => row.id), ['before']);
  assert.deepEqual(getTodayCancelledAppointments(records, Date.parse('2026-10-10T18:30:00Z')).map(row => row.id), ['after']);
});
test('active queue retains yesterday patients only inside their 24-hour window', () => {
  const records = [
    { id: 'emergency', priority: 'emergency', createdAt: '2026-10-09T15:00:00+05:30', appointment_date: '2026-10-09', status: 'pending' },
    { id: 'arrived', appointment_date: '2026-10-09', appointment_time: '15:00:00', status: 'confirmed', checked_in_at: '2026-10-09T18:00:00Z' },
    { id: 'closed', appointment_date: '2026-10-09', status: 'canceled' },
    { id: 'future', appointment_date: '2026-10-11', status: 'pending' },
  ];
  assert.deepEqual(getActiveAppointmentQueue(records, now).map(row => row.id), ['emergency', 'arrived']);
});
test('332-hour stale appointments never appear as live work, and expiry is exact', () => {
  const old = new Date(now - 332 * 3600000).toISOString();
  const records = ['online', 'walkin', 'emergency'].map((source, id) => ({ id, date: old, createdAt: old,
    status: 'confirmed', queue_status: 'waiting', priority: source === 'emergency' ? 'emergency' : 'normal',
    ...(source === 'walkin' ? { __appointmentSource: 'walkin', appointment_status: 'booked' } : {}) }));
  assert.deepEqual(getActiveAppointmentQueue(records, now), []);
  const fresh = { id: 'a', date: new Date(now - 86400000 + 1).toISOString(), status: 'pending' };
  assert.equal(getActiveAppointmentQueue([fresh], now).length, 1);
  assert.equal(getActiveAppointmentQueue([fresh], now + 1).length, 0);
});
test('mobile completion in snake-case timing and camel-case queue metadata is excluded', () => {
  for (const completion of [{ consultation_timing: JSON.stringify({ ended_at: new Date(now).toISOString() }) },
    { queueStatus: 'completed' }, { consultationTiming: { ended_at: new Date(now).toISOString() } }]) {
    assert.deepEqual(getActiveAppointmentQueue([{ id: 'mobile', date: new Date(now).toISOString(), status: 'confirmed', ...completion }], now), []);
  }
});
const row = (id, status = 'completed', date = '2026-10-10', changes = {}) => ({
  id, appointmentSource: 'online', status, appointmentDate: date, ...changes,
});

test('a doctor with two today completions and only old pending/emergency/payment history has no active work', () => {
  const records = [
    row('online-today', 'completed'),
    row('walkin-today', 'completed', '2026-10-10', { appointmentSource: 'walkin' }),
    row('old-pending', 'pending', '2026-10-09', { estimated_start_at: '2026-10-10T10:00:00+05:30' }),
    row('old-emergency', 'confirmed', '2026-10-09', { priority: 'emergency' }),
    row('old-skipped', 'skipped', '2026-10-09'),
    row('unpaid', 'awaiting_payment'),
    row('rejected', 'rejected'),
    { id: 'undated', status: 'pending', priority: 'emergency' },
  ];
  assert.deepEqual(getTodayActiveAppointments(records, now), []);
  assert.equal(getDoctorDashboardSummary(records, now).completedToday, 2);
  assert.equal(records.length, 8);
});

test('mobile completion signals remove appointments from the active queue without deleting history', () => {
  const records = [
    row('queue-completed', 'confirmed', '2026-10-10', { queue_status: 'completed' }),
    row('json-completed', 'pending', '2026-10-10', { consultation_timing: JSON.stringify({ state: 'completed', endedAt: '2026-10-10T06:00:00Z' }) }),
    row('timestamp-completed', 'confirmed', '2026-10-10', { consultation_ended_at: '2026-10-10T06:00:00Z' }),
    row('real-pending', 'confirmed'),
  ];
  assert.deepEqual(getTodayActiveAppointments(records, now).map(record => record.id), ['real-pending']);
  assert.equal(getTodayCompletedAppointments(records, now).length, 3);
});

test('completed tab contains only today online and walk-in completions and rolls over at India midnight', () => {
  const records = [
    row('old', 'completed', '2026-10-09'), row('today'), row('today'),
    row('walkin', 'completed', '2026-10-10', { appointmentSource: 'walkin' }),
    row('pending', 'confirmed'), row('cancelled', 'canceled'),
    row('future', 'completed', '2026-10-11'), row('invalid', 'completed', 'invalid'),
  ];
  assert.deepEqual(getTodayCompletedAppointments(records, now).map((item) => item.id), ['today', 'walkin']);
  assert.deepEqual(getTodayCompletedAppointments(records, Date.parse('2026-10-10T18:30:00Z')).map((item) => item.id), ['future']);
  assert.deepEqual(getTodayCompletedAppointments([records[0]], now), []);
});

test('53 old completions never inflate today cards or completion progress', () => {
  const history = Array.from({ length: 53 }, (_, i) => row(`old-${i}`, 'completed', '2026-10-09'));
  const stats = getDoctorDashboardSummary([...history, row('today-completed'), row('today-pending', 'confirmed')], now);
  assert.equal(stats.completedToday, 1);
  assert.equal(stats.totalToday, 2);
  assert.equal(stats.pendingToday, 1);
  assert.equal(stats.completionPercent, 50);
});

test('an empty today has zero counts even when completion history exists', () => {
  assert.deepEqual(getDoctorDashboardSummary([row('yesterday', 'completed', '2026-10-09')], now), {
    totalToday: 0, completedToday: 0, pendingToday: 0, completionPercent: 0, averageConsultMinutes: null,
  });
});

test('duplicate API and local completion entries count once by source and appointment ID', () => {
  const completed = row('same', 'completed', '2026-10-10', { apiId: 'booking' });
  const stats = getDoctorDashboardSummary([completed, { ...completed }, { ...completed }], now);
  assert.equal(stats.totalToday, 1);
  assert.equal(stats.completedToday, 1);
  assert.equal(stats.completionPercent, 100);
});

test('online/walk-in ID collisions and restarted token numbers remain distinct bookings', () => {
  const stats = getDoctorDashboardSummary([
    row(1, 'completed', '2026-10-10', { tokenNumber: 1 }),
    row(1, 'completed', '2026-10-10', { appointmentSource: 'walkin', tokenNumber: 1 }),
    row(2, 'completed', '2026-10-10', { tokenNumber: 1 }),
  ], now);
  assert.equal(stats.totalToday, 3);
  assert.equal(stats.completedToday, 3);
});

test('India date boundaries are independent of the browser timezone', () => {
  assert.equal(dashboardIndiaDate('2026-10-09T20:00:00Z'), '2026-10-10');
  assert.equal(dashboardIndiaDate('2026-10-10T19:00:00Z'), '2026-10-11');
  const stats = getDoctorDashboardSummary([
    { _id: 'early', status: 'completed', date: '2026-10-09T20:00:00Z' },
    { _id: 'tomorrow', status: 'completed', date: '2026-10-10T19:00:00Z' },
  ], now);
  assert.equal(stats.completedToday, 1);
});

test('old emergencies, missing dates, invalid dates and future bookings are not counted today', () => {
  const stats = getDoctorDashboardSummary([
    row('old-emergency', 'completed', '2026-10-09', { isEmergency: true }),
    row('missing', 'completed', undefined),
    row('invalid', 'completed', 'invalid-date'),
    row('impossible', 'completed', '2026-02-30'),
    row('future', 'confirmed', '2026-10-11'),
  ].map((item) => item.id === 'missing' ? { ...item, appointmentDate: null } : item), now);
  assert.equal(stats.totalToday, 0);
});

test('original booked date wins over estimates, createdAt and follow-up update dates', () => {
  const stats = getDoctorDashboardSummary([row('old', 'completed', '2026-10-09', {
    estimatedStartAt: '2026-10-10T10:00:00+05:30', updatedAt: '2026-10-10', createdAt: '2026-10-10',
  })], now);
  assert.equal(stats.completedToday, 0);
});

test('pending card includes booked, confirmed and skipped patients but excludes actual consultations and cancellations', () => {
  const stats = getDoctorDashboardSummary([
    row('pending', 'pending'), row('confirmed', 'confirmed'), row('skipped', 'skipped'),
    row('running', 'in-progress', '2026-10-10', { queueStatus: 'in_progress' }),
    row('started-legacy', 'confirmed', '2026-10-10', { consultationStartedAt: '2026-10-10T10:00:00+05:30' }),
    row('cancelled', 'canceled', '2026-10-10', { queueStatus: 'in_progress' }), row('done'),
  ], now);
  assert.equal(stats.totalToday, 7);
  assert.equal(stats.pendingToday, 3);
  assert.equal(stats.completedToday, 1);
});

test('average uses actual durations for today only and excludes unknown durations', () => {
  const stats = getDoctorDashboardSummary([
    row('old', 'completed', '2026-10-09', { durationMs: 120 * 60000 }),
    row('first', 'completed', '2026-10-10', { durationMs: 10 * 60000 }),
    row('second', 'completed', '2026-10-10', { durationMs: 20 * 60000 }), row('unknown'),
  ], now);
  assert.equal(stats.averageConsultMinutes, 15);
});

test('persisted actual start/end and pause history determine average when duration is absent', () => {
  const stats = getDoctorDashboardSummary([{ _id: 'actual', appointment_date: '2026-10-10', status: 'completed', consultation_timing: {
    startedAt: '2026-10-10T10:00:00+05:30', endedAt: '2026-10-10T10:20:00+05:30',
    pauses: [{ startedAt: '2026-10-10T10:05:00+05:30', endedAt: '2026-10-10T10:10:00+05:30' }],
  } }], now);
  assert.equal(stats.averageConsultMinutes, 15);
});

test('calculations leave appointment history untouched', () => {
  const rows = [row('old', 'completed', '2026-10-09'), row('today', 'confirmed')];
  const original = structuredClone(rows);
  getDoctorDashboardSummary(rows, now);
  assert.deepEqual(rows, original);
});
