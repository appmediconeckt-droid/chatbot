const labels = { wallet: ['Wallet', 'fa-wallet'], credit_card: ['Credit Card', 'fa-credit-card'], debit_card: ['Debit Card', 'fa-credit-card'], upi: ['UPI', 'fa-mobile-screen-button'], cash: ['Cash', 'fa-money-bill-wave'], insurance: ['Insurance', 'fa-shield-heart'] };
const methodIds = values => (Array.isArray(values) ? values : []).flatMap(value => {
  const id = typeof value === 'string' ? value : value?.id || value?.method;
  return id === 'online' ? ['credit_card', 'debit_card'] : labels[id] ? [id] : [];
});

// Adds the user's one free session when this doctor offers it and it is unused.
export function withFreeSession(options, mode) {
  if (!options.freeSession?.available || mode !== 'video') return options;
  const free = { method: 'free', id: 'free', label: 'Free session', icon: 'fa-gift', unavailableReason: '' };
  return { ...options, methods: [free, ...options.methods], displayMethods: [free, ...(options.displayMethods || options.methods)] };
}

// Wallet is a permanent booking option, independent of the doctor's optional
// card/UPI/cash choices and of older APIs that omit it from configuredMethods.
export function normalizeProviderPaymentOptions(data = {}) {
  const currency = String(data.currency || 'INR').toUpperCase();
  const available = new Set(methodIds(data.methods));
  const configured = new Set([...methodIds(data.configuredMethods), ...available, 'wallet']);
  const unavailableMethods = { ...data.unavailableMethods };
  if (currency !== 'INR') {
    unavailableMethods.wallet = 'Wallet payments currently support INR appointments only.';
  } else {
    // Wallet is an internal payment method. Older responses may still include
    // the removed test-mode/provider restriction; it must not disable Wallet.
    delete unavailableMethods.wallet;
    available.add('wallet');
  }
  const choices = ids => Array.from(ids, id => ({ method: id, id, label: labels[id][0], icon: labels[id][1], unavailableReason: unavailableMethods[id] || '' }));
  return { ...data, currency, unavailableMethods,
    methods: choices([...available].filter(id => !unavailableMethods[id])),
    displayMethods: choices(configured),
  };
}
