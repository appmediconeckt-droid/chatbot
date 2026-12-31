export const SESSION_MINUTES = [45, 60];
// The consultant sets 45 or 60 minutes; 60 until they do.
export const providerMinutes = provider => Number(provider?.sessionMinutes) === 45 ? 45 : 60;
// The consultant's own per-minute price, or the session fee divided by its minutes.
export const minuteRateOf = provider => Number((Number(provider?.perMinuteRate) > 0
  ? Number(provider.perMinuteRate) : Number(provider?.consultationFee || 0) / providerMinutes(provider)).toFixed(2));
// The user is asked to continue or end this many minutes before the time is over.
export const LOW_MINUTES = 2;
const EARLY_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const lower = value => String(value || '').trim().toLowerCase();
const timestamp = value => value ? new Date(value).getTime() : NaN;

// Same rule as the server: a confirmed online appointment is open from shortly
// before its time until the user completes it or its minutes are used.
export function isAppointmentSessionOpen(appointment, { doctor = false, now = Date.now() } = {}) {
  if (lower(appointment?.status) !== 'confirmed' || lower(appointment.appointment_type) === 'walkin') return false;
  const seconds = Number(appointment.allotted_seconds) > 0 ? Number(appointment.allotted_seconds) : (Number(appointment.session_minutes) === 45 ? 45 : 60) * 60;
  if (Number(appointment.session_used_seconds || 0) >= seconds - 10) return false;
  const mode = lower(appointment.consultation_mode);
  if (doctor ? !['video', 'voice', 'audio', 'chat'].includes(mode) : mode === 'in-clinic') return false;
  if (['completed', 'canceled', 'cancelled', 'no_show', 'skipped', 'awaiting_payment'].includes(lower(appointment.queue_status)) || appointment.consultation_ended_at) return false;
  const start = timestamp(appointment.date);
  if (!Number.isFinite(start) || start > now + EARLY_MS) return false;
  return Boolean(appointment.session_started_at || appointment.consultation_started_at) || start >= now - DAY_MS;
}

// Chat opens when the appointment is confirmed; voice and video at its time.
export const areCallsClosed = (session, now = Date.now()) => Boolean(session) && (!session.open || timestamp(session.callsOpenAt) > now);

// Talk time left, or null for a session without a minute limit. loadedAt is
// when this state arrived; during a call the time keeps running from there.
export function minutesLeft(session, now = Date.now()) {
  if (session?.remainingSeconds == null) return null;
  const running = session.counting && session.loadedAt ? Math.max(0, (now - session.loadedAt) / 1000) : 0;
  return Math.max(0, Math.ceil((session.remainingSeconds - running) / 60));
}

export const rupees = value => `\u20b9${Number(value || 0).toFixed(2).replace(/\.00$/, '')}`;

// What the user has to decide now, or null. Only the user's own session state
// carries a wallet balance, so nothing is asked on the consultant's screen.
export function sessionPrompt(session, now = Date.now()) {
  const overtime = session?.overtime;
  if (!session?.open || !overtime || session.walletBalance == null) return null;
  const { rate } = overtime;
  const balance = Number(session.walletBalance);
  const left = minutesLeft(session, now);
  if (!overtime.accepted) {
    if (left === null || left > LOW_MINUTES) return null;
    return { kind: 'continue', rate, balance, short: balance < rate, minutes: overtime.waiting ? 0 : left };
  }
  if (balance >= rate * 2 || (!overtime.active && left > LOW_MINUTES)) return null;
  return { kind: 'topup', rate, balance, short: true, empty: Boolean(overtime.needsPayment) && balance < rate };
}

export function sessionSummary(session, { viewer = 'user', now = Date.now() } = {}) {
  if (!session) return null;
  const length = session.minutes ? `${session.minutes} min session` : 'Session';
  if (session.open && session.overtime?.active) {
    const { rate, minutes, amount } = session.overtime;
    return { tone: 'open', title: `${rupees(rate)}/min`, detail: viewer === 'user'
      ? `${minutes} min paid so far (${rupees(amount)}). Your wallet is charged only for the time you talk.`
      : `The user is paying per minute (${minutes} min so far).` };
  }
  if (session.open && session.overtime?.waiting) return { tone: 'waiting', title: 'Session time is over', detail: viewer === 'user'
    ? `The chat stays open. Continue at ${rupees(session.overtime.rate)}/min or end the session.`
    : 'The chat stays open. Waiting for the user to continue or end the session.' };
  if (session.open && timestamp(session.callsOpenAt) > now) {
    const at = new Date(session.callsOpenAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    return { tone: 'open', title: 'Appointment confirmed \u2013 chat is open', detail: `Voice and video calls open on ${at}.` };
  }
  if (session.open) {
    const left = minutesLeft(session, now);
    if (left === null) return { tone: 'open', title: `${length} in progress`, detail: 'Chat, voice and video are available.' };
    if (left <= LOW_MINUTES) return { tone: 'waiting', title: `Only ${left} min left`, detail: !session.overtime ? viewer === 'user' ? 'Finish your session or book more time. Nothing is charged automatically.' : 'Chat and calls close when the minutes are used.'
      : session.overtime.accepted ? `Then ${rupees(session.overtime.rate)}/min.` : viewer === 'user' ? 'Then you can continue per minute or end the session.' : 'Then the user can continue per minute or end the session.' };
    return { tone: 'open', title: `${left} of ${session.minutes} min left`, detail: 'Only the time you talk is counted. Use it over any number of days.' };
  }
  if (session.status === 'used_up') return { tone: 'closed', title: 'Session minutes finished', detail: session.doctor
    ? viewer === 'user' ? 'Book a new appointment to talk again.' : 'You can now complete the appointment.'
    : viewer === 'user' ? 'Book an appointment to talk again.' : 'The user can book another appointment to continue.' };
  if (session.status === 'pending') return { tone: 'waiting', title: 'Session requested', detail: viewer === 'user' ? 'Waiting for the consultant to accept.' : 'Accept the request to start the session.' };
  if (session.status === 'completed') return { tone: 'closed', title: 'Session completed', detail: viewer === 'user' ? 'Book an appointment to talk again.' : 'The user completed this session. Messages and calls are closed.' };
  return { tone: 'closed', title: 'No open session', detail: session.doctor ? 'Chat and calls open during a confirmed video appointment.' : viewer === 'user' ? 'Book an appointment to start talking.' : 'Chat and calls open during a confirmed appointment.' };
}
