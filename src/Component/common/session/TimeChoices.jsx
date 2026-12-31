import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axiosInstance from '../../../axiosConfig';
import { feeCurrency, formatFee } from '../../../utils/consultationCurrency.js';
import { bookingChoices, suggestedChoice, timeRows, timeText } from './bookingChoices';
import './session.css';

// Prices, free session and remaining time for booking with one professional.
export function useBookingChoices(professionalId, { clinicId, mode, enabled = true, free = true } = {}) {
  const [state, setState] = useState({ options: null, loading: Boolean(enabled && professionalId), error: '' });
  const [picked, setPicked] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!professionalId || !enabled) { setState({ options: null, loading: false, error: '' }); return undefined; }
    let active = true;
    setState(current => ({ ...current, loading: true, error: '' }));
    axiosInstance.post('/api/appointments/quote', { professionalId, ...(clinicId ? { clinic_id: clinicId } : {}), ...(mode ? { consultation_mode: mode } : {}) })
      .then(({ data }) => { if (active) setState({ options: data.options || null, loading: false, error: '' }); })
      .catch(error => { if (active) setState({ options: null, loading: false, error: error.response?.data?.message || 'Session options could not be loaded. Please try again.' }); });
    return () => { active = false; };
  }, [professionalId, clinicId, mode, enabled, revision]);
  const choices = useMemo(() => bookingChoices(state.options, { free }), [state.options, free]);
  const choice = choices.find(item => item.key === picked) || choices.find(item => item.key === suggestedChoice(state.options, choices)) || null;
  const reload = useCallback(() => setRevision(value => value + 1), []);
  return { ...state, choices, choice, pick: setPicked, reload };
}

export default function TimeChoices({ booking, disabled = false }) {
  const { options, choices, choice, pick, loading, error, reload } = booking;
  if (error) return <p role="alert">{error} <button type="button" onClick={reload}>Retry</button></p>;
  if (!options) return loading ? <p role="status">Loading session options...</p> : null;
  const balance = options.remainingTime;
  return <fieldset className="time-choices" disabled={disabled}>
    <legend>Choose session time</legend>
    {balance?.available > 0 && <p className="time-choices__balance">You have <strong>{timeText(balance.available)}</strong> remaining with this professional. You can book with it without paying again.</p>}
    <div className="session-plans">{choices.map(item => <label key={item.key} className={choice?.key === item.key ? 'selected' : ''}>
      <input type="radio" name="booking-time" checked={choice?.key === item.key} onChange={() => pick(item.key)} />
      <span>{item.name}<small>{item.detail}</small></span>
      <strong>{item.kind === 'free' ? 'Free' : item.kind === 'remaining' ? 'No payment' : formatFee(item.price, options.currency || feeCurrency({}) || 'INR')}</strong></label>)}
    </div>
    {!choices.length && <p>No session can be booked with this professional right now.</p>}
    {options.freeSession?.used && <p className="time-choices__note">You have already used your free session.</p>}
  </fieldset>;
}

export function TimeBalance({ balance }) {
  const rows = timeRows(balance);
  if (!rows.length) return null;
  return <dl className="time-balance" aria-label="Consultation time">{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.text}</dd></div>)}</dl>;
}
