import React, { useEffect, useState } from 'react';
import axios from '../../axiosConfig.js';
import { indiaToday } from './receptionistView.js';

export default function ReceptionistWalkinBooking({ onBooked, buttonLabel = 'Book walk-in' }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', symptoms: '', date: indiaToday(), time: '', followUpId: '' });
  const [slots, setSlots] = useState([]);
  const [matches, setMatches] = useState(null);
  const [decision, setDecision] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [success, setSuccess] = useState('');
  useEffect(() => {
    if (!open || !form.date) return;
    const controller = new AbortController();
    setLoadingSlots(true); setSlots([]);
    axios.get('/api/staff/walkin-slots', { params: { date: form.date }, signal: controller.signal })
      .then(({ data }) => setSlots(data.slots || []))
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Available slots could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingSlots(false); });
    return () => controller.abort();
  }, [open, form.date]);
  const update = (key, value) => {
    setForm(current => ({ ...current, [key]: value, ...(['name', 'phone'].includes(key) ? { followUpId: '' } : {}), ...(key === 'date' ? { time: '' } : {}) }));
    if (['name', 'phone'].includes(key)) { setMatches(null); setDecision(''); }
    setError('');
  };
  const check = async () => {
    setBusy(true); setError(''); setMatches(null); setDecision('');
    try { const { data } = await axios.get('/api/staff/followups/match', { params: { name: form.name, phone: form.phone } }); setMatches(data); }
    catch (err) { setError(err.response?.data?.message || 'Follow-ups could not be checked.'); }
    finally { setBusy(false); }
  };
  const submit = async event => {
    event.preventDefault(); if (matches === null || (matches.length > 0 && !decision) || busy) return;
    setBusy(true); setError('');
    try {
      await axios.post('/api/staff/walkin-appointments', form);
      setOpen(false); setSuccess('Walk-in appointment booked successfully.');
      setForm({ name: '', phone: '', symptoms: '', date: indiaToday(), time: '', followUpId: '' }); setMatches(null); setDecision(''); onBooked();
    } catch (err) { setError(err.response?.data?.message || 'Booking failed. Please try again.'); }
    finally { setBusy(false); }
  };
  return <div className="rec-booking-wrap"><button className="rec-button rec-booking-primary" onClick={() => { setSuccess(''); setOpen(true); }}>{buttonLabel}</button>
    {success && <p role="status">{success}</p>}
    {open && <div className="rec-booking-backdrop"><section className="rec-booking-dialog" role="dialog" aria-modal="true" aria-labelledby="rec-booking-title">
      <div className="rec-card-heading"><h2 id="rec-booking-title">Book walk-in appointment</h2><button type="button" className="rec-button" onClick={() => setOpen(false)} disabled={busy} aria-label="Close">×</button></div>
      <form onSubmit={submit} className="rec-booking-form">
        <label>Patient name<input required disabled={busy} value={form.name} onChange={e => update('name', e.target.value)} /></label>
        <label>Phone number<input required disabled={busy} type="tel" value={form.phone} onChange={e => update('phone', e.target.value)} /></label>
        <button type="button" className="rec-button" onClick={check} disabled={busy || !form.name.trim() || !form.phone.trim()}>Check follow-ups</button>
        {matches !== null && <fieldset><legend>Appointment type</legend><label><input type="radio" name="followup" checked={decision === 'normal'} onChange={() => { setDecision('normal'); update('followUpId', ''); }} /> New appointment</label>{matches.map(row => <label key={row.id}><input type="radio" name="followup" checked={decision === row.id} onChange={() => { setDecision(row.id); update('followUpId', row.id); }} /> Follow-up: {String(row.follow_up_date || '').slice(0, 10)} ({row.status.replaceAll('_', ' ')}){row.reason ? ` — ${row.reason}` : ''}</label>)}{matches.length === 0 && <p>No matching follow-ups found.</p>}</fieldset>}
        <label>Reason for visit<input required value={form.symptoms} onChange={e => update('symptoms', e.target.value)} /></label>
        <label>Date<input required type="date" min={indiaToday()} value={form.date} onChange={e => update('date', e.target.value)} /></label>
        <label>Available time<select required value={form.time} onChange={e => update('time', e.target.value)}><option value="">{loadingSlots ? 'Loading slots…' : 'Select a time'}</option>{slots.filter(slot => slot.available || slot.status === 'unavailable').map(slot => <option key={slot.time} value={slot.time} disabled={!slot.available}>{slot.time.slice(0, 5)}{slot.available ? '' : ' - Unavailable for this time'}</option>)}</select></label>
        {!loadingSlots && !slots.some(slot => slot.available) && <p>No available slots for this date.</p>}
        {error && <p className="rec-booking-error" role="alert">{error}</p>}
        <button className="rec-button rec-booking-primary" disabled={busy || matches === null || (matches.length > 0 && !decision) || loadingSlots}>Confirm booking</button>
      </form>
    </section></div>}
  </div>;
}

