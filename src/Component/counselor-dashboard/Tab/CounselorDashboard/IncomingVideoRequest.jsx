import React, { useEffect, useState } from 'react';
import { UserRound, Video } from 'lucide-react';
import { getAnonymousUserDisplay } from '../../../../utils/anonymousUser';

export default function IncomingVideoRequest({ call, onAccept, onReject, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!call?.expiresAt) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [call?.expiresAt]);
  const type = String(call?.callType || call?.type || 'video').toLowerCase();
  const videoCall = call && type === 'video' ? call : null;
  const caller = videoCall ? getAnonymousUserDisplay({ ...videoCall, ...(videoCall.from || {}) }) : null;
  const expiry = Date.parse(videoCall?.expiresAt);
  const remaining = Number.isFinite(expiry) ? Math.max(0, Math.ceil((expiry - clock) / 1000)) : null;
  const requestedAt = Date.parse(videoCall?.requestedAt);
  const duration = Number.isFinite(requestedAt) && Number.isFinite(expiry) ? Math.max(1, (expiry - requestedAt) / 1000) : null;

  const respond = async action => {
    if (!videoCall || busy) return;
    const callId = videoCall.callId || videoCall.id || videoCall._id;
    if (!callId) { setError('Call details are unavailable.'); return; }
    setBusy(true);
    setError('');
    try {
      const result = action === 'accept' ? await onAccept(videoCall) : await onReject(callId);
      if (result === true || result?.success === true) onClose();
      else setError(result?.error || `Unable to ${action} the call. Please try again.`);
    } catch (failure) {
      setError(failure?.message || `Unable to ${action} the call. Please try again.`);
    } finally { setBusy(false); }
  };

  return <section className="consultant-overview__card">
    <div className="consultant-overview__head"><h2>Incoming request</h2>{videoCall && <span className="consultant-overview__live">Live</span>}</div>
    {videoCall ? <>
      <div className="consultant-overview__request"><span className="consultant-overview__request-icon"><UserRound size={23} /></span><div><strong>{caller.name}</strong><span><Video size={14} /> Video call</span></div></div>
      {remaining !== null && <div className="consultant-overview__countdown"><span>Expires in <strong>{remaining}s</strong></span>{duration && <progress value={Math.min(remaining, duration)} max={duration} aria-label="Time remaining" />}</div>}
      {error && <p className="consultant-overview__note" role="alert">{error}</p>}
      <div className="consultant-overview__request-actions"><button type="button" onClick={() => respond('decline')} disabled={busy}>Decline</button><button type="button" onClick={() => respond('accept')} disabled={busy}>Accept</button></div>
    </> : <p className="consultant-overview__empty">No incoming video calls.</p>}
  </section>;
}
