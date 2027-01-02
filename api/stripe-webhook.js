/* POST /api/stripe-webhook: Stripe tells us here that a payment went through,
   and the person is emailed their private link. Nothing is stored.
   Send it these events: checkout.session.completed and
   checkout.session.async_payment_succeeded. Refunds need no message, because
   the link checks with Stripe each time it opens. */
import { emailSender, handleEvent, isLiveKey, logError, paymentsOpen, stripeClient } from '../server/payments.js';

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
    return Response.json({ result: await handleEvent(event, new URL(request.url).origin, emailSender(env)) });
  } catch (error) {
    logError('stripe-webhook', error);
    return new Response('Try again later', { status: 500 });
  }
}
