import { earningsCurrency, formatEarning } from '../../utils/earningsCurrency.js';

// Shown only when earnings are converted from INR.
export default function EarningsCurrencyNote({ display }) {
  const { currency } = earningsCurrency(display);
  if (currency === 'INR') return null;
  return <small style={{ display: 'block', margin: '6px 0 12px', color: '#64748b', fontSize: 12 }}>
    Shown in {currency} at today's rate (₹100 = {formatEarning(100, display)}). Bank payouts are made in INR.{' '}
    <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a>
  </small>;
}
