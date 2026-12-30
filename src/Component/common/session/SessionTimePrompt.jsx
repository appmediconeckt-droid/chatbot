import React, { useState } from 'react';
import { MIN_WALLET_TOP_UP, topUpWallet } from '../../../utils/razorpayCheckout';
import { rupees, sessionPrompt } from './sessionState';
import { useMinutesLeft } from './useConsultationSession';
import './session.css';

// Asks the user, two minutes before the time is over, to continue per minute
// or to end the session. It does not cover the chat, so typing can go on.
export default function SessionTimePrompt({ session, onContinue, onEnd, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // Re-renders while a call uses the minutes.
  useMinutesLeft(session);
  const prompt = sessionPrompt(session);
  if (!prompt) return null;

  const run = async (name, action) => {
    setBusy(name);
    setError('');
    try { await action(); }
    catch (failure) { setError(failure.response?.data?.error || failure.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(''); }
  };
  const topUp = Math.max(MIN_WALLET_TOP_UP, Math.ceil(prompt.rate * 5));
  const price = `${rupees(prompt.rate)}/min`;
  const title = prompt.kind === 'topup'
    ? prompt.empty ? 'Add money to keep talking' : 'Your wallet is almost empty'
    : prompt.minutes ? `Only ${prompt.minutes} min left` : 'Session time is over';
  const text = prompt.kind === 'topup'
    ? `You pay ${price}. Your chat stays open.`
    : prompt.rate <= 0 ? 'You can continue without extra cost.'
      : prompt.minutes ? `After ${prompt.minutes} min you'll be charged ${price}.` : `If you continue, you'll be charged ${price}.`;

  return <section className="session-prompt" role="alertdialog" aria-labelledby="session-prompt-title" aria-describedby="session-prompt-text">
    <h2 id="session-prompt-title">{title}</h2>
    <p id="session-prompt-text">{text}</p>
    <p className="session-prompt__wallet">Wallet balance: <strong>{rupees(prompt.balance)}</strong></p>
    {error && <p className="session-bar__error" role="alert">{error}</p>}
    <div className="session-prompt__actions">
      <button type="button" className="session-btn session-btn--plain" disabled={Boolean(busy)} onClick={() => run('end', onEnd)}>{busy === 'end' ? 'Ending...' : 'End session'}</button>
      {prompt.short
        ? <button type="button" className="session-btn" disabled={Boolean(busy)} onClick={() => run('pay', async () => { if (await topUpWallet(topUp)) await reload(); })}>{busy === 'pay' ? 'Opening payment...' : `Add ${rupees(topUp)}`}</button>
        : <button type="button" className="session-btn" disabled={Boolean(busy)} onClick={() => run('continue', onContinue)}>{busy === 'continue' ? 'Please wait...' : 'Continue'}</button>}
    </div>
  </section>;
}
