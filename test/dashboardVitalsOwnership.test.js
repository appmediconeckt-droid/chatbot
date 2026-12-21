import test from 'node:test';
import assert from 'node:assert/strict';
import { ownedVitals } from '../src/Component/UserDashboard/Tab/Appointment/appointmentOwnership.js';

test('only displays vitals for a matching appointment owned by the logged-in patient', () => {
  const snapshot = { source: 'walkin', appointmentId: 'visit-1', vitals: { pulse: 70 } };
  const own = { id: 'visit-1', patient_id: 'patient-1', appointment_type: 'walkin' };
  assert.equal(ownedVitals(snapshot, [own], 'patient-1'), snapshot);
  assert.equal(ownedVitals(snapshot, [{ ...own, patient_id: 'patient-2' }], 'patient-1'), null);
  assert.equal(ownedVitals(snapshot, [{ ...own, patient_id: undefined }], 'patient-1'), null);
  assert.equal(ownedVitals(snapshot, [{ ...own, appointment_type: 'online' }], 'patient-1'), null);
  assert.equal(ownedVitals(snapshot, [], 'patient-1'), null);
});
