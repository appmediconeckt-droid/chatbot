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
