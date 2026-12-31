import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axiosInstance from '../../../axiosConfig';
import ConsultantAppointmentBookingModal from '../../UserDashboard/Tab/Appointment/ConsultantAppointmentBookingModal.jsx';
import { providerMinutes } from './sessionState';
import './session.css';

const MODES = [['chat', 'Chat'], ['voice', 'Voice'], ['video', 'Video']];

// Offered only while the user still has their free session. Every other
// session is booked as an appointment.
export function SessionRequestDialog({ provider = {}, minutes, onSubmit, onBook, onCancel }) {
  const [mode, setMode] = useState('chat');
  const dialog = useRef(null);
  const length = minutes || providerMinutes(provider);

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    return () => previous?.focus?.();
  }, []);
  useEffect(() => {
    const close = event => { if (event.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onCancel]);

  return <div className="session-dialog__overlay" onClick={onCancel}>
    <form ref={dialog} tabIndex={-1} className="session-dialog" role="dialog" aria-modal="true" aria-labelledby="session-dialog-title"
      onClick={event => event.stopPropagation()} onSubmit={event => { event.preventDefault(); onSubmit({ sessionType: mode, plan: 'free' }); }}>
      <h2 id="session-dialog-title">Request your free session</h2>
      <p>{provider.fullName || provider.name ? `With ${provider.fullName || provider.name}` : 'With this consultant'}</p>
      <p className="session-dialog__price"><span>{length} minute session</span><strong>Free</strong></p>
      <fieldset><legend>How do you want to start?</legend><div className="session-dialog__options">
        {MODES.map(([value, label]) => <label key={value} className={mode === value ? 'selected' : ''}>
          <input type="radio" name="session-mode" checked={mode === value} onChange={() => setMode(value)} /><span>{label}</span></label>)}
      </div></fieldset>
      <p className="session-dialog__note">Nothing is charged for this session. You can use it once, with any one consultant or doctor. Chat, voice and video are included and only the time you talk is counted.</p>
      <div className="session-dialog__actions">
        <button type="button" className="session-btn session-btn--plain" onClick={onCancel}>Cancel</button>
        <button type="button" className="session-btn session-btn--plain" onClick={onBook}>Book appointment</button>
        <button type="submit" className="session-btn">Send request</button>
      </div>
    </form>
  </div>;
}

function SessionStart({ provider, plans, onFinish }) {
  const [booking, setBooking] = useState(!plans?.free);
  return booking
    ? <ConsultantAppointmentBookingModal consultant={provider} onClose={() => onFinish(null)} />
    : <SessionRequestDialog provider={provider} minutes={plans.freeMinutes} onSubmit={onFinish} onBook={() => setBooking(true)} onCancel={() => onFinish(null)} />;
}

// Resolves to the values for POST /api/chat/start, or null when the user
// booked an appointment instead or canceled. Nothing is asked when a session
// is already open or requested.
export async function askSessionDetails(providerId, fallback = {}) {
  const [state, details] = await Promise.all([
    axiosInstance.get(`/api/chat/session/${encodeURIComponent(providerId)}`).catch(() => null),
    axiosInstance.get(`/api/chat/counselor/${encodeURIComponent(providerId)}`).catch(() => null),
  ]);
  const session = state?.data?.session;
  if (session && (session.open || session.doctor || session.status === 'pending')) return {};
  const provider = { ...fallback, ...(details?.data?.counselor || {}) };
  return new Promise(resolve => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const finish = value => {
      resolve(value);
      window.setTimeout(() => { root.unmount(); host.remove(); }, 0);
    };
    root.render(<SessionStart plans={session?.plans} provider={{ ...provider, _id: provider._id || provider.id || providerId }} onFinish={finish} />);
  });
}
