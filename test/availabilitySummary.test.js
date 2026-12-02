import test from 'node:test';
import assert from 'node:assert/strict';
import { dateAvailability, specificDatesForWeekdays, weekdayForDate } from '../src/Component/DoctorDashboard/Calendar/availabilitySummary.js';

test('a date shows both the matching weekly schedule and date-specific ranges', () => {
  const weekly = [{ start: '09:00', end: '10:00' }];
  const specific = [{ start: '15:00', end: '16:00' }];
  assert.deepEqual(dateAvailability('2026-11-23', { '2026-11-23': { ranges: specific } }, { 1: weekly }), { blocked: false, weekly, specific });
  assert.equal(weekdayForDate('2026-02-30'), null);
});

test('selected weekdays show matching future date schedules including unavailable dates', () => {
  const map = { '2026-11-23': { ranges: [{ start: '09:00' }] }, '2026-11-30': { ranges: [{ start: '10:00' }], blocked: true }, '2026-11-24': { ranges: [{ start: '11:00' }] }, '2026-11-16': { ranges: [{ start: '08:00' }] } };
  assert.deepEqual(specificDatesForWeekdays(map, [1], '2026-11-18').map(item => [item.date, item.blocked]), [['2026-11-23', false], ['2026-11-30', true]]);
});
