import { staffPhoneCountries } from './staffPhoneCountries.js';

export const PHONE_COUNTRIES = staffPhoneCountries.map(({ iso, name, dial }) => ({
  code: iso, label: name, dial,
}));

export function phoneCountryLabel(country, selectedCode) {
  return country.code === selectedCode
    ? `${country.dial} ${country.code}`
    : `${country.dial} — ${country.label}`;
}

// "+91 98220 45117" becomes India and 9822045117. Without a + the number is
// kept for the selected country.
export function splitPhoneNumber(value, selectedCode) {
  const raw = String(value || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+')) return { country: selectedCode, number: digits };
  const matches = PHONE_COUNTRIES.map(country => ({ ...country, digits: country.dial.replace(/\D/g, '') }))
    .filter(country => digits.startsWith(country.digits)).sort((a, b) => b.digits.length - a.digits.length);
  const match = matches.find(country => country.code === selectedCode) || matches[0];
  return match ? { country: match.code, number: digits.slice(match.digits.length) } : { country: selectedCode, number: digits };
}
