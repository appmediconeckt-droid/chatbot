import axiosInstance from '../axiosConfig';

const RAZORPAY_SCRIPT_ID = 'razorpay-checkout-script';
export const MIN_WALLET_TOP_UP = 100;

export const loadRazorpayScript = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.getElementById(RAZORPAY_SCRIPT_ID);
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('Unable to load Razorpay checkout')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = RAZORPAY_SCRIPT_ID;
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      reject(new Error('Unable to load Razorpay checkout. Check your connection and retry.'));
    };
    document.body.appendChild(script);
  });

// Adds money to the wallet. Resolves to true when the payment is verified and
// false when the user closes the checkout without paying.
export async function topUpWallet(amount) {
  await loadRazorpayScript();
  const { data: order } = await axiosInstance.post('/api/wallet/create-order', { amount });
  if (!window.Razorpay || !order?.order_id || !order?.key_id || !order?.amount) {
    throw new Error('Payment could not be started. Please try again.');
  }
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: 'INR',
      name: 'Humaeli Wallet',
      description: 'Add money to wallet',
      order_id: order.order_id,
      theme: { color: '#00805a' },
      handler: async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
        const pending = 'Your payment is being confirmed. If the balance does not change, check your wallet before paying again.';
        try {
          const { data } = await axiosInstance.post('/api/wallet/verify-payment', { razorpay_order_id, razorpay_payment_id, razorpay_signature });
          if (!data.success) throw new Error(pending);
          window.dispatchEvent(new Event('wallet-balance-updated'));
          resolve(true);
        } catch { reject(new Error(pending)); }
      },
      modal: { ondismiss: () => resolve(false) },
    });
    checkout.open();
  });
}
