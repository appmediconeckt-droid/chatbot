import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ChevronRight, Clock3, Stethoscope, UserCheck, Users } from 'lucide-react';
import ProfileAvatar from '../common/ProfileAvatar.jsx';
import { PortalText } from '../common/PortalTranslation';
import ReceptionistWalkinBooking from './ReceptionistWalkinBooking.jsx';
import { Badge, PatientDialog } from './AppointmentViews.jsx';
import { indiaToday, patientKey } from './receptionistView.js';
import './ReceptionistOverview.css';

const formatDate = (date, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => {
  if (!date) return '';
  const parsed = new Date(`${date}T12:00:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'Asia/Kolkata' }).format(parsed);
};
const token = row => row?.token != null ? `#${row.token}` : '—';

export default function ReceptionistOverview() {
  const { data, liveData, clinics = [], profile, date, setDate, error, refreshQueue } = useOutletContext();
  const [selected, setSelected] = useState(null);
  if (!data || !liveData) return <div className="rec-card rec-loading" role="status"><PortalText text={error ? 'Data is unavailable. Use Refresh to try again.' : 'Loading appointments for your doctor...'} /></div>;
  const today = indiaToday();
  const doctor = liveData.doctor || data.doctor || {};
  const doctorName = doctor.fullName || doctor.name || 'Assigned doctor';
  const appointments = data.appointments || [];
  const upcoming = (liveData.outstandingAppointments || []).filter(row => row.date > today).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')).slice(0, 5);
  const allRows = [...appointments, ...(data.outstandingAppointments || []), ...(liveData.appointments || []), ...(liveData.outstandingAppointments || [])];
  const patient = allRows.find(row => patientKey(row) === selected);
  const current = liveData.currentPatients?.[0];
  const next = liveData.waiting?.[0];
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const stats = [
    ['Appointments', data.summary?.total ?? 0, CalendarDays],
    ['Checked in', appointments.filter(row => row.patientArrivalTime).length, UserCheck],
    ['Waiting', data.summary?.waiting ?? 0, Users],
    ['Completed', data.summary?.completed ?? 0, CheckCircle2],
  ];
  return <div className="rec-overview-screen">
    <div className="rec-overview-welcome"><div><h1>{greeting}, {profile?.fullName?.split(' ')[0] || 'Receptionist'}</h1><p>{formatDate(today)}</p></div><ReceptionistWalkinBooking buttonLabel="+ New appointment" onBooked={() => refreshQueue?.()} /></div>
    <div className="rec-overview-primary">
      <section className="rec-overview-appointments rec-overview-panel">
        <div className="rec-overview-panel-title"><h2><PortalText text="Appointment overview" /></h2><label className="rec-overview-date"><CalendarDays size={16} /><span className="rec-overview-sr-only">Select appointment date</span><input type="date" value={date} onChange={event => event.target.value && setDate(event.target.value)} /></label></div>
        <div className="rec-overview-stats">{stats.map(([label, value, Icon]) => <div className="rec-overview-stat" key={label}><span><Icon size={21} /></span><div><small><PortalText text={label} /></small><strong>{value}</strong></div></div>)}</div>
        <div className="rec-overview-table-card"><div className="rec-overview-section-heading"><div><h3><PortalText text="Appointments" /></h3><span>{formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' })}</span></div><Link to="/receptionist/appointments"><PortalText text="View all" /> <ChevronRight size={15} /></Link></div>
          {appointments.length ? <div className="rec-overview-table-scroll"><table className="rec-overview-table"><thead><tr>{['Token', 'Patient', 'Doctor', 'Time', 'Status', 'Action'].map(label => <th key={label}><PortalText text={label} /></th>)}</tr></thead><tbody>{appointments.slice(0, 5).map(row => <tr key={patientKey(row)}><td><strong>{token(row)}</strong></td><td>{row.patientName}</td><td>{doctorName}</td><td>{row.time || '—'}</td><td><Badge value={row.queueStatus || row.status} /></td><td><button type="button" className="rec-button compact" onClick={() => setSelected(patientKey(row))}><PortalText text="View" /></button></td></tr>)}</tbody></table></div> : <p className="rec-overview-empty"><PortalText text="No appointments for this date." /></p>}
        </div>
      </section>
      <section className="rec-overview-panel rec-overview-queue"><div className="rec-overview-section-heading"><h2><PortalText text="Live OPD queue" /></h2><span className="rec-overview-live"><span /> <PortalText text="Live today" /></span></div><p className="rec-overview-doctor-label">{doctorName}</p><div className="rec-overview-serving"><small><PortalText text="Now serving" /></small><strong>{token(current)}</strong>{current && <span>{current.patientName}</span>}</div><div className="rec-overview-queue-details"><div><small><PortalText text="Next token" /></small><strong>{token(next)}</strong></div><div><small><PortalText text="Waiting" /></small><strong>{liveData.summary?.waiting ?? 0}</strong></div></div><Link className="rec-button rec-overview-manage" to="/receptionist/live-queue"><PortalText text="Manage queue" /></Link></section>
    </div>
    <div className="rec-overview-secondary"><section className="rec-overview-panel"><div className="rec-overview-section-heading"><h2><PortalText text="Upcoming appointments" /></h2><Link to="/receptionist/appointments"><PortalText text="View all" /> <ChevronRight size={15} /></Link></div>{upcoming.length ? <div className="rec-overview-upcoming">{upcoming.map(row => <button type="button" key={patientKey(row)} onClick={() => setSelected(patientKey(row))}><span className="rec-overview-upcoming-date"><CalendarDays size={16} />{formatDate(row.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="rec-overview-upcoming-row"><strong>{row.patientName}</strong><span>{doctorName}</span><span>{row.time || '—'}</span></span></button>)}</div> : <p className="rec-overview-empty"><PortalText text="No upcoming appointments." /></p>}</section>
      <section className="rec-overview-panel"><div className="rec-overview-section-heading"><h2><PortalText text="Doctor availability" /></h2><span className="rec-overview-live"><span /> <PortalText text="Live today" /></span></div><div className="rec-overview-doctor"><ProfileAvatar photo={doctor.profilePhoto} name={doctorName} className="rec-overview-doctor-avatar" /><div><strong>{doctorName}</strong><small>{Array.isArray(doctor.specialization) ? doctor.specialization.join(', ') : doctor.specialization || 'Assigned doctor'}</small></div><span className="rec-overview-doctor-status">{current ? (current.queueStatus === 'called' ? 'Patient called' : 'In consultation') : 'No active consultation'}</span></div><Link className="rec-overview-doctor-link" to="/receptionist/doctor"><Stethoscope size={15} /> <PortalText text="Doctor details" /> <ChevronRight size={15} /></Link></section></div>
    <PatientDialog patient={patient} clinics={clinics} doctorName={doctorName} close={() => setSelected(null)} />
  </div>;
}
