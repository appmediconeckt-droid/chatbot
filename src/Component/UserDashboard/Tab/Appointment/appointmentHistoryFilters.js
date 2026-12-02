export function appointmentHistoryDate(appointment) {
  const value = appointment.appointment_date || appointment.date;
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function filterAppointmentHistory(appointments, { search = '', startDate = '', endDate = '' } = {}) {
  const query = search.trim().toLowerCase();
  return appointments.filter(appointment => {
    const date = appointmentHistoryDate(appointment);
    if (startDate && (!date || date < startDate)) return false;
    if (endDate && (!date || date > endDate)) return false;
    const text = [
      appointment.token_number, appointment.tokenNumber, appointment.appointment_token,
      appointment.queue_token, appointment.token, appointment.status, appointment.appointment_type,
      appointment.clinic_name, appointment.clinic_id?.clinic_name, appointment.clinic_id?.name,
      appointment.consultation_mode, appointment.mode, appointment.type,
      appointment.reason, appointment.symptoms, appointment.emergency_reason,
    ].filter(Boolean).join(' ').toLowerCase();
    return !query || text.includes(query);
  });
}
