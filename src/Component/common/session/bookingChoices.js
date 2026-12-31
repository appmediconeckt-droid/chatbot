// What the user can book with one professional, built from the server's quote:
// free session, remaining time, then a new paid session.
export const timeText = seconds => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60), rest = total % 60;
  return minutes || !rest ? `${minutes} min${rest ? ` ${rest} sec` : ''}` : `${rest} sec`;
};

export function bookingChoices(options, { free = true } = {}) {
  if (!options) return [];
  const available = Number(options.remainingTime?.available || 0);
  const choices = [];
  if (free && options.freeSession?.available) {
    choices.push({ key: 'free', kind: 'free', minutes: options.freeSession.minutes, price: 0, body: { payment_method: 'free' },
      name: `Free session \u2013 ${options.freeSession.minutes} min`, detail: 'You can use it once, with any one consultant or doctor' });
  }
  for (const item of options.remainingTime?.durations || []) {
    choices.push({ key: `remaining-${item.seconds}`, kind: 'remaining', minutes: Math.ceil(item.seconds / 60), price: 0,
      body: { use_remaining_time: true, duration_seconds: item.seconds },
      name: item.label, detail: item.all ? 'All of your remaining time' : 'From your remaining time' });
  }
  for (const item of options.prices || []) {
    // The server does not sell a length the user already has.
    if (available >= item.minutes * 60 || (!item.payWhenBooking && !item.standard)) continue;
    choices.push({ key: `paid-${item.minutes}`, kind: 'paid', minutes: item.minutes, price: item.price, needsPayment: item.payWhenBooking,
      body: item.payWhenBooking ? { duration_minutes: item.minutes, expected_fee: item.price } : {},
      name: `${item.minutes} minutes`, detail: item.payWhenBooking ? 'New paid session. Unused minutes stay with you' : 'New session. The fee is taken when it starts' });
  }
  return choices;
}

export function suggestedChoice(options, choices) {
  if (options?.recommended === 'free' && choices[0]?.kind === 'free') return choices[0].key;
  const remaining = choices.filter(item => item.kind === 'remaining');
  if (remaining.length) return remaining.at(-1).key;
  const standard = options?.prices?.find(item => item.standard);
  return (choices.find(item => item.key === `paid-${standard?.minutes}`) || choices[0])?.key || '';
}

// Totals of the time bought from this professional, for lists and details.
export function timeRows(balance) {
  if (!balance || !(balance.purchased || balance.reserved || balance.consumed)) return [];
  return [['Purchased', balance.purchased], ['Used', balance.consumed], ['Reserved', balance.reserved], ['Remaining', balance.available]]
    .map(([label, seconds]) => ({ label, text: timeText(seconds) }));
}
