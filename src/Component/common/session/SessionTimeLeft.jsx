import React from 'react';
import useConsultationSession, { useMinutesLeft } from './useConsultationSession';
import { LOW_MINUTES } from './sessionState';
import './session.css';

// Minutes left in the package, shown inside a call to both people.
export default function SessionTimeLeft({ peerId }) {
  const { session } = useConsultationSession(peerId);
  const minutes = useMinutesLeft(session);
  if (minutes === null) return null;
  const low = minutes <= LOW_MINUTES;
  return <div className={`session-time-left${low ? ' session-time-left--low' : ''}`} role={low ? 'status' : undefined}>
    {low ? `Only ${minutes} min left` : `${minutes} min left`}
  </div>;
}
