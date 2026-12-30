import test from 'node:test';
import assert from 'node:assert/strict';
import { slotsToWindows } from '../src/utils/unavailableSlots.js';
import { dateAvailability, previewDates, specificDatesForWeekdays, weekDates, weekdayForDate } from '../src/Component/DoctorDashboard/Calendar/availabilitySummary.js';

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

test('slot preview continues into the next month near month end', () => {
  const dates = previewDates(2026, 11, '2026-12-30');
  assert.deepEqual([dates.length, dates[0], dates.at(-1)], [30, '2026-12-30', '2027-01-28']);
  assert.deepEqual([previewDates(2027, 1, '2026-12-30').length, previewDates(2026, 10, '2026-12-30').length], [28, 0]);
});

test('a week runs Sunday to Saturday from today and crosses months', () => {
  assert.deepEqual(weekDates('2026-12-31', '2026-12-30'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(weekDates('2027-01-06', '2026-12-30').length, 7);
});

test('ticked slots join only when they touch on the same date', () => {
  const slot = (date, start) => ({ date, start, duration: 15 });
  assert.deepEqual(slotsToWindows([slot('2027-01-01', 615), slot('2027-01-01', 600), slot('2027-01-01', 645), slot('2027-01-02', 660)]), [
    { date: '2027-01-01', start_time: '10:00', end_time: '10:30' }, { date: '2027-01-01', start_time: '10:45', end_time: '11:00' },
    { date: '2027-01-02', start_time: '11:00', end_time: '11:15' }]);
});
