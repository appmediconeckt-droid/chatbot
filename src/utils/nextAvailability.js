// The time a consultant offers when canceling. All values are India time.
const MIN_MINUTES = 45;
const REASON_CODES = ['NO_SHOW_24_HOURS', 'PATIENT_LATE', 'PATIENT_REQUEST', 'RECEPTIONIST_REQUEST'];
const at = (date, time) => Date.parse(`${date}T${time}:00+05:30`);
const label = value => {
  const [hours, minutes] = String(value).split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
};

export const indiaDate = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10);

export function nextAvailabilityError({ date, startTime, endTime }, now = Date.now()) {
  if (!date || !startTime || !endTime) return 'Enter the date and the time from and until which you are available.';
  const start = at(date, startTime), end = at(date, endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Enter a valid date and time.';
  if (end - start < MIN_MINUTES * 60000) return 'The end time must be at least 45 minutes after the start time.';
  if (end - now < MIN_MINUTES * 60000) return 'Choose an available time in the future.';
  return '';
}

// What the user sees for a canceled appointment, or null when there is nothing written by the consultant.
export function cancellationNotice(appointment, now = Date.now()) {
  if (!['canceled', 'cancelled'].includes(String(appointment?.status || '').toLowerCase())) return null;
  const reason = String(appointment.cancellation_reason || '').trim();
  let next = appointment.next_availability;
  if (typeof next === 'string') { try { next = JSON.parse(next); } catch { next = null; } }
  const valid = Boolean(next?.date && next.startTime && next.endTime && Number.isFinite(at(next.date, next.endTime)));
  const message = REASON_CODES.includes(reason) ? '' : reason;
  if (!message && !valid) return null;
  return {
    message,
    date: valid ? next.date : '',
    time: valid ? `${label(next.startTime)} – ${label(next.endTime)}` : '',
    canBook: valid && at(next.date, next.endTime) - now >= MIN_MINUTES * 60000,
  };
}
