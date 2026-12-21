import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indiaDay, appointmentDate, consultantDashboardData } from '../src/Component/counselor-dashboard/Tab/CounselorDashboard/consultantDashboardData.js';

test('uses India calendar dates for appointment and earnings summaries', () => {
  const now = Date.parse('2026-12-19T06:00:00Z');
  assert.equal(indiaDay('2026-12-18T20:00:00Z'), '2026-12-19');
  assert.equal(indiaDay('2026-12-19'), '2026-12-19');
  const appointments = [
    { date: '2026-12-19T07:00:00Z', status: 'confirmed' },
    { date: '2026-12-19T02:00:00Z', status: 'completed' },
    { date: '2026-12-18T10:00:00Z', status: 'completed' },
  ];
  const earnings = [
    { createdAt: '2026-12-19T02:00:00Z', earningAmount: 200 },
    { createdAt: '2026-12-05T02:00:00Z', earningAmount: 50 },
    { createdAt: '2026-11-05T02:00:00Z', earningAmount: 400 },
  ];
  const summary = consultantDashboardData(appointments, earnings, now);
  assert.equal(summary.todayAppointments.length, 2);
  assert.equal(summary.completed, 1);
  assert.equal(summary.next, appointments[0]);
  assert.equal(summary.todayEarnings, 200);
  assert.equal(summary.monthEarnings, 250);
});

test('handles split appointment dates and empty data', () => {
  assert.equal(appointmentDate({ appointment_date: '2026-12-19', appointment_time: '12:30' }), '2026-12-19T12:30+05:30');
  const result = consultantDashboardData(null, null, Date.parse('2026-12-19T06:00:00Z'));
  assert.equal(result.todayAppointments.length, 0);
  assert.equal(result.todayEarnings, 0);
  assert.equal(result.next, undefined);
});
