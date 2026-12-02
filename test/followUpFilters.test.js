import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterFollowUps } from '../src/Component/DoctorDashboard/Follow-Up/followUpFilters.js';

const rows = [
  { name: 'Asha', followUpDate: '2026-11-15', doctor: 'Dr A', followUpStatus: 'pending', followUpType: 'routine' },
  { name: 'Bala', followUpDate: '2026-11-16', doctor: 'Dr B', followUpStatus: 'completed', followUpType: 'urgent' },
  { name: 'Chitra', followUpDate: '2026-11-17', doctor: 'Dr A', followUpStatus: 'pending', followUpType: 'routine' },
  { name: 'Missing date', followUpDate: null },
];
test('date range includes both boundaries and supports open ends', () => {
  assert.deepEqual(filterFollowUps(rows, { dateFrom: '2026-11-15', dateTo: '2026-11-16' }).map(r => r.name), ['Asha', 'Bala']);
  assert.deepEqual(filterFollowUps(rows, { dateFrom: '2026-11-17' }).map(r => r.name), ['Chitra']);
  assert.deepEqual(filterFollowUps(rows, { dateTo: '2026-11-15' }).map(r => r.name), ['Asha']);
});
test('doctor, status, priority and search combine with dates', () => {
  assert.deepEqual(filterFollowUps(rows, { dateFrom: '2026-11-15', filterDoctor: 'Dr A', filterStatus: 'pending', filterType: 'routine', searchTerm: ' CHITRA ' }).map(r => r.name), ['Chitra']);
});
test('invalid ranges show no results and cleared filters restore rows', () => {
  assert.deepEqual(filterFollowUps(rows, { dateFrom: '2026-11-17', dateTo: '2026-11-15' }), []);
  assert.deepEqual(filterFollowUps(rows), rows);
});
