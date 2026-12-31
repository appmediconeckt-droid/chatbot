import { usePortalTranslator, PortalText, PortalElement } from "../../common/PortalTranslation";
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, RefreshCw, Trash2 } from 'lucide-react';
import axios from '../../../axiosConfig.js';
import { API_BASE_URL, getAuthHeaders, getDoctorUser } from '../doctorApi.js';
import './QRcode.css';
import DisplayAudioControl from '../../Receptionist/DisplayAudioControl.jsx';
import { localizeQr, resolveQrOrigin } from '../../../utils/localQr.js';
import { shareQrImage } from '../../../utils/qrShare.js';
import { createClinicQrPoster } from '../../../utils/clinicQrPoster.js';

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
  const [poster, setPoster] = useState('');
  const [posterError, setPosterError] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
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
  useEffect(() => {
    let active = true;
    setPoster(''); setPosterError('');
    if (selected?.walkinQrCode) {
      createClinicQrPoster({ qrDataUrl: selected.walkinQrCode, clinicName: selected.clinic?.name, doctorName: selected.doctor?.name, logoUrl: selected.clinic?.logo ? new URL(selected.clinic.logo, API_BASE_URL.replace(/\/api\/?$/, '') + '/').href : undefined })
        .then(data => { if (active) setPoster(data); })
        .catch(err => { if (active) setPosterError(err.message); });
    }
    return () => { active = false; };
  }, [selected?.walkinQrCode, selected?.clinic?.name, selected?.doctor?.name, selected?.clinic?.logo]);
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
  const updateLogo = async (file, remove = false) => {
    if (!selected?.clinicId || logoBusy) return;
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) { setNotice('Choose a JPG, PNG or WebP logo of 5 MB or smaller.'); return; }
    setLogoBusy(true); setNotice('');
    try {
      const form = new FormData(); if (file) form.append('clinic_logo', file); if (remove) form.append('remove_clinic_logo', 'true');
      const response = await axios.patch(`${API_BASE_URL}/clinics/${encodeURIComponent(selected.clinicId)}`, form, { headers: getAuthHeaders() });
      setClinics(items => items.map(c => c.doctorClinicId === selected.doctorClinicId ? { ...c, clinic: { ...c.clinic, logo: response.data.clinic.clinic_logo || null } } : c));
      setNotice(remove ? 'Clinic logo removed.' : 'Clinic logo saved.');
    } catch (err) { setNotice(err.response?.data?.message || 'Unable to save clinic logo. Please retry.'); }
    finally { setLogoBusy(false); }
  };
  const printQr = () => {
    if (!poster) return;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) { frame.remove(); setNotice('Unable to print. Please download the QR image.'); return; }
    doc.open();
    doc.write('<!doctype html><html><head><title>Clinic QR</title><style>@page{margin:0}html,body{margin:0;height:100%}body{display:flex;align-items:center;justify-content:center}img{display:block;max-width:100%;max-height:100%;object-fit:contain}</style></head><body></body></html>');
    doc.close();
    const image = doc.createElement('img');
    image.alt = 'Clinic walk-in QR poster';
    image.onload = () => {
      try {
        frame.contentWindow.onafterprint = () => frame.remove();
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch { frame.remove(); setNotice('Unable to print. Please download the QR image.'); }
    };
    image.onerror = () => { frame.remove(); setNotice('Unable to prepare the QR image for printing.'); };
    doc.body.appendChild(image);
    image.src = poster;
  };
  const shareQr = async () => {
    if (!selected || !poster || sharingQr) return;
    setSharingQr(true); setNotice('');
    try {
      const result = await shareQrImage({ dataUrl: poster,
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
        <p>Id : {selected.clinic.id}</p>
        <p><PortalText text={"Scan to join today's queue at "} />{selected.clinic.name}.</p>
        <p className="doctor-qr-scan-help"><PortalText text="Scan with your phone camera or QR scanner, then tap the detected website link." /></p>
        <div className="doctor-qr-management">{selected.clinicId && <div className="doctor-qr-logo-upload">
          <label htmlFor="clinic-qr-logo"><PortalText text="Clinic logo (optional)" /></label>
          <div className="doctor-qr-logo-field"><input id="clinic-qr-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={logoBusy} onChange={event => { const file = event.target.files?.[0]; if (file) updateLogo(file); event.target.value = ''; }} />
          {selected.clinic.logo && <button className="doctor-qr-logo-remove" type="button" disabled={logoBusy} onClick={() => updateLogo(null, true)} aria-label={translateUi('Remove clinic logo')} title={translateUi('Remove clinic logo')}><Trash2 size={19} aria-hidden="true" /></button>}</div>
          <small><PortalText text="JPG, PNG or WebP, up to 5 MB. Humaeli logo is used when no clinic logo is uploaded." /></small>
          </div>}<h3><PortalText text={"QR Management"} /></h3>
          {poster ? <p><a href={poster} download={`clinic-${selected.doctorClinicId}-qr.png`}><PortalText text={"Download QR"} /></a></p> : <p role="status">{posterError || 'Preparing QR image...'}</p>}
          <div className="doctor-qr-actions"><button type="button" onClick={shareQr} disabled={sharingQr || !poster}><PortalText text={sharingQr ? "Sharing..." : "Share QR"} /></button>
            <button type="button" onClick={printQr} disabled={!poster}><PortalText text={"Print QR"} /></button></div>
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
