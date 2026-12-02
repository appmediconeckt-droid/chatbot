import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStaffCsv } from '../src/Component/DoctorDashboard/DoctorUserManagement/staffExport.js';

test('exports every supplied staff record with CSV escaping and Unicode support', () => {
  const csv = buildStaffCsv([
    { id: '1', name: 'Arun, "Doctor"', clinicName: 'Clinic\nBranch' },
    { id: '2', name: 'अरुण' },
  ]);
  assert.ok(csv.startsWith('\uFEFF"Staff ID","Name","Email"'));
  assert.ok(csv.includes('"Arun, ""Doctor"""'));
  assert.ok(csv.includes('"Clinic\nBranch"'));
  assert.ok(csv.includes('"2","अरुण"'));
  assert.ok(!csv.includes('undefined'));
});

test('neutralizes spreadsheet formulas and excludes fields outside the export columns', () => {
  const csv = buildStaffCsv([{ name: '=1+1', email: ' @SUM(1)', password: 'secret-value' }]);
  assert.ok(csv.includes('"\'=1+1"'));
  assert.ok(csv.includes('"\' @SUM(1)"'));
  assert.ok(!csv.includes('secret-value'));
  assert.equal(buildStaffCsv([]).split('\r\n').length, 1);
});
