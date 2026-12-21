export function indiaDay(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = name => parts.find(item => item.type === name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function appointmentDate(appointment) {
  if (appointment?.date) return appointment.date;
  const day = appointment?.appointment_date || appointment?.appointmentDate;
  const time = appointment?.appointment_time || appointment?.appointmentTime;
  return day && time ? `${String(day).slice(0, 10)}T${String(time).slice(0, 8)}+05:30` : day;
}

export function consultantDashboardData(appointments, earnings, now) {
  const today = indiaDay(now);
  const rows = Array.isArray(appointments) ? appointments : [];
  const todayAppointments = rows.filter(item => indiaDay(appointmentDate(item)) === today)
    .sort((a, b) => new Date(appointmentDate(a)) - new Date(appointmentDate(b)));
  const next = rows.filter(item => ['confirmed', 'accepted', 'booked'].includes(String(item.status || '').toLowerCase()) && new Date(appointmentDate(item)).getTime() >= now)
    .sort((a, b) => new Date(appointmentDate(a)) - new Date(appointmentDate(b)))[0];
  const earningRows = Array.isArray(earnings) ? earnings : [];
  return {
    todayAppointments,
    completed: todayAppointments.filter(item => String(item.status || '').toLowerCase() === 'completed').length,
    next,
    todayEarnings: earningRows.filter(row => indiaDay(row.createdAt) === today).reduce((sum, row) => sum + (Number(row.earningAmount) || 0), 0),
    monthEarnings: earningRows.filter(row => indiaDay(row.createdAt).slice(0, 7) === today.slice(0, 7)).reduce((sum, row) => sum + (Number(row.earningAmount) || 0), 0),
  };
}
