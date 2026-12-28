/* Carer Wellbeing payments: the rules, kept apart from Vercel so they can be
   tested. api/checkout.js and api/stripe-webhook.js are thin wrappers.

   Payments stay closed until every setting below exists on Vercel. Card
   details never reach this site, and nothing about caring or wellbeing is
   ever sent to Stripe.

   Settings (Vercel, marked Sensitive; never commit them):
     STRIPE_SECRET_KEY          limited key: Checkout Sessions write, Prices read
     STRIPE_WEBHOOK_SECRET      from the webhook set up for /api/stripe-webhook
     STRIPE_PRICE_AUD           Stripe price ID for Australia
     STRIPE_PRICE_USD           Stripe price ID for everywhere else
     SUPABASE_URL               the Carer Wellbeing project, never SCN2A's
     SUPABASE_SECRET_KEY        server key for that project
     CW_LIVE_PAYMENTS           "approved" only once Kris approves real payments
     STRIPE_AUTOMATIC_TAX       "on" only once GST and tax registrations are set up
   The price is changed in Stripe, by pointing STRIPE_PRICE_* at a new price. */
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const PROGRAM = 'carer-wellbeing-journey';
const REQUIRED = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_AUD', 'STRIPE_PRICE_USD',
  'SUPABASE_URL', 'SUPABASE_SECRET_KEY'];

export const isLiveKey = (key = '') => /^[sr]k_live_/.test(key);

/* A live key does nothing until Kris's approval is recorded in the settings. */
export function paymentsOpen(env) {
  return REQUIRED.every((name) => env[name])
    && (!isLiveKey(env.STRIPE_SECRET_KEY) || env.CW_LIVE_PAYMENTS === 'approved');
}

export const priceFor = (currency, env) => ({ aud: env.STRIPE_PRICE_AUD, usd: env.STRIPE_PRICE_USD }[currency]);

export function checkoutOptions(currency, origin, env) {
  return {
    mode: 'payment',
    line_items: [{ price: priceFor(currency, env), quantity: 1 }],
    /* Discounts, scholarships and sponsored places are Stripe promotion codes. */
    allow_promotion_codes: true,
    /* The two prices are set by Kris, so Stripe must not convert them. */
    adaptive_pricing: { enabled: false },
    ...(env.STRIPE_AUTOMATIC_TAX === 'on' && { automatic_tax: { enabled: true } }),
    metadata: { program: PROGRAM },
    /* Copied to the charge, so a refund can be matched to this program. */
    payment_intent_data: { metadata: { program: PROGRAM } },
    integration_identifier: 'carer_wellbeing_qhvmtzre',
    success_url: `${origin}/wellbeing-join?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/wellbeing-join?cancelled=1`,
  };
}

/* 'pending' covers PayTo, where the bank answers a little later. */
export function paymentState(session) {
  if (session.metadata?.program !== PROGRAM) return 'ignored';
  return session.status === 'complete' && session.payment_status !== 'unpaid' ? 'confirmed' : 'pending';
}

/* Gives the place once the money is confirmed. Safe to run more than once for
   the same payment. */
export async function fulfil(session, store) {
  const state = paymentState(session);
  if (state !== 'confirmed') return state;
  const email = session.customer_details?.email;
  if (!email) throw new Error(`Checkout ${session.id} has no email`);
  await store.recordPayment({
    email,
    sessionId: session.id,
    paymentIntent: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
    currency: session.currency,
    amount: session.amount_total,
    promotionCode: session.discounts?.[0]?.promotion_code ?? null,
  });
  return 'confirmed';
}

/* An error thrown here makes Stripe send the message again later. */
export async function handleEvent(event, store) {
  const object = event.data.object;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return fulfil(object, store);
    case 'charge.refunded': {
      if (object.metadata?.program !== PROGRAM) return 'ignored';
      if (!object.refunded) return 'part refund, place kept';
      const found = await store.recordRefund(object.payment_intent);
      if (!found) throw new Error(`Refund for unknown payment ${object.payment_intent}`);
      return 'refunded';
    }
    default:
      return 'ignored';
  }
}

export const stripeClient = (env) => new Stripe(env.STRIPE_SECRET_KEY);

export function supabaseStore(env) {
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const rpc = async (name, args) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(`${name}: ${error.message}`);
    return data;
  };
  return {
    async recordPayment(p) {
      let userId = await rpc('user_id_for_email', { p_email: p.email });
      if (!userId) {
        /* No password: the carer signs in with a link sent to this address. */
        const { data, error } = await db.auth.admin.createUser({ email: p.email, email_confirm: true });
        /* Two messages can arrive together, so look again before giving up. */
        userId = data?.user?.id ?? await rpc('user_id_for_email', { p_email: p.email });
        if (!userId) throw new Error(`Could not create the account: ${error?.message}`);
      }
      await rpc('record_payment', { p_user: userId, p_session: p.sessionId, p_intent: p.paymentIntent,
        p_currency: p.currency, p_amount: p.amount, p_promotion: p.promotionCode });
    },
    recordRefund: (paymentIntent) => rpc('record_refund', { p_intent: paymentIntent }),
  };
}
