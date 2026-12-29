export const SESSION_MINUTES = [45, 60];
export const LOW_MINUTES = 5;
const EARLY_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const lower = value => String(value || '').trim().toLowerCase();
const timestamp = value => value ? new Date(value).getTime() : NaN;

// Same rule as the server: a confirmed online appointment is open from shortly
// before its time until the user completes it or its minutes are used.
export function isAppointmentSessionOpen(appointment, { doctor = false, now = Date.now() } = {}) {
  if (lower(appointment?.status) !== 'confirmed' || lower(appointment.appointment_type) === 'walkin') return false;
  const minutes = Number(appointment.session_minutes) === 45 ? 45 : 60;
  if (Number(appointment.session_used_seconds || 0) >= minutes * 60 - 10) return false;
  const mode = lower(appointment.consultation_mode);
  if (doctor ? !['video', 'voice', 'audio', 'chat'].includes(mode) : mode === 'in-clinic') return false;
  if (['completed', 'canceled', 'cancelled', 'no_show', 'skipped', 'awaiting_payment'].includes(lower(appointment.queue_status)) || appointment.consultation_ended_at) return false;
  const start = timestamp(appointment.date);
  if (!Number.isFinite(start) || start > now + EARLY_MS) return false;
  return Boolean(appointment.session_started_at || appointment.consultation_started_at) || start >= now - DAY_MS;
}

// Talk time left, or null for a session without a minute limit. loadedAt is
// when this state arrived; during a call the time keeps running from there.
export function minutesLeft(session, now = Date.now()) {
  if (session?.remainingSeconds == null) return null;
  const running = session.counting && session.loadedAt ? Math.max(0, (now - session.loadedAt) / 1000) : 0;
  return Math.max(0, Math.ceil((session.remainingSeconds - running) / 60));
}

export function sessionSummary(session, { viewer = 'user', now = Date.now() } = {}) {
  if (!session) return null;
  const length = session.minutes ? `${session.minutes} min session` : 'Session';
  if (session.open) {
    const left = minutesLeft(session, now);
    if (left === null) return { tone: 'open', title: `${length} in progress`, detail: 'Chat, voice and video are available.' };
    if (left <= LOW_MINUTES) return { tone: 'waiting', title: `Only ${left} min left`, detail: 'Chat and calls close when the minutes are used.' };
    return { tone: 'open', title: `${left} of ${session.minutes} min left`, detail: 'Only the time you talk is counted. Use it over any number of days.' };
  }
  if (session.status === 'used_up') return { tone: 'closed', title: 'Session minutes finished', detail: session.doctor
    ? viewer === 'user' ? 'Book a new appointment to talk again.' : 'You can now complete the appointment.'
    : viewer === 'user' ? 'Take a new package to keep talking.' : 'The user can take a new package to continue.' };
  if (session.status === 'pending') return { tone: 'waiting', title: 'Session requested', detail: viewer === 'user' ? 'Waiting for the consultant to accept.' : 'Accept the request to start the session.' };
  if (session.status === 'completed') return { tone: 'closed', title: 'Session completed', detail: viewer === 'user' ? 'Request a new session to talk again.' : 'The user completed this session. Messages and calls are closed.' };
  return { tone: 'closed', title: 'No open session', detail: session.doctor ? 'Chat and calls open during a confirmed video appointment.' : viewer === 'user' ? 'Request a session to start talking.' : 'Chat and calls open when you accept a session request.' };
}
