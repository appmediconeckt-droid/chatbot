import { useContext, useEffect, useRef, useState } from 'react';
import { PortalText, PortalElement } from './PortalTranslation';
import { PortalLanguageScope } from './portalLanguageScope';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import axios from '../../axiosConfig';
import './HelpFeedback.css';

const initialForm = () => ({ requestType: 'BUG_REPORT', subject: '', description: '', priority: 'NORMAL', module: '' });
const requestTypes = [['BUG_REPORT', 'Bug Report'], ['FEATURE_REQUEST', 'Feature Request'], ['UI_UX_IMPROVEMENT', 'UI/UX Improvement'], ['TECHNICAL_ISSUE', 'Technical Issue'], ['GENERAL_FEEDBACK', 'General Feedback'], ['OTHER', 'Other']];
export default function HelpFeedback({ scope, ...props }) {
  const inheritedScope = useContext(PortalLanguageScope);
  return <PortalLanguageScope.Provider value={scope || inheritedScope}><HelpFeedbackContent {...props} /></PortalLanguageScope.Provider>;
}
function HelpFeedbackContent({ className = '', icon, iconClassName = '', textClassName = '' }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [attachment, setAttachment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState('');
  const dialog = useRef(null);
  useEffect(() => { if (open) dialog.current?.showModal(); else if (dialog.current?.open) dialog.current.close(); }, [open]);
  const close = () => { if (!busy) { setOpen(false); setError(''); } };
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    if (form.subject.trim().length < 3 || form.description.trim().length < 10) { setError('Please enter a subject of at least 3 characters and a description of at least 10 characters.'); return; }
    if (attachment && attachment.size > 20 * 1024 * 1024) { setError('The attachment must be 20 MB or smaller.'); return; }
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    data.append('platform', 'Web');
    data.append('appVersion', import.meta.env.VITE_APP_VERSION || '');
    data.append('buildNumber', import.meta.env.VITE_BUILD_NUMBER || '');
    data.append('osVersion', navigator.userAgentData?.platform || navigator.platform || '');
    if (attachment) data.append('attachment', attachment);
    setBusy(true); setError('');
    try {
      const response = await axios.post('/api/feedback', data);
      setTicket(response.data.requestId);
      setForm(initialForm()); setAttachment(null);
    } catch (err) { setError(err.response?.data?.message || 'Could not send your request. Please try again.'); }
    finally { setBusy(false); }
  };
  return <><button type="button" className={className} onClick={() => { setTicket(''); setOpen(true); }}><span className={`help-feedback-icon ${iconClassName}`.trim()}><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#111' }} aria-hidden="true"><path fillRule="evenodd" d="M4 2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8l-6 4V4a2 2 0 0 1 2-2zm3 5v2h10V7H7zm0 4v2h7v-2H7z" /></svg></span><span className={textClassName}><PortalText text="Feedback & Support" /></span></button>
    {open && createPortal(<dialog ref={dialog} className="help-feedback-dialog" aria-labelledby="help-feedback-title" onCancel={event => { event.preventDefault(); close(); }} onClose={() => setOpen(false)}><div className="help-feedback-content">
      <div className="help-feedback-header"><div><h2 id="help-feedback-title"><PortalText text='Submit Feedback' /></h2><p><PortalText text='Help us improve your Humaeli experience.' /></p></div><button type="button" onClick={close} disabled={busy} aria-label="Close"><X size={21} /></button></div>
      {ticket ? <div role="status" className="help-feedback-success"><strong><PortalText text='Thank you. Your request has been sent.' /></strong><p><PortalText text="Request ID:" /> {ticket}</p><p><PortalText text='Your account identity is not shown to the support team.' /></p><button type="button" onClick={close}><PortalText text='Done' /></button></div> : <form onSubmit={submit}>
        <label><PortalText text='Request Type *' /><select required value={form.requestType} onChange={e => setForm({ ...form, requestType: e.target.value })}>{requestTypes.map(([value, label]) => <option value={value} key={value}><PortalText text={label} /></option>)}</select></label>
        <label><PortalText text='Subject *' /><PortalElement as="input" required minLength={3} maxLength={120} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="Briefly describe your request" /></label>
        <label><PortalText text='Description *' /><PortalElement as="textarea" required minLength={10} maxLength={5000} rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe what happened or what you would like to see" /></label>
        <label><PortalText text='Priority' /><select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option value="LOW"><PortalText text="Low" /></option><option value="NORMAL"><PortalText text="Normal" /></option><option value="HIGH"><PortalText text="High" /></option></select></label>
        <label><PortalText text='Related Screen / Module (optional)' /><PortalElement as="input" maxLength={100} value={form.module} onChange={e => setForm({ ...form, module: e.target.value })} placeholder="For example, Video Call" /></label>
        <label><PortalText text='Attachment (optional)' /><input type="file" accept=".jpg,.jpeg,.png,.pdf,.mp4,image/jpeg,image/png,application/pdf,video/mp4" onChange={e => setAttachment(e.target.files?.[0] || null)} /><span className="help-feedback-note"><PortalText text='Upload a screenshot or video: JPG, PNG, PDF or MP4, up to 20 MB.' /></span></label>
        <p className="help-feedback-note"><PortalText text='Please do not include passwords, OTPs, medical records or private consultation details in your description or attachment.' /></p>{error && <p role="alert" className="help-feedback-error"><PortalText text={error} /></p>}
        <button type="submit" className="help-feedback-submit" disabled={busy}><PortalText text={busy ? 'Sending...' : 'Submit Request'} /></button>
      </form>}
    </div></dialog>, document.body)}</>;
}