import test from 'node:test';
import assert from 'node:assert/strict';
import { appointmentHistoryDate, filterAppointmentHistory } from '../src/Component/UserDashboard/Tab/Appointment/appointmentHistoryFilters.js';

const rows = [
  { _id: 'a', date: '2026-11-16T19:00:00Z', token_number: 42, clinic_name: 'City Clinic', status: 'confirmed' },
  { _id: 'b', appointment_date: '2026-11-18', consultation_mode: 'Video', status: 'completed' },
  { _id: 'c', priority: 'emergency', emergency_reason: 'Urgent assistance' },
];

test('history defaults to all records, without changing their order or data', () => {
  const snapshot = JSON.stringify(rows);
  assert.deepEqual(filterAppointmentHistory(rows).map(row => row._id), ['a', 'b', 'c']);
  assert.equal(JSON.stringify(rows), snapshot);
});

test('date range includes both boundaries in the appointment timezone', () => {
  assert.equal(appointmentHistoryDate(rows[0]), '2026-11-17');
  assert.deepEqual(filterAppointmentHistory(rows, { startDate: '2026-11-17', endDate: '2026-11-18' }).map(row => row._id), ['a', 'b']);
  assert.deepEqual(filterAppointmentHistory(rows, { startDate: '2026-11-18', endDate: '2026-11-18' }).map(row => row._id), ['b']);
  assert.deepEqual(filterAppointmentHistory(rows, { endDate: '2026-11-17' }).map(row => row._id), ['a']);
});

test('search supports token, clinic and mode, and combines with date limits', () => {
  assert.deepEqual(filterAppointmentHistory(rows, { search: '42' }).map(row => row._id), ['a']);
  assert.deepEqual(filterAppointmentHistory(rows, { search: ' CITY ' }).map(row => row._id), ['a']);
  assert.deepEqual(filterAppointmentHistory(rows, { search: 'video', startDate: '2026-11-18' }).map(row => row._id), ['b']);
  assert.equal(filterAppointmentHistory(rows, { search: 'video', endDate: '2026-11-17' }).length, 0);
  assert.equal(appointmentHistoryDate({ date: 'invalid' }), '');
});
