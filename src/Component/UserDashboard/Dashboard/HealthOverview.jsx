import { askSessionDetails } from '../../common/session/SessionRequestDialog';
import { PortalText, PortalTemplate, usePortalLocale } from '../../common/PortalTranslation';
import React, { useEffect, useState } from 'react';
import { Activity, CalendarDays, ChevronRight, ClipboardList, Clock3, Droplets, Heart, MapPin, MessageCircle, Pill, Scale, Stethoscope, Wallet } from 'lucide-react';
import axios, { API_BASE_URL } from '../../../axiosConfig';
import socketService from '../../../services/socketService';
import { resolveProfileImage } from '../../../utils/profileImage';
import { ownAppointments, ownedVitals } from '../Tab/Appointment/appointmentOwnership';
import { isDoctorTokenItem } from '../Tab/Counselor/doctorTokenFilter';
import { formatWaitLabel, getLiveTokenTiming } from '../Tab/Counselor/tokenTiming';
import './HealthOverview.css';

const terminal = new Set(['completed', 'cancelled', 'canceled', 'rejected', 'no-show', 'no_show']);
const formatDateLabel = (value, locale) => {
  const date = value && new Date(value);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date unavailable';
};
const personName = person => typeof person === 'object' && person ? person.fullName || person.name || 'Your clinician' : 'Your clinician';
const readVitals = value => { if (typeof value !== 'string') return value || {}; try { return JSON.parse(value) || {}; } catch { return {}; } };
const valueLabel = (value, unit) => value === undefined || value === null || value === '' ? 'Not available' : <>{value}<small> {unit}</small></>;

function ProviderAvatar({ provider }) {
  const initialImage = resolveProfileImage({ profilePhoto: provider?.profilePhoto }, API_BASE_URL);
  const alternateImage = resolveProfileImage({ profileImage: provider?.profileImage }, API_BASE_URL);
  const [failedImages, setFailedImages] = useState([]);
  const image = [initialImage, alternateImage].find(url => url && !failedImages.includes(url));

  return <div className="health-avatar">{image ? <img src={image} alt={personName(provider)} onError={() => setFailedImages(previous => [...previous, image])} /> : <Stethoscope size={26} />}</div>;
}

