import { usePortalTranslator, PortalText, PortalElement } from "../../common/PortalTranslation";
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import axios from '../../../axiosConfig.js';
import { API_BASE_URL, getAuthHeaders, getDoctorUser } from '../doctorApi.js';
import './QRcode.css';
import DisplayAudioControl from '../../Receptionist/DisplayAudioControl.jsx';
import { localizeQr, resolveQrOrigin } from '../../../utils/localQr.js';
import { shareQrImage } from '../../../utils/qrShare.js';

export default function QRcode() {
  const translateUi = usePortalTranslator();
  const doctorId = useMemo(() => {
    const stored = getDoctorUser() || {};
    const user = stored.user || stored.data?.user || stored;
    return user.doctor_id || user.doctorId || user.id || user._id || user.user_id || user.userId;
  }, []);
  const [clinics, setClinics] = useState([]);
  const [localLedOrigin, setLocalLedOrigin] = useState(() => window.location.origin);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let active = true;
    resolveQrOrigin({ origin: window.location.origin, development: true }).then(origin => { if (active && origin) setLocalLedOrigin(origin); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sharingQr, setSharingQr] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [room, setRoom] = useState('');
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomNotice, setRoomNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setNotice('');
    if (!doctorId) { setError('Doctor ID not found. Please sign in again.'); setLoading(false); return; }
    axios.get(`${API_BASE_URL}/qr/doctors/${encodeURIComponent(doctorId)}/clinics`, {
      headers: getAuthHeaders(), signal: controller.signal,
    }).then(async response => {
      if (controller.signal.aborted) return;
      const items = await Promise.all((response.data?.data?.clinics || []).map(item => localizeQr(item)));
      if (controller.signal.aborted) return;
      setClinics(items);
      setSelectedId(current => items.some(c => c.doctorClinicId === current) ? current : items[0]?.doctorClinicId || '');
    }).catch(err => {
      if (!controller.signal.aborted) { setClinics([]); setError(err.response?.data?.message || 'Unable to load clinics. Please retry.'); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [doctorId, refresh]);
  const selected = clinics.find(c => c.doctorClinicId === selectedId);
  useEffect(() => { setRoom(selected?.clinic.room || ''); setRoomNotice(''); }, [selectedId, selected?.clinic.room]);
  const displayOrigin = (import.meta.env.DEV ? localLedOrigin : API_BASE_URL).replace(/\/api\/?$/, '').replace(/\/+$/, '');
  const ledUrl = selected ? `${displayOrigin}${selected.ledPath}` : '';
  const saveRoom = async event => {
    event.preventDefault();
    if (!selected || savingRoom) return;
    const targetId = selected.doctorClinicId;
    setSavingRoom(true); setRoomNotice('');
    try {
      const response = await axios.patch(`${API_BASE_URL}/qr/walkin/${encodeURIComponent(targetId)}/room`,
        { roomNumber: room }, { headers: getAuthHeaders() });
      setClinics(items => items.map(c => c.doctorClinicId === targetId ? { ...c, clinic: { ...c.clinic, room: response.data.data.roomNumber } } : c));
      setNotice('Room saved. The connected LED will update automatically.');
    } catch (err) { setRoomNotice(err.response?.data?.message || 'Unable to save room. Please retry.'); }
    finally { setSavingRoom(false); }
  };
  const shareQr = async () => {
    if (!selected || sharingQr) return;
    setSharingQr(true); setNotice('');
    try {
      const result = await shareQrImage({ dataUrl: selected.walkinQrCode,
        filename: `clinic-${selected.doctorClinicId}-qr.png`, title: selected.clinic.name });
      if (result === 'downloaded') setNotice('QR image downloaded. Attach this PNG image when sharing.');
    } catch (err) { setNotice(err.message || 'Unable to share. Please download the QR image.'); }
    finally { setSharingQr(false); }
  };
  const copy = async (url, label) => {
    try { await navigator.clipboard.writeText(url); setNotice(`${label} copied.`); }
    catch { setNotice('Copy unavailable. Open the link and copy it from the address bar.'); }
  };
  return <div className="doctor-qr-page">
    <header className="doctor-qr-header">
      <div><h1><PortalText text={"Clinic QR Code"} /></h1><p><PortalText text={"Select a clinic to view its appointment QR and live LED display."} /></p></div>
      <div className="doctor-qr-clinic-selector">
        <label className="doctor-qr-sr-only" htmlFor="qr-clinic"><PortalText text={"Clinic"} /></label>
        <div className="doctor-qr-select-wrap">
          <select id="qr-clinic" value={selectedId} disabled={loading || savingRoom || !clinics.length} onChange={event => { setSelectedId(event.target.value); setNotice(''); }}>
            {!clinics.length && <PortalElement as="option" value=""><PortalText text={"Select clinic"} /></PortalElement>}
            {clinics.map(c => <option key={c.doctorClinicId} value={c.doctorClinicId}>{c.clinic.name}</option>)}
          </select>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <PortalElement as="button" className="doctor-qr-refresh" type="button" aria-label="Refresh clinics" title="Refresh clinics" disabled={loading || savingRoom} onClick={() => setRefresh(n => n + 1)}><RefreshCw size={19} aria-hidden="true" /></PortalElement>
      </div>
    </header>
    {loading && <p role="status"><PortalText text={"Fetching clinics..."} /></p>}
    {error && <p role="alert">{translateUi(error)}</p>}
    {!loading && !error && !clinics.length && <p><PortalText text={"Add a clinic in Clinic Settings to view its QR."} /></p>}
    {!loading && !error && selected && <div className="doctor-qr-layout">
      <section className="doctor-qr-card">
        <h2>{selected.clinic.name}</h2><p>{selected.doctor.name}</p>
        {selected.clinic.room && <p><strong><PortalText text={"Room "} />{selected.clinic.room}</strong></p>}
        <div className="doctor-qr-frame"><img src={selected.walkinQrCode} alt={`Appointment QR for ${selected.clinic.name}`} /></div>
        <p><PortalText text={"Scan to join today's queue at "} />{selected.clinic.name}.</p>
        <p className="doctor-qr-scan-help"><PortalText text="Scan with your phone camera or QR scanner, then tap the detected website link." /></p>
        <div className="doctor-qr-management"><h3><PortalText text={"QR Management"} /></h3>
          <p><a href={selected.walkinQrCode} download={`clinic-${selected.doctorClinicId}-qr.png`}><PortalText text={"Download QR"} /></a></p>
          <div className="doctor-qr-actions"><button type="button" onClick={shareQr} disabled={sharingQr}><PortalText text={sharingQr ? "Sharing..." : "Share QR"} /></button>
            <button type="button" onClick={() => window.print()}><PortalText text={"Print QR"} /></button></div>
        </div>
      </section>
      <aside className="doctor-qr-side">
        <section className="doctor-qr-panel doctor-qr-led-panel"><h3><PortalText text={"Clinic LED Display"} /></h3><p><PortalText text={"Shows this doctor's current and waiting tokens at "} />{selected.clinic.name}.</p>
          <div className="doctor-qr-led-grid">
          <div className="doctor-qr-led-setup">
          <form onSubmit={saveRoom} className="doctor-qr-room-form">
            <label htmlFor="qr-room"><PortalText text={"Doctor room number at this clinic"} /></label>
            <PortalElement as="input" id="qr-room" required maxLength={100} placeholder="e.g. 101 or OPD-2" value={room} disabled={savingRoom} onChange={event => setRoom(event.target.value)} />
            <button disabled={savingRoom}>{savingRoom ? <PortalText text={"Saving..."} /> : <PortalText text={"Save room number"} />}</button>
            {roomNotice && <p role="alert">{roomNotice}</p>}
          </form>
          <details className="doctor-qr-help"><summary><PortalText text="LED setup instructions" /></summary>
          <ol><li><PortalText text={"Connect the outside LED to this laptop with HDMI."} /></li>
            <li><PortalText text={"Press Win + P and choose Extend."} /></li>
            <li><PortalText text={"Open the LED window below. With that window focused, press Win + Shift + Left/Right Arrow to move it to the outside LED."} /></li>
            <li><PortalText text={"Press F11 for full screen. Keep your doctor dashboard on the laptop."} /></li></ol>
          </details>
          </div>
          <div className="doctor-qr-led-controls">
          <a className="doctor-qr-open-led" href={ledUrl} target="_blank" rel="noopener noreferrer"><PortalText text={"Open LED screen"} /></a>
          <label className="doctor-qr-link-label"><PortalText text="LED screen link" />
          <PortalElement as="input" aria-label="LED screen link" readOnly value={ledUrl} onFocus={event => event.target.select()} className="doctor-qr-led-url" />
          </label>
          <button type="button" onClick={() => copy(ledUrl, 'LED link')}><PortalText text={"Copy LED link"} /></button>
          <details className="doctor-qr-help"><summary><PortalText text="Linked LED audio control" /></summary>
            <DisplayAudioControl key={selectedId} displayId={selectedId} />
          </details>
          <p><PortalText text={"The LED updates when the queue changes. Keep the receiver awake and connected to the internet."} /></p>
          {import.meta.env.DEV && <p><PortalText text="Local preview: keep this development server running. For another laptop, connect both devices to the same network." /></p>}
          </div>
          </div>
        </section>
        {notice && <p role="status">{translateUi(notice)}</p>}
      </aside>
    </div>}
  </div>;
}
