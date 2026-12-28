/* Payments, tested without a Stripe account: messages are signed with a made-up
   secret in Stripe's own format, and the database is a stand-in. */
import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { checkoutOptions, handleEvent, paymentsOpen } from '../server/payments.js';
import { GET, POST as checkout } from '../api/checkout.js';
import { POST as webhook } from '../api/stripe-webhook.js';

const env = { STRIPE_SECRET_KEY: 'rk_test_made_up', STRIPE_WEBHOOK_SECRET: 'whsec_made_up', STRIPE_PRICE_AUD: 'price_aud',
  STRIPE_PRICE_USD: 'price_usd', SUPABASE_URL: 'https://db.invalid', SUPABASE_SECRET_KEY: 'made_up' };
const useEnv = (values) => { Object.keys(env).concat('CW_LIVE_PAYMENTS').forEach((k) => delete process.env[k]); Object.assign(process.env, values); };
const program = { program: 'carer-wellbeing-journey' };
const session = (more) => ({ id: 'cs_test_1', status: 'complete', payment_status: 'paid', metadata: program, currency: 'aud',
  amount_total: 14900, payment_intent: 'pi_1', customer_details: { email: 'carer@example.com' }, discounts: [], ...more });
const event = (type, object, livemode = false) => ({ id: 'evt_1', object: 'event', type, livemode, data: { object } });
function fakeStore(known = []) {
  const payments = [], refunds = [];
  return { payments, refunds, async recordPayment(p) { payments.push(p); },
    async recordRefund(id) { refunds.push(id); return known.includes(id); } };
}
const send = (body, secret = env.STRIPE_WEBHOOK_SECRET) => {
  const payload = JSON.stringify(body);
  const signature = new Stripe('rk_test_made_up').webhooks.generateTestHeaderString({ payload, secret });
  return webhook(new Request('https://x.test/api/stripe-webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }));
};

test('payments are closed until every setting exists', async () => {
  for (const name of Object.keys(env)) assert.equal(paymentsOpen({ ...env, [name]: '' }), false, name);
  useEnv({});
  assert.deepEqual(await (await GET(new Request('https://x.test/api/checkout'))).json(), { open: false });
  assert.equal((await checkout(new Request('https://x.test/api/checkout', { method: 'POST', body: '{"currency":"aud"}' }))).status, 503);
  assert.equal((await send(event('checkout.session.completed', session()))).status, 503);
});
test('a live key stays off until approval is recorded', () => {
  const live = { ...env, STRIPE_SECRET_KEY: 'rk_live_made_up' };
  assert.equal(paymentsOpen(live), false);
  assert.equal(paymentsOpen({ ...live, CW_LIVE_PAYMENTS: 'approved' }), true);
});
test('checkout uses the right price, and sends Stripe nothing about caring', () => {
  const options = checkoutOptions('usd', 'https://krispierce.com.au', env);
  assert.equal(options.line_items[0].price, 'price_usd');
  assert.equal(options.payment_method_types, undefined);
  assert.equal(options.automatic_tax, undefined);
  assert.deepEqual(options.metadata, program);
});
test('an unknown currency is refused', async () => {
  useEnv(env);
  assert.equal((await checkout(new Request('https://x.test/api/checkout', { method: 'POST', body: '{"currency":"eur"}' }))).status, 400);
});
test('a card payment gives a place', async () => {
  const store = fakeStore();
  assert.equal(await handleEvent(event('checkout.session.completed', session()), store), 'confirmed');
  assert.deepEqual(store.payments, [{ email: 'carer@example.com', sessionId: 'cs_test_1', paymentIntent: 'pi_1', currency: 'aud', amount: 14900, promotionCode: null }]);
});
test('PayTo waits until the bank confirms', async () => {
  const store = fakeStore();
  assert.equal(await handleEvent(event('checkout.session.completed', session({ payment_status: 'unpaid' })), store), 'pending');
  assert.equal(store.payments.length, 0);
  await handleEvent(event('checkout.session.async_payment_succeeded', session()), store);
  assert.equal(store.payments.length, 1);
});
test('a failed payment gives nothing', async () => {
  const store = fakeStore();
  await handleEvent(event('checkout.session.async_payment_failed', session({ payment_status: 'unpaid' })), store);
  assert.equal(store.payments.length, 0);
});
test('a full-price code gives a place and is recorded', async () => {
  const store = fakeStore();
  await handleEvent(event('checkout.session.completed', session({ payment_status: 'no_payment_required', amount_total: 0,
    payment_intent: null, discounts: [{ promotion_code: 'promo_1' }] })), store);
  assert.equal(store.payments[0].promotionCode, 'promo_1');
  assert.equal(store.payments[0].paymentIntent, null);
});
test('sales of anything else are left alone', async () => {
  const store = fakeStore();
  assert.equal(await handleEvent(event('checkout.session.completed', session({ metadata: {} })), store), 'ignored');
  assert.equal(await handleEvent(event('charge.refunded', { metadata: {}, refunded: true, payment_intent: 'pi_9' }), store), 'ignored');
  assert.equal(store.payments.length + store.refunds.length, 0);
});
test('only a full refund ends the place, and an unmatched one is retried', async () => {
  const store = fakeStore(['pi_1']);
  await handleEvent(event('charge.refunded', { metadata: program, refunded: false, payment_intent: 'pi_1' }), store);
  assert.equal(store.refunds.length, 0);
  assert.equal(await handleEvent(event('charge.refunded', { metadata: program, refunded: true, payment_intent: 'pi_1' }), store), 'refunded');
  await assert.rejects(handleEvent(event('charge.refunded', { metadata: program, refunded: true, payment_intent: 'pi_2' }), store));
});
test('the webhook refuses forged and wrong-mode messages, and accepts a signed one', async () => {
  useEnv(env);
  assert.equal((await send(event('checkout.session.completed', session()), 'whsec_wrong')).status, 400);
  assert.equal((await send(event('checkout.session.completed', session(), true))).status, 400);
  const other = await send(event('customer.created', {}));
  assert.equal(other.status, 200);
});
test('if the database is down, Stripe is asked to try again', async () => {
  useEnv(env);
  assert.equal((await send(event('checkout.session.completed', session()))).status, 500);
});
