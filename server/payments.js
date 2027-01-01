/* Wellbeing in Full payments and access: the rules, kept apart from Vercel so
   they can be tested. The files in api/ are thin wrappers.

   There are no participant accounts or passwords, and no list of participants. Stripe is the only
   record of who paid. Each person gets a private link, and every time it opens
   the site asks Stripe whether that payment is still good. Card details never
   reach this site, and nothing about caring or wellbeing is ever sent to Stripe
   or put in an email.

   Payments stay closed until every setting below exists on Vercel.

   Settings (Vercel, marked Sensitive; never commit them):
     STRIPE_SECRET_KEY          limited key: Checkout Sessions write; Prices,
                                PaymentIntents and Charges read
     STRIPE_WEBHOOK_SECRET      from the webhook set up for /api/stripe-webhook
     STRIPE_PRICE_AUD           Stripe price ID for Australia
     STRIPE_PRICE_USD           Stripe price ID for everywhere else
     RESEND_API_KEY             sending only, for the email with the private link
     EMAIL_FROM                 the sender, such as Name <info@example.com>
     BLOB_STORE_ID              added by Vercel when the private file store is connected
     CRON_SECRET                a long random value Vercel sends with the daily reminder run
     CW_LIVE_PAYMENTS           "approved" only once Kris approves real payments
     STRIPE_AUTOMATIC_TAX       "on" only once GST and tax registrations are set up
   The price is changed in Stripe, by pointing STRIPE_PRICE_* at a new price. */
import Stripe from 'stripe';

/* DRAFT, easy to change: the pages, the emails and the access check all follow.
   accessMonths is Kris's "lets say 3 months", counted from the day of payment
   until Kris says otherwise. Refunds themselves are made in Stripe. */
export const TERMS = { adultsOnly: true, refundDays: 14, accessMonths: 3, remindDays: 14 };

const PROGRAM = 'wellbeing-in-full';
const REQUIRED = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_AUD', 'STRIPE_PRICE_USD',
  'RESEND_API_KEY', 'EMAIL_FROM', 'CRON_SECRET', 'BLOB_STORE_ID'];

export const isLiveKey = (key = '') => /^[sr]k_live_/.test(key);
export const isLinkKey = (key) => typeof key === 'string' && /^cs_[A-Za-z0-9_]{1,250}$/.test(key);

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
    payment_intent_data: { metadata: { program: PROGRAM } },
    integration_identifier: 'wellbeing_in_full_qhvmtzre',
    /* The page moves the ID behind a # at once, where servers never see it. */
    success_url: `${origin}/wellbeing-programme?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/wellbeing-join?cancelled=1`,
  };
}

/* 'pending' covers PayTo, where the bank answers a little later. */
export function paymentState(session) {
  if (session.metadata?.program !== PROGRAM) return 'ignored';
  return session.status === 'complete' && session.payment_status !== 'unpaid' ? 'confirmed' : 'pending';
}

export function accessEnds(session) {
  const start = new Date(session.created * 1000);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + TERMS.accessMonths);
  /* 30 November plus three months: end on the last day of February. */
  if (end.getUTCDate() !== start.getUTCDate()) end.setUTCDate(0);
  return end;
}

const WITH_REFUNDS = 'payment_intent.latest_charge';

/* What a payment allows now: open, pending, refunded, ended or unknown. The
   session must have been read with its latest charge. */
export function accessState(session, now = new Date()) {
  const state = paymentState(session);
  if (state === 'ignored') return 'unknown';
  if (state === 'pending') return 'pending';
  /* Only a full refund closes the link. A sponsored place has no charge. */
  if (session.payment_intent) {
    const charge = session.payment_intent.latest_charge;
    if (typeof charge?.refunded !== 'boolean') throw new Error('Stripe did not say whether this was refunded');
    if (charge.refunded) return 'refunded';
  }
  return now < accessEnds(session) ? 'open' : 'ended';
}

export async function checkLink(key, stripe, now) {
  if (!isLinkKey(key)) return { state: 'unknown' };
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(key, { expand: [WITH_REFUNDS] });
  } catch (error) {
    if (error.code === 'resource_missing') return { state: 'unknown' };
    throw error;
  }
  const state = accessState(session, now);
  return state === 'open' ? { state, until: accessEnds(session).toISOString() } : { state };
}

/* Once a link has been checked, the browser carries it in this cookie so the
   lessons can be checked too. Scripts can't read it, other sites can't use it,
   and it goes when the browser closes. */
