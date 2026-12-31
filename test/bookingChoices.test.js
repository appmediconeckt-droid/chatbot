import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingChoices, suggestedChoice, timeRows, timeText } from '../src/Component/common/session/bookingChoices.js';

const prices = [{ minutes: 45, price: 800, standard: false, payWhenBooking: true }, { minutes: 60, price: 1000, standard: true, payWhenBooking: true }];
const options = extra => ({ prices, freeSession: { available: false, minutes: 60 }, remainingTime: { available: 0, durations: [] }, recommended: 'paid', ...extra });
const keys = value => bookingChoices(value).map(item => item.key);

test('new users see the free session first', () => {
  const value = options({ freeSession: { available: true, minutes: 60 }, recommended: 'free' });
  assert.deepEqual(keys(value), ['free', 'paid-45', 'paid-60']);
  assert.equal(suggestedChoice(value, bookingChoices(value)), 'free');
  assert.deepEqual(bookingChoices(value, { free: false }).map(item => item.key), ['paid-45', 'paid-60']);
});
test('a paid choice sends the length and the price the user saw', () => {
  const list = bookingChoices(options());
  assert.deepEqual(list[0].body, { duration_minutes: 45, expected_fee: 800 });
  assert.equal(suggestedChoice(options(), list), 'paid-60');
});
test('remaining time costs nothing and is suggested before a new payment', () => {
  const value = options({ recommended: 'remaining', remainingTime: { available: 2400, durations: [{ seconds: 600, label: '10 min' }, { seconds: 2400, label: '40 min', all: true }] } });
  const list = bookingChoices(value);
  assert.deepEqual(list.map(item => item.key), ['remaining-600', 'remaining-2400', 'paid-45', 'paid-60']);
  assert.deepEqual(list[1].body, { use_remaining_time: true, duration_seconds: 2400 });
  assert.equal(list[1].price, 0);
  assert.equal(suggestedChoice(value, list), 'remaining-2400');
});
test('a length the user already has is not sold again', () => {
  assert.deepEqual(keys(options({ remainingTime: { available: 2700, durations: [] } })), ['paid-60']);
});
test('without payment at booking only the normal length is offered', () => {
  const value = options({ prices: prices.map(item => ({ ...item, payWhenBooking: false })) });
  assert.deepEqual(keys(value), ['paid-60']);
  assert.deepEqual(bookingChoices(value)[0].body, {});
});
test('shows exact time', () => {
  assert.equal(timeText(2400), '40 min');
  assert.equal(timeText(425), '7 min 5 sec');
  assert.equal(timeText(30), '30 sec');
  assert.deepEqual(timeRows({ purchased: 3600, consumed: 1200, reserved: 600, available: 1800 }).map(item => item.text), ['60 min', '20 min', '10 min', '30 min']);
  assert.deepEqual(timeRows({ purchased: 0, reserved: 0, consumed: 0, available: 0 }), []);
});
