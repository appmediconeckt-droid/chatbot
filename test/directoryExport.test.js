import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDirectoryCsv, patientExportColumns, appointmentExportColumns, followUpExportColumns } from '../src/utils/directoryExport.js';

test('patient export includes every supplied record and directory visit totals', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ id: i, name: `Patient ${i}`, records: [{ doctor: 'Dr. Arun' }, {}] }));
  const csv = buildDirectoryCsv(rows, patientExportColumns);
  assert.equal(csv.split('\r\n').length, 13);
  assert.ok(csv.includes('"Patient 11"'));
  assert.ok(csv.includes('"Dr. Arun","2"'));
  assert.ok(!csv.includes('undefined'));
});

test('appointment export preserves dates and escapes CSV and spreadsheet formulas', () => {
  const csv = buildDirectoryCsv([{ patientName: 'अरुण, "A"', rawDate: '2026-11-17', test: '=1+1', password: 'secret' }], appointmentExportColumns);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"अरुण, ""A"""'));
  assert.ok(csv.includes('"2026-11-17"'));
  assert.ok(csv.includes('"\'=1+1"'));
  assert.ok(!csv.includes('secret'));
});

test('follow-up export includes all supplied rows, dates, priority and escaped notes', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    name: `Patient ${i}`, followUpDate: '2026-11-20', doctor: 'Dr. Arun',
    followUpType: 'consultation', followUpStatus: 'pending', notes: 'Review, "progress"',
  }));
  const csv = buildDirectoryCsv(rows, followUpExportColumns);
  assert.equal(csv.split('\r\n').length, 13);
  assert.ok(csv.includes('"Patient 11"'));
  assert.ok(csv.includes('"2026-11-20","Dr. Arun","Medium","pending"'));
  assert.ok(csv.includes('"Review, ""progress"""'));
});
