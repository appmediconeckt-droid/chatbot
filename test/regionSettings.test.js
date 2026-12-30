import test from 'node:test';
import assert from 'node:assert/strict';
import { countryFromDevice, countryOptions, currencyLabel, timeZoneFor, timeZoneLabel, timeZonesFor } from '../src/utils/regionSettings.js';
import { formatEarning } from '../src/utils/earningsCurrency.js';

test('the country comes from the device time zone', () => {
  assert.equal(countryFromDevice('Asia/Kolkata', 'en-US'), 'India');
  assert.equal(countryFromDevice('America/Chicago', 'en-US'), 'United States');
  assert.equal(countryFromDevice('Europe/London', 'en-GB'), 'United Kingdom');
  assert.equal(countryFromDevice('Etc/Unknown', ''), 'India');
});
test('the time zone follows the country and prefers the device', () => {
  assert.equal(timeZoneFor('India', 'America/Chicago'), 'Asia/Kolkata');
  assert.equal(timeZoneFor('United States', 'America/Chicago'), 'America/Chicago');
  assert.equal(timeZoneFor('United States', 'Asia/Kolkata'), 'America/New_York');
  assert.deepEqual(timeZonesFor('India', 'UTC'), ['Asia/Kolkata']);
  assert.equal(timeZoneLabel('Asia/Kolkata'), 'India Standard Time (UTC+5:30)');
});
test('every listed country has a currency and time zone', () => {
  assert.ok(countryOptions.length > 200);
  for (const { name } of countryOptions) { assert.ok(currencyLabel(name), name); assert.ok(timeZoneLabel(timeZoneFor(name, 'UTC')), name); }
  assert.equal(currencyLabel('India'), 'INR (₹)');
});
test('earnings convert only with a valid rate', () => {
  assert.equal(formatEarning(1234.5), '₹1,234.50');
  assert.equal(formatEarning(1000, { currency: 'USD', rate: 0.0118 }), '$11.80');
  assert.equal(formatEarning(1000, { currency: 'USD', rate: 0 }), '₹1,000.00');
});
