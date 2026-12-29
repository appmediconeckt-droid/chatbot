import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axiosInstance from '../../../axiosConfig';
import { feeCurrency, formatFee } from '../../../utils/consultationCurrency.js';
import { MIN_WALLET_TOP_UP, topUpWallet } from '../../../utils/razorpayCheckout';
import { SESSION_MINUTES } from './sessionState';
import './session.css';

const MODES = [['chat', 'Chat'], ['voice', 'Voice'], ['video', 'Video']];

export function SessionRequestDialog({ provider = {}, session, onSubmit, onCancel }) {
  const [minutes, setMinutes] = useState(60);
  const [mode, setMode] = useState('chat');
  const dialog = useRef(null);
  const fee = type => provider.consultationFees?.[type] ?? provider.consultationFee;
  const currency = feeCurrency(provider) || 'INR';
  const renew = Boolean(session?.canRenew);
  const [balance, setBalance] = useState(session?.walletBalance ?? null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const price = Number(fee(mode));
  const priced = currency === 'INR' && fee(mode) != null && Number.isFinite(price);
  const shortfall = priced && balance !== null ? Math.max(0, price - balance) : 0;
  const topUp = shortfall ? Math.max(MIN_WALLET_TOP_UP, Math.ceil(shortfall)) : 0;

  const addMoney = async () => {
    setPaying(true);
    setError('');
    try {
      if (await topUpWallet(topUp)) {
        const { data } = await axiosInstance.get('/api/wallet/data');
        setBalance(Number(data.balance));
      }
    } catch (paymentError) {
      setError(paymentError.response?.data?.message || paymentError.message || 'Payment could not be completed. Please try again.');
    } finally { setPaying(false); }
  };

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    return () => previous?.focus?.();
  }, []);
  useEffect(() => {
    const close = event => { if (event.key === 'Escape' && !paying) onCancel(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onCancel, paying]);

  return <div className="session-dialog__overlay" onClick={paying ? undefined : onCancel}>
    <form ref={dialog} tabIndex={-1} className="session-dialog" role="dialog" aria-modal="true" aria-labelledby="session-dialog-title"
      onClick={event => event.stopPropagation()} onSubmit={event => { event.preventDefault(); if (!topUp) onSubmit({ sessionMinutes: minutes, sessionType: mode }); }}>
      <h2 id="session-dialog-title">{renew ? 'Take a new package' : 'Request a session'}</h2>
      <p>{provider.fullName || provider.name ? `With ${provider.fullName || provider.name}` : 'With this consultant'}</p>
      <fieldset><legend>Session length</legend><div className="session-dialog__options">
        {SESSION_MINUTES.map(value => <label key={value} className={minutes === value ? 'selected' : ''}>
          <input type="radio" name="session-minutes" checked={minutes === value} onChange={() => setMinutes(value)} />{value} minutes</label>)}
      </div></fieldset>
      <fieldset><legend>How do you want to start?</legend><div className="session-dialog__options">
        {MODES.map(([value, label]) => <label key={value} className={mode === value ? 'selected' : ''}>
          <input type="radio" name="session-mode" checked={mode === value} onChange={() => setMode(value)} /><span>{label}</span>
          {fee(value) != null && <small>{formatFee(fee(value), currency)}</small>}</label>)}
      </div></fieldset>
      {balance !== null && <p className={`session-dialog__wallet${topUp ? ' session-dialog__wallet--short' : ''}`} role="status">
        <span>Wallet balance: <strong>{formatFee(balance, 'INR')}</strong></span>
        {topUp > 0 && <span>Add {formatFee(topUp, 'INR')} to continue.</span>}
      </p>}
      <p className="session-dialog__note">{renew ? 'The fee is taken from your wallet now and the package starts right away.' : 'The fee is taken once from your wallet when the consultant accepts.'} Chat, voice and video are included. Only the time you talk is counted, and you can use the minutes over any number of days.</p>
      {error && <p className="session-bar__error" role="alert">{error}</p>}
      <div className="session-dialog__actions">
        <button type="button" className="session-btn session-btn--plain" disabled={paying} onClick={onCancel}>Cancel</button>
        {topUp > 0
          ? <button type="button" className="session-btn" disabled={paying} onClick={addMoney}>{paying ? 'Opening payment...' : `Add ${formatFee(topUp, 'INR')}`}</button>
          : <button type="submit" className="session-btn">{renew ? (priced ? `Pay ${formatFee(price, currency)} and start` : 'Pay and start') : 'Send request'}</button>}
      </div>
    </form>
  </div>;
}

// Resolves to the values for POST /api/chat/start (or for a renewal when the
// last package's minutes are used), or null when canceled.
// Nothing is asked when a session is already open or requested.
export async function askSessionDetails(providerId, fallback = {}, { allowRenew = false } = {}) {
  const [state, details] = await Promise.all([
    axiosInstance.get(`/api/chat/session/${encodeURIComponent(providerId)}`).catch(() => null),
    axiosInstance.get(`/api/chat/counselor/${encodeURIComponent(providerId)}`).catch(() => null),
  ]);
  const session = state?.data?.session;
  if (session && (session.open || session.doctor || session.status === 'pending')) return {};
  return new Promise(resolve => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const finish = value => {
      resolve(value);
      window.setTimeout(() => { root.unmount(); host.remove(); }, 0);
    };
    const cancel = () => finish(null);
    root.render(<SessionRequestDialog session={allowRenew ? session : { ...session, canRenew: false }} provider={{ ...fallback, ...(details?.data?.counselor || {}) }} onSubmit={finish} onCancel={cancel} />);
  });
}