export const linkCookie = (key) => `wif_link=${key}; Path=/; HttpOnly; Secure; SameSite=Strict`;
export const linkKeyFrom = (request) => /(?:^|;\s*)wif_link=([^;]*)/.exec(request.headers.get('cookie') ?? '')?.[1];

/* The ID sits after the #, so browsers don't send it to any server. */
export const privateLink = (session, origin) => `${origin}/wellbeing-programme#${session.id}`;

const endDate = (session) => new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeZone: 'Australia/Brisbane' }).format(accessEnds(session));

/* DRAFT wording for both emails, not approved by Kris. */
export function linkEmail(session, origin) {
  const until = endDate(session);
  return {
    subject: 'Your private link to Wellbeing in Full',
    text: [
      'Your place in Wellbeing in Full is confirmed.',
      `Open the programme here:\n${privateLink(session, origin)}`,
      `There is no password. Anyone with this link can open your programme, so please keep this email and don’t share the link. It works until ${until}.`,
      'Your weekly work stays in your own file. It isn’t sent to me.',
      'Questions? Email info@krispierce.com.au.',
      'Kris Pierce\nKris Pierce Consulting',
    ].join('\n\n'),
  };
}

export const reminderEmail = (session, origin) => ({
  subject: `Your Wellbeing in Full link closes on ${endDate(session)}`,
  text: [
    `Your private link to Wellbeing in Full closes on ${endDate(session)}.`,
    `Before then, save your file and download anything you want to keep:\n${privateLink(session, origin)}`,
    'Anything you’ve already saved stays yours. There’s nothing to pay and nothing to cancel.',
    'Questions? Email info@krispierce.com.au.',
    'Kris Pierce\nKris Pierce Consulting',
  ].join('\n\n'),
});

/* Runs once a day. Nothing records who has been reminded: each payment falls
   due on one date only, and a repeat on that date sends nothing twice. */
export async function sendReminders(origin, stripe, sendEmail, now = new Date()) {
  const day = (date) => date.toISOString().slice(0, 10);
  const due = (s) => { const d = accessEnds(s); d.setUTCDate(d.getUTCDate() - TERMS.remindDays); return day(d); };
  const oldest = new Date(now);
  oldest.setUTCMonth(oldest.getUTCMonth() - TERMS.accessMonths - 1);
  const result = { sent: 0, failed: 0 };
  for await (const s of stripe.checkout.sessions.list({ status: 'complete', created: { gte: Math.floor(oldest / 1000) },
    limit: 100, expand: [`data.${WITH_REFUNDS}`] })) {
    if (due(s) !== day(now) || accessState(s, now) !== 'open') continue;
    try { await sendEmail({ to: s.customer_details.email, once: `ending-${s.id}`, ...reminderEmail(s, origin) }); result.sent++; }
    catch { result.failed++; }
  }
  return result;
}

/* The same key twice within a day sends one email, so a repeated message from
   Stripe or a double click does no harm. */
export async function sendLink(session, origin, once, sendEmail) {
  const to = session.customer_details?.email;
  if (!to) throw new Error('This payment has no email');
  await sendEmail({ to, once, ...linkEmail(session, origin) });
}

/* An error thrown here makes Stripe send the message again later. */
export async function handleEvent(event, origin, sendEmail) {
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return 'ignored';
  const session = event.data.object;
  const state = paymentState(session);
  if (state === 'confirmed') await sendLink(session, origin, `welcome-${session.id}`, sendEmail);
  return state;
}

/* For someone who lost their link. Sends the newest one that still works, at
   most once an hour. The caller must give the same answer either way, so nobody
   can use this to find out who has paid. */
export async function resendLink(email, origin, stripe, sendEmail, now = new Date()) {
  for (const address of new Set([email, email.toLowerCase()])) {
    const { data } = await stripe.checkout.sessions.list({ customer_details: { email: address }, status: 'complete',
      limit: 100, expand: [`data.${WITH_REFUNDS}`] });
    const session = data.filter((s) => accessState(s, now) === 'open').sort((a, b) => b.created - a.created)[0];
    if (session) return sendLink(session, origin, `again-${session.id}-${now.toISOString().slice(0, 13)}`, sendEmail);
  }
}

export const stripeClient = (env) => new Stripe(env.STRIPE_SECRET_KEY);

export const emailSender = (env) => async ({ to, subject, text, once }) => {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': once },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`The email service replied ${res.status}`);
};

/* Shared by api/. Stripe's own error text can contain a private link's ID, so
   only the kind of error is ever logged. */
export const reply = (body, status = 200, headers) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
export const logError = (where, error) => console.error(`[${where}]`, error.type ? `${error.type} ${error.code ?? ''}` : error.message);
