import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPhoneNumber } from '../src/utils/phoneCountries.js';

test('keeps a local number for the selected country', () => {
  assert.deepEqual(splitPhoneNumber('98220 45117', 'IN'), { country: 'IN', number: '9822045117' });
});
test('reads the country code of a pasted number', () => {
  assert.deepEqual(splitPhoneNumber('+91 98220 45117', 'IN'), { country: 'IN', number: '9822045117' });
  assert.deepEqual(splitPhoneNumber('+971 50 123 4567', 'IN'), { country: 'AE', number: '501234567' });
  assert.equal(splitPhoneNumber('+1 416 555 0123', 'CA').country, 'CA');
});