export default function HealthOverview({ userData, onNavigate, onOpenConversation }) {
  const locale = usePortalLocale();
  const dateLabel = value => formatDateLabel(value, locale);
  const [data, setData] = useState({ appointments: [], queue: [], vitals: null, followups: [], balance: null });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  useEffect(() => {
    let alive = true;
    let requestId = 0;
    let socket;
    let inFlight = false;
    let lastRequestAt = 0;
    let refreshTimer;
    const load = async () => {
      if (inFlight || Date.now() - lastRequestAt < 1000) return;
      inFlight = true;
      lastRequestAt = Date.now();
      const currentRequest = ++requestId;
      try {
        const response = await axios.get('/api/auth/me/dashboard');
        if (!alive || currentRequest !== requestId) return;
        const summary = response.data?.data || {};
        const errors = response.data?.errors || {};
        setData({ appointments: ownAppointments(summary.appointments, localStorage.getItem('userId')), queue: summary.queue || [], vitals: ownedVitals(summary.vitals, summary.appointments, localStorage.getItem('userId')), followups: summary.followups || [], balance: summary.wallet?.balance ?? null, fetchedAt: Date.now() });
        setFailed(['appointments', 'queue', 'vitals', 'followups', 'wallet'].map((name, index) => errors[name] ? index : -1).filter(index => index !== -1));
      } catch {
        if (!alive || currentRequest !== requestId) return;
        setFailed([0, 1, 2, 3, 4]);
      } finally {
        inFlight = false;
        if (alive && currentRequest === requestId) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60000);
    const refreshVitals = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        if (inFlight) refreshVitals();
        else { lastRequestAt = 0; void load(); }
      }, 1000);
    };
    socketService.connect().then(connected => {
      if (!alive) return;
      socket = connected;
      socket.on('patientVitalsUpdated', refreshVitals);
      socket.on('connect', load);
    }).catch(() => {});
    const refreshOnFocus = () => { if (Date.now() - lastRequestAt >= 30000) void load(); };
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.clearTimeout(refreshTimer);
      window.removeEventListener('focus', refreshOnFocus);
      socket?.off('patientVitalsUpdated', refreshVitals);
      socket?.off('connect', load);
    };
  }, []);

  const appointments = (Array.isArray(data.appointments) ? data.appointments : []).filter(item => !terminal.has(String(item.status || '').toLowerCase()) && item.date && new Date(item.date).getTime() >= (data.fetchedAt || 0) - 86400000).sort((a, b) => new Date(a.date) - new Date(b.date));
  const active = appointments[0];
  const provider = active?.counselor || active?.doctor || active?.consultant;
  const providerId = (typeof provider === 'string' ? provider : provider?._id || provider?.id) || active?.counselorId || active?.consultantId;
  const providerRole = String(provider?.role || provider?.accountType || active?.role || '').toLowerCase();
  const canChat = Boolean(providerId) && !['doctor'].includes(providerRole) && !active?.doctor && !active?.doctor_id && !active?.doctorId;
  const startChat = async () => {
    if (!canChat || chatLoading) return;
    setChatLoading(true);
    setChatError('');
    try {
      const details = await askSessionDetails(providerId, typeof provider === 'object' ? provider : {});
      if (!details) return;
      const response = await axios.post('/api/chat/start', { counselorId: providerId, ...details });
      const chatId = response.data?.chat?.id || response.data?.chat?._id || response.data?.chatId;
      if (!chatId) throw new Error('Chat is not available yet. Please try again.');
      onOpenConversation({ chatId, counselor: { ...(typeof provider === 'object' ? provider : {}), id: providerId } });
    } catch (error) {
      const chatId = error.response?.data?.chatId;
      if (chatId) onOpenConversation({ chatId, counselor: { ...(typeof provider === 'object' ? provider : {}), id: providerId } });
      else setChatError(error.response?.data?.message || error.response?.data?.error || error.message || 'Unable to start chat. Please try again.');
    } finally { setChatLoading(false); }
  };
  const queue = (Array.isArray(data.queue) ? data.queue : []).find(item => isDoctorTokenItem(item) && !terminal.has(String(item.appointment?.status || '').toLowerCase()) && !terminal.has(String(item.token?.queueStatus || '').toLowerCase()));
  const waiting = queue ? getLiveTokenTiming(queue.current, queue.queue, data.fetchedAt).waiting : null;
  const followup = (Array.isArray(data.followups) ? data.followups : []).filter(item => !terminal.has(String(item.status || '').toLowerCase())).sort((a, b) => new Date(a.follow_up_date) - new Date(b.follow_up_date))[0];
  const vitals = readVitals(data.vitals?.vitals);
  const measures = [
    { name: 'Blood pressure', value: vitals.blood_pressure ?? vitals.bp ?? vitals.bloodPressure, unit: 'mmHg', icon: Stethoscope },
    { name: 'Heart rate', value: vitals.pulse ?? vitals.heartRate ?? vitals.heart_rate, unit: 'bpm', icon: Heart },
    { name: 'Blood sugar', value: vitals.blood_sugar ?? vitals.bloodSugar, unit: 'mg/dL', icon: Droplets },
    { name: 'SpO₂', value: vitals.spo2, unit: '%', icon: Activity },
    { name: 'Weight', value: vitals.weight, unit: 'kg', icon: Scale },
  ];
  const recordedMeasures = measures.filter(({ value }) => value != null && !(typeof value === 'string' && !value.trim()));
  const empty = index => loading ? 'Loading...' : failed.includes(index) ? 'Unable to load. Please try again later.' : null;

  return <main className="health-overview">
    <div className="health-overview__heading"><div><p className="health-overview__eyebrow"><PortalText text='YOUR HEALTH AT A GLANCE' /></p><h1>{userData?.name?.trim() || 'User'}</h1><p><PortalText text="Here is your health overview." /></p></div><button className="health-overview__primary" onClick={() => onNavigate('Live Chat')}><CalendarDays size={18} /> <PortalText text="Book appointment" /></button></div>
    <div className="health-overview__top">
      <section className="health-card"><div className="health-card__head"><h2><PortalText text='Your active appointment' /></h2></div>{empty(0) ? <p className="health-empty"><PortalText text={empty(0)} /></p> : active ? <div className="health-appointment"><ProviderAvatar provider={provider} /><div className="health-appointment__person"><strong>{personName(provider)}</strong><span><PortalText text='Consultation' /></span></div><div className="health-appointment__details"><span><CalendarDays /> {dateLabel(active.date)}</span><span><Clock3 /> {new Date(active.date).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}</span><span><MapPin /> <PortalText text={active.appointment_type === 'walkin' ? 'In-clinic' : 'Online booking'} /></span></div><div className="health-appointment__action"><span className="health-status"><PortalText text={active.status || 'Booked'} /></span><button onClick={() => onNavigate('MyAppointments')}><PortalText text='View appointment' /></button>{canChat && <button onClick={startChat} disabled={chatLoading}><MessageCircle size={14} /> <PortalText text={chatLoading ? 'Opening...' : 'Chat with consultant'} /></button>}</div>{chatError && <p className="health-chat-error" role="alert">{chatError}</p>}</div> : <div className="health-empty"><PortalText text='No upcoming appointments.' /></div>}</section>
      <section className="health-card health-queue"><div className="health-card__head"><h2><PortalText text='Live queue status' /></h2><span className="health-live"><i /> <PortalText text="Live" /></span></div>{empty(1) ? <p className="health-empty"><PortalText text={empty(1)} /></p> : queue ? <><div className="health-queue__stats"><div className="health-queue__token"><strong>{queue.token?.myToken ?? <PortalText text="Not available" />}</strong><span><PortalText text='Your token' /></span></div><div><strong>{queue.current?.currentToken ?? <PortalText text="Not available" />}</strong><span><PortalText text='Now serving' /></span></div><div><strong>{queue.queue?.patientsAhead ?? <PortalText text="Not available" />}</strong><span><PortalText text='Patients ahead' /></span></div></div><p className="health-queue__note"><Clock3 size={16} /> {queue.queue?.notice || (waiting != null ? <PortalTemplate text="Estimated wait: {0}" values={[formatWaitLabel(waiting)]} /> : <PortalText text="Queue updates automatically" />)}</p></> : <p className="health-empty"><PortalText text='Your live queue will appear here when you have an active clinic appointment.' /></p>}</section>
    </div>
    {!empty(2) && recordedMeasures.length > 0 && <section className="health-card health-vitals"><div className="health-card__head"><div><h2><PortalText text='My vitals' /></h2><p>{data.vitals?.vitals?.recorded_at ? <PortalTemplate text="Latest recorded readings: {0}" values={[dateLabel(data.vitals.vitals.recorded_at)]} /> : <PortalText text="Latest recorded readings" />}</p></div></div>{empty(2) ? <p className="health-empty"><PortalText text={empty(2)} /></p> : recordedMeasures.length ? <div className="health-vitals__grid">{recordedMeasures.map(({ name, value, unit, icon: Icon }) => <div className="health-vital" key={name}><div className="health-vital__icon">{React.createElement(Icon, { size: 21 })}</div><div><span><PortalText text={name} /></span><strong>{valueLabel(value, unit)}</strong></div></div>)}</div> : <p className="health-empty"><PortalText text='No readings recorded yet. Your readings will appear here after your clinic records them.' /></p>}</section>}
    <div className="health-overview__middle"><section className="health-card"><div className="health-card__head"><h2><PortalText text='Upcoming appointments' /></h2><button className="health-link" onClick={() => onNavigate('MyAppointments')}><PortalText text="View all" /> <ChevronRight size={16} /></button></div>{empty(0) ? <p className="health-empty"><PortalText text={empty(0)} /></p> : appointments.length ? <div className="health-table-wrap"><table className="health-table"><thead><tr><th><PortalText text='Clinician' /></th><th><PortalText text='Date & time' /></th><th><PortalText text='Mode' /></th><th><PortalText text='Status' /></th></tr></thead><tbody>{appointments.slice(0, 3).map((item, index) => <tr key={item._id || item.id || index}><td><strong>{personName(item.counselor || item.doctor)}</strong></td><td>{dateLabel(item.date)}<br /><span>{new Date(item.date).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}</span></td><td><PortalText text={item.appointment_type === 'walkin' ? 'In-clinic' : 'Online'} /></td><td><span className="health-status"><PortalText text={item.status || 'Booked'} /></span></td></tr>)}</tbody></table></div> : <p className="health-empty"><PortalText text='No upcoming appointments yet.' /></p>}</section>
      <section className="health-card"><div className="health-card__head"><h2><PortalText text='Follow-up' /></h2></div>{empty(3) ? <p className="health-empty"><PortalText text={empty(3)} /></p> : followup ? <div className="health-followup"><ProviderAvatar provider={followup.doctor_id} /><div><strong>{personName(followup.doctor_id)}</strong><p><CalendarDays size={15} /> {dateLabel(followup.follow_up_date)}</p><p><ClipboardList size={15} /> {followup.reason || <PortalText text="Follow-up consultation" />}</p></div></div> : <p className="health-empty"><PortalText text='No follow-ups scheduled.' /></p>}<button className="health-link health-followup__link" onClick={() => onNavigate('MyAppointments')}><PortalText text="View details" /> <ChevronRight size={16} /></button></section></div>
    <div className="health-shortcuts"><button onClick={() => onNavigate('Prescriptions')}><span><Pill /></span><strong><PortalText text='Prescriptions' /></strong><ChevronRight /></button><button onClick={() => onNavigate('profile')}><span><ClipboardList /></span><strong><PortalText text='Medical records' /></strong><ChevronRight /></button><button onClick={() => onNavigate('Wallet')}><span><Wallet /></span><div><small><PortalText text='Wallet balance' /></small><strong>{empty(4) ? <PortalText text={empty(4)} /> : (data.balance == null ? <PortalText text="Not available" /> : `₹${Number(data.balance).toLocaleString('en-IN')}`)}</strong></div><ChevronRight /></button></div>
  </main>;
}


