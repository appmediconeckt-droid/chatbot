import React, { useState } from 'react';
import { sessionSummary } from './sessionState';
import { useMinutesLeft } from './useConsultationSession';
import './session.css';

export default function SessionBar({ session, viewer = 'user', onComplete, onRequest }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = Boolean(session?.open);

  // Re-renders the bar as a call uses the minutes.
  useMinutesLeft(session);
  const summary = sessionSummary(session, { viewer });
  if (!summary) return null;

  const complete = async () => {
    setBusy(true);
    setError('');
    try {
      await onComplete();
      setConfirming(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not complete the session. Please try again.');
    } finally { setBusy(false); }
  };

  return <section className={`session-bar session-bar--${summary.tone}`} aria-label="Session">
    <div className="session-bar__text" role="status">
      <strong>{summary.title}</strong>
      <span>{confirming ? 'Complete now? Chat and calls will close for both of you.' : summary.detail}</span>
      {error && <span className="session-bar__error" role="alert">{error}</span>}
    </div>
    {session.canComplete && onComplete && (confirming
      ? <div className="session-bar__actions">
          <button type="button" className="session-btn session-btn--plain" disabled={busy} onClick={() => setConfirming(false)}>Keep open</button>
          <button type="button" className="session-btn" disabled={busy} onClick={complete}>{busy ? 'Completing...' : 'Yes, complete'}</button>
        </div>
      : <button type="button" className="session-btn" onClick={() => setConfirming(true)}>Complete session</button>)}
    {!open && !session.doctor && session.status !== 'pending' && onRequest && <button type="button" className="session-btn" onClick={onRequest}>{session.plans?.free ? 'Request free session' : 'Book appointment'}</button>}
  </section>;
}
