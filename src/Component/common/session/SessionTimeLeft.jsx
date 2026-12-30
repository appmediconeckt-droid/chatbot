import React from 'react';
import useConsultationSession, { useMinutesLeft } from './useConsultationSession';
import { LOW_MINUTES, rupees } from './sessionState';
import SessionTimePrompt from './SessionTimePrompt';
import './session.css';

// Minutes left in the package, or the per-minute price, shown inside a call to
// both people. The user also gets the continue/end question here.
export default function SessionTimeLeft({ peerId }) {
  const { session, reload, complete, continuePerMinute } = useConsultationSession(peerId);
  const minutes = useMinutesLeft(session);
  const perMinute = session?.open && session.overtime?.active;
  if (minutes === null && !perMinute) return null;
  const low = !perMinute && minutes <= LOW_MINUTES;
  return <>
    <div className={`session-time-left${low ? ' session-time-left--low' : ''}`} role={low ? 'status' : undefined}>
      {perMinute ? `${rupees(session.overtime.rate)}/min` : low ? `Only ${minutes} min left` : `${minutes} min left`}
    </div>
    <SessionTimePrompt session={session} onContinue={continuePerMinute} onEnd={complete} reload={reload} />
  </>;
}
