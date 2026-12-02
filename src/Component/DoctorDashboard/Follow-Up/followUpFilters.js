import { dateKey } from '../PatientAppointmentDetails/patientFilters.js';

export function filterFollowUps(rows, { filterStatus = 'all', filterType = 'all', searchTerm = '', dateFrom = '', dateTo = '', filterDoctor = 'all' } = {}) {
  if (dateFrom && dateTo && dateFrom > dateTo) return [];
  const term = searchTerm.trim().toLowerCase();
  return rows.filter(row => {
    if (filterStatus !== 'all' && row.followUpStatus !== filterStatus) return false;
    if (filterType !== 'all' && row.followUpType !== filterType) return false;
    if (filterDoctor !== 'all' && row.doctor !== filterDoctor) return false;
    if (dateFrom || dateTo) {
      const day = dateKey(row.followUpDate);
      if (!day || (dateFrom && day < dateFrom) || (dateTo && day > dateTo)) return false;
    }
    return !term || [row.name, row.phone, row.doctor].some(value => String(value || '').toLowerCase().includes(term));
  });
}
