// Earnings are stored in INR; displayCurrency from the API holds the country's
// currency and today's rate. Without a usable rate the amount stays in INR.
export function earningsCurrency(display) {
  return display?.currency && Number(display.rate) > 0 ? { currency: display.currency, rate: Number(display.rate) } : { currency: 'INR', rate: 1 };
}

export function formatEarning(value, display, options = {}) {
  const { currency, rate } = earningsCurrency(display);
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, ...options }).format(Number(value || 0) * rate);
}

export const formatInr = value => formatEarning(value);
