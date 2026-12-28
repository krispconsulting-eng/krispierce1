/* POST /api/stripe-webhook: Stripe tells us here that a payment went through or
   was refunded. This, not the thank-you page, is what gives someone a place.
   Send it these events: checkout.session.completed,
   checkout.session.async_payment_succeeded and charge.refunded. */
import { handleEvent, isLiveKey, paymentsOpen, stripeClient, supabaseStore } from '../server/payments.js';

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return new Response('Payments are closed', { status: 503 });
  let event;
  try {
    event = stripeClient(env).webhooks
      .constructEvent(await request.text(), request.headers.get('stripe-signature') ?? '', env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response('Signature not recognised', { status: 400 });
  }
  /* A test payment must never give a real place. */
  if (event.livemode !== isLiveKey(env.STRIPE_SECRET_KEY)) return new Response('Wrong mode', { status: 400 });
  try {
    return Response.json({ result: await handleEvent(event, supabaseStore(env)) });
  } catch (error) {
    console.error('[stripe-webhook]', event.id, error.message);
    return new Response('Try again later', { status: 500 });
  }
}
