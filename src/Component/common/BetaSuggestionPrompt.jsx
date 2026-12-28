import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import axios from '../../axiosConfig';
import logo from '../../assets/humaeli-logo-horizontal-cropped.png';
import { hasSeenBetaPrompt, isBetaPromptDue, markBetaPromptSeen } from '../../utils/betaPrompt';
import { PortalElement, PortalText } from './PortalTranslation';
import { PortalLanguageScope } from './portalLanguageScope';
import './BetaSuggestionPrompt.css';

const requestTypes = [
  ['BUG_REPORT', 'Report a problem', 'Problem reported from beta prompt'],
  ['FEATURE_REQUEST', 'Give a suggestion', 'Suggestion from beta prompt'],
  ['OTHER', 'Something else', 'Feedback from beta prompt'],
];
const CALL_SELECTOR = '.stream-modal-overlay, .ucm-overlay, .sms-call-overlay, .ud-ai-call-overlay';
const DIALOG_SELECTOR = 'dialog[open], [role="dialog"], [aria-modal="true"], .modal.show, .razorpay-container';

const isVisible = element => {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0
    && rect.left < window.innerWidth && rect.top < window.innerHeight
    && getComputedStyle(element).visibility !== 'hidden';
};
const anyVisible = selector => [...document.querySelectorAll(selector)].some(isVisible);
const isTyping = () => document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
const isBusy = () => document.visibilityState !== 'visible' || document.fullscreenElement
  || isTyping() || anyVisible(CALL_SELECTOR) || anyVisible(DIALOG_SELECTOR);

const currentUserId = () => localStorage.getItem('accessToken') || localStorage.getItem('token')
  ? localStorage.getItem('userId') : null;

const languageScope = () => {
  const role = String(localStorage.getItem('userRole') || '').toLowerCase();
  if (role === 'doctor' || role === 'receptionist') return role;
  return ['counselor', 'counsellor', 'counsellour', 'consultant'].includes(role) ? 'counselor' : 'patient';
};

// Shown once to a new account, three minutes into a signed-in session. The server
// decides, so another browser, device or cleared cookie cannot bring it back.
// Later feedback goes through the Feedback & Support menu.
export default function BetaSuggestionPrompt() {
  const [open, setOpen] = useState(false);
  const [inCall, setInCall] = useState(false);

  useEffect(() => {
    if (open) return undefined;
    let active = true;
    const asked = new Set();
    const timer = setInterval(async () => {
      const userId = currentUserId();
      if (!userId || asked.has(userId) || hasSeenBetaPrompt(userId) || !isBetaPromptDue(userId) || isBusy()) return;
      asked.add(userId);
      try {
        const { data } = await axios.post('/api/feedback/beta-prompt/claim');
        if (typeof data?.show !== 'boolean') return;
        markBetaPromptSeen(userId);
        if (active && data.show && currentUserId() === userId) setOpen(true);
      } catch {
        // Stay hidden when the server cannot confirm; ask again on the next page load.
      }
    }, 2000);
    return () => { active = false; clearInterval(timer); };
  }, [open]);

  // A call can arrive while the prompt is open. Hide it, keeping any typed text.
  useEffect(() => {
    if (!open) return undefined;
    const timer = setInterval(() => setInCall(anyVisible(CALL_SELECTOR)), 500);
    return () => { clearInterval(timer); setInCall(false); };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <PortalLanguageScope.Provider value={languageScope()}>
      <PromptDialog hidden={inCall} onClose={() => setOpen(false)} />
    </PortalLanguageScope.Provider>,
    document.body,
  );
}

function PromptDialog({ hidden, onClose }) {
  const [requestType, setRequestType] = useState('FEATURE_REQUEST');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const panel = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.focus();
    return () => previous?.focus?.();
  }, []);

  const handleKeyDown = event => {
    if (event.key === 'Escape' && !busy) { onClose(); return; }
    if (event.key !== 'Tab') return;
    const items = [...panel.current.querySelectorAll('button:not(:disabled), textarea, input')];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  };

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    if (description.trim().length < 10) { setError('Please write at least 10 characters.'); return; }
    setBusy(true);
    setError('');
    try {
      await axios.post('/api/feedback', {
        requestType,
        subject: requestTypes.find(([value]) => value === requestType)[2],
        description: description.trim(),
        module: 'Suggestion for Developer',
        platform: 'Web',
        appVersion: import.meta.env.VITE_APP_VERSION || '',
      });
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send your request. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="beta-prompt-overlay" style={hidden ? { display: 'none' } : undefined}>
      <div ref={panel} className="beta-prompt" role="dialog" aria-modal="true" aria-labelledby="beta-prompt-title" tabIndex={-1} onKeyDown={handleKeyDown}>
        <PortalElement as="button" type="button" className="beta-prompt-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} aria-hidden="true" /></PortalElement>
        <img className="beta-prompt-logo" src={logo} alt="Humaeli" />
        <p className="beta-prompt-notice"><PortalText text="You are using the Beta version. Your data will be migrated automatically in the coming updates." /></p>
        <h2 id="beta-prompt-title"><PortalText text="Suggestion for Developer" /></h2>
        {sent ? (
          <div className="beta-prompt-form" role="status">
            <p className="beta-prompt-thanks"><PortalText text="Thank you! Your message has been sent to our team." /></p>
            <button type="button" className="beta-prompt-submit" onClick={onClose}><PortalText text="Done" /></button>
          </div>
        ) : (
          <form className="beta-prompt-form" onSubmit={submit}>
            <div className="beta-prompt-types">
              {requestTypes.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={requestType === value} onClick={() => setRequestType(value)}><PortalText text={label} /></button>
              ))}
            </div>
            <PortalElement as="textarea" rows={4} maxLength={5000} value={description} onChange={event => setDescription(event.target.value)} aria-label="Your message" placeholder="Tell us about a problem you faced or what we should improve" />
            <p className="beta-prompt-note"><PortalText text="Please do not include passwords, OTPs or medical details." /></p>
            <p className="beta-prompt-note"><PortalText text="You can also share feedback later from Feedback & Support in the menu." /></p>
            {error && <p className="beta-prompt-error" role="alert"><PortalText text={error} /></p>}
            <div className="beta-prompt-actions">
              <button type="button" className="beta-prompt-later" onClick={onClose} disabled={busy}><PortalText text="Not now" /></button>
              <button type="submit" className="beta-prompt-submit" disabled={busy}><PortalText text={busy ? 'Sending...' : 'Send'} /></button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
