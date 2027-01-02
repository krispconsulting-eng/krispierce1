/* /api/checkout: the Wellbeing in Full payment step. Settings and rules are in
   server/payments.js.
     GET                       is the programme open, and what does it cost?
     POST {currency, adult}    start a payment; returns the Stripe address to go to */
import { TERMS, checkoutOptions, logError, paymentsOpen, priceFor, reply, stripeClient } from '../server/payments.js';

const failed = (error) => {
  logError('checkout', error);
  return reply({ error: 'unavailable' }, 502);
};

export async function GET() {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ open: false });
  try {
    const stripe = stripeClient(env);
    const [aud, usd] = await Promise.all(['aud', 'usd'].map((c) => stripe.prices.retrieve(priceFor(c, env))));
    if (aud.currency !== 'aud' || usd.currency !== 'usd') throw new Error('STRIPE_PRICE_AUD or STRIPE_PRICE_USD is in the wrong currency');
    return reply({ open: true, prices: { aud: aud.unit_amount, usd: usd.unit_amount }, terms: TERMS });
  } catch (error) { return failed(error); }
}

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ error: 'closed' }, 503);
  const { currency, adult } = await request.json().catch(() => null) ?? {};
  if (currency !== 'aud' && currency !== 'usd') return reply({ error: 'unknown currency' }, 400);
  if (TERMS.adultsOnly && adult !== true) return reply({ error: 'adults only' }, 400);
  try {
    const session = await stripeClient(env).checkout.sessions
      .create(checkoutOptions(currency, new URL(request.url).origin, env));
    return reply({ url: session.url });
  } catch (error) { return failed(error); }
}
