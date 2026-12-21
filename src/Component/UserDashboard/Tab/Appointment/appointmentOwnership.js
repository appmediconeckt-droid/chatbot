const recordId = value => {
  if (value && typeof value === 'object') return String(value._id || value.id || '');
  return value == null ? '' : String(value);
};

// Defense in depth for older servers: do not display records whose owner cannot
// be verified against the current account. Server authorization remains required.
export function ownAppointments(rows, userId) {
  const owner = recordId(userId);
  if (!owner || !Array.isArray(rows)) return [];
  return rows.filter(row => {
    const ids = [row.patient_id, row.patientId, row.patient]
      .map(recordId).filter(Boolean);
    return ids.length > 0 && ids.every(id => id === owner);
  });
}

// Only show a measurement when its source visit is verifiably owned by this account.
export function ownedVitals(snapshot, rows, userId) {
  const appointmentId = recordId(snapshot?.appointmentId);
  if (!appointmentId || !['online', 'walkin'].includes(snapshot?.source)) return null;
  const match = ownAppointments(rows, userId).find(row => {
    const id = recordId(row._id || row.id);
    const source = row.appointment_type === 'walkin' || row.visitSource === 'walkin' ? 'walkin' : 'online';
    return id === appointmentId && source === snapshot.source;
  });
  return match ? snapshot : null;
}
