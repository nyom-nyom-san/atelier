export interface PaymentResult {
  ok: boolean;
  /** Message to show the user when ok is false */
  error?: string;
}

/**
 * Charge the user for the Atelier plan ($2.99/month).
 *
 * DEMO ONLY: this always succeeds straight away. When the real payment API exists, replace the
 * body with the real call, for example:
 *
 *   // 1. Ask your server to create a checkout session / payment intent for the Atelier plan.
 *   //    Never put secret keys in this app, the server does the charging:
 *   //    const res = await fetch('/api/payments/atelier', { method: 'POST', headers: {...}, body: ... });
 *   // 2. Confirm it with the payment provider's SDK (Stripe, Billplz, etc.).
 *   // 3. Return { ok: true } once the provider says the payment went through,
 *   //    or { ok: false, error: '...' } if it was declined, cancelled or the network failed.
 *
 * Remember to also store the user's plan on the server (for example in Firestore) so Atelier
 * survives a reinstall, instead of relying only on the localStorage flag used by the prototype.
 */
export async function chargeAtelierPlan(cycle: BillingCycle): Promise<PaymentResult> {
  void cycle; // tell the server which cycle was chosen: 'monthly' or 'yearly'
  return { ok: true };
}

/**
 * DEMO ONLY: pretends to email the receipt, and always succeeds.
 * When the server exists: send the receipt id to your backend (for example a Cloud Function that
 * sends the email through your mail service) and return { ok: false, error: '...' } if it fails.
 * Never send email straight from the app: the mail service key must stay on the server.
 */
export async function sendReceiptEmail(receipt: PaymentReceiptData): Promise<PaymentResult> {
  void receipt;
  return { ok: true };
}

export type BillingCycle = 'monthly' | 'yearly';

/** Atelier price in USD per month, for each billing cycle. Edit the numbers here only. */
export const ATELIER_PRICE: Record<BillingCycle, number> = { monthly: 3.49, yearly: 2.99 };

/** How much cheaper yearly is per month, worked out from the two prices above. */
export const YEARLY_SAVE_PERCENT = Math.round((1 - ATELIER_PRICE.yearly / ATELIER_PRICE.monthly) * 100);

/** What the receipt shows. When the real API exists, the server should return this after a successful charge. */
export interface PaymentReceiptData {
  id: string;               // transaction / order reference from the payment provider
  cycle: BillingCycle;
  amount: number;           // total charged in USD: $3.49, or the full year ($2.99 x 12)
  paidAt: string;           // ISO date-time
  nextBillingDate: string;  // ISO date
}

/** DEMO ONLY: builds a receipt locally. Replace with the receipt the server sends back. */
export function createDemoReceipt(cycle: BillingCycle): PaymentReceiptData {
  const now = new Date();
  const next = new Date(now);
  next.setMonth(next.getMonth() + (cycle === 'monthly' ? 1 : 12));
  const amount = cycle === 'monthly' ? ATELIER_PRICE.monthly : Math.round(ATELIER_PRICE.yearly * 12 * 100) / 100;
  const ref = Math.random().toString(36).slice(2, 8).toUpperCase();
  return { id: `TPD-${ref}`, cycle, amount, paidAt: now.toISOString(), nextBillingDate: next.toISOString() };
}

