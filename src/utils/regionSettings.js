import { currencyCountryCodes, currencyForCountry } from './consultationCurrency.js';

// Used when a browser cannot list the time zones of a country.
const fallbackZones = {
  IN: ['Asia/Kolkata'], GB: ['Europe/London'], AE: ['Asia/Dubai'], ZA: ['Africa/Johannesburg'],
  US: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],
  CA: ['America/Toronto', 'America/Halifax', 'America/St_Johns', 'America/Winnipeg', 'America/Edmonton', 'America/Vancouver'],
  AU: ['Australia/Sydney', 'Australia/Brisbane', 'Australia/Adelaide', 'Australia/Darwin', 'Australia/Perth'],
};
const mainZones = {
  US: 'America/New_York', CA: 'America/Toronto', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', BR: 'America/Sao_Paulo', MX: 'America/Mexico_City',
  AR: 'America/Buenos_Aires', CL: 'America/Santiago', RU: 'Europe/Moscow', ID: 'Asia/Jakarta', ES: 'Europe/Madrid', PT: 'Europe/Lisbon',
  CN: 'Asia/Shanghai', KZ: 'Asia/Almaty', MN: 'Asia/Ulaanbaatar', CD: 'Africa/Kinshasa', DE: 'Europe/Berlin', EC: 'America/Guayaquil',
  MY: 'Asia/Kuala_Lumpur', UA: 'Europe/Kiev', UZ: 'Asia/Tashkent', CY: 'Asia/Nicosia',
};
const oldNames = { 'Asia/Calcutta': 'Asia/Kolkata' };
const zoneName = zone => oldNames[zone] || zone;
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const countryOptions = currencyCountryCodes
  .map(code => ({ code, name: regionNames.of(code) }))
  .filter(({ code, name }) => code !== 'EU' && currencyForCountry(name) === currencyForCountry(code))
  .sort((a, b) => a.name.localeCompare(b.name));

const codeOf = country => countryOptions.find(option => option.name === country)?.code;

function zonesForCode(code) {
  let zones = [];
  try {
    const locale = new Intl.Locale(`und-${code}`);
    zones = locale.getTimeZones?.() || locale.timeZones || [];
  } catch { /* Use the fallback list. */ }
  return zones.length ? [...new Set(zones.map(zoneName))] : fallbackZones[code] || [];
}

export const deviceTimeZone = () => zoneName(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

export function timeZonesFor(country, device = deviceTimeZone()) {
  const zones = zonesForCode(codeOf(country));
  return zones.length ? zones : [device];
}

// The device's zone when it belongs to the country, otherwise the country's main zone.
export function timeZoneFor(country, device = deviceTimeZone()) {
  const zones = timeZonesFor(country, device), main = mainZones[codeOf(country)];
  return zones.includes(device) ? device : zones.includes(main) ? main : zones[0];
}

// The device's time zone follows its location, so no location permission is needed.
export function countryFromDevice(device = deviceTimeZone(), language = globalThis.navigator?.language || '') {
  const matches = countryOptions.filter(({ code }) => zonesForCode(code).includes(device));
  const region = language.split('-').at(-1).toUpperCase();
  return (matches.find(({ code }) => code === region) || matches[0] || { name: 'India' }).name;
}

export function timeZoneLabel(zone, now = new Date()) {
  const part = timeZoneName => new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName }).formatToParts(now).find(item => item.type === 'timeZoneName')?.value || '';
  const name = part('long'), offset = part('shortOffset').replace('GMT', 'UTC');
  return !name || name.startsWith('GMT') ? `${zone.split('/').at(-1).replaceAll('_', ' ')} (${offset})` : `${name} (${offset})`;
}

export function currencyLabel(country) {
  const currency = currencyForCountry(country);
  if (!currency) return '';
  const symbol = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(item => item.type === 'currency')?.value;
  return symbol && symbol !== currency ? `${currency} (${symbol})` : currency;
}
