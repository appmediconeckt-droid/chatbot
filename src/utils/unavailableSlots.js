import { timeToMinutes } from '../Component/UserDashboard/Tab/Appointment/appointmentSlotTokens.js';

// Returns the blocked window in minutes, or null when the block covers the whole day.
export function unavailableWindow(block) {
  const start = timeToMinutes(block?.start_time || block?.start), end = timeToMinutes(block?.end_time || block?.end);
  return start == null || end == null || end <= start || (start === 0 && end >= 1439) ? null : { start, end };
}

// A slot is closed when any part of it falls inside a blocked window.
export function isSlotUnavailable(start, duration, blocks = []) {
  return blocks.some(block => {
    const window = unavailableWindow(block);
    return Boolean(window) && start < window.end && start + duration > window.start;
  });
}

export function unavailableSlotsForDate(blocks, date, clinicId) {
  return (blocks || []).filter(block => String(block.date || block.availability_date || '').slice(0, 10) === date
    && (!clinicId || !block.clinic_id || String(block.clinic_id) === String(clinicId)));
}

const clock = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Joins neighbouring slots of one date, so 10:00 and 10:15 become 10:00-10:30.
export function slotsToWindows(slots) {
  const windows = [];
  [...slots].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start).forEach(({ date, start, duration }) => {
    const last = windows.at(-1), end = start + duration;
    if (last?.date === date && start <= last.end) last.end = Math.max(last.end, end);
    else windows.push({ date, start, end });
  });
  return windows.map(({ date, start, end }) => ({ date, start_time: clock(start), end_time: clock(end) }));
}
