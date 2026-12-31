/* /api/checkout: the Wellbeing in Full payment step. Settings and rules are in
   server/payments.js.
     GET                 is the programme open, and what does it cost?
     GET ?session_id=    has this payment gone through?
     POST {currency}     start a payment; returns the Stripe address to go to */
import { checkoutOptions, paymentState, paymentsOpen, priceFor, stripeClient } from '../server/payments.js';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const failed = (error) => {
  console.error('[checkout]', error.message);
  return reply({ error: 'unavailable' }, 502);
};

export async function GET(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ open: false });
  try {
    const stripe = stripeClient(env);
    const id = new URL(request.url).searchParams.get('session_id');
    if (id) {
      if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return reply({ error: 'unknown payment' }, 400);
      return reply({ payment: paymentState(await stripe.checkout.sessions.retrieve(id)) });
    }
    const [aud, usd] = await Promise.all(['aud', 'usd'].map((c) => stripe.prices.retrieve(priceFor(c, env))));
    if (aud.currency !== 'aud' || usd.currency !== 'usd') throw new Error('STRIPE_PRICE_AUD or STRIPE_PRICE_USD is in the wrong currency');
    return reply({ open: true, prices: { aud: aud.unit_amount, usd: usd.unit_amount } });
  } catch (error) { return failed(error); }
}

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ error: 'closed' }, 503);
  const { currency } = await request.json().catch(() => ({}));
  if (currency !== 'aud' && currency !== 'usd') return reply({ error: 'unknown currency' }, 400);
  try {
    const session = await stripeClient(env).checkout.sessions
      .create(checkoutOptions(currency, new URL(request.url).origin, env));
    return reply({ url: session.url });
  } catch (error) { return failed(error); }
}
