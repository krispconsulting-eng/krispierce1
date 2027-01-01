/* Payments and private links, tested without a Stripe or email account:
   messages are signed with a made-up secret in Stripe's own format, and the
   requests to Stripe and the email service are answered here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { TERMS, accessEnds, accessState, checkLink, checkoutOptions, handleEvent, paymentsOpen, resendLink, sendReminders } from '../server/payments.js';
import { GET, POST as checkout } from '../api/checkout.js';
import { POST as webhook } from '../api/stripe-webhook.js';
import { POST as link } from '../api/programme-link.js';
import { GET as reminders } from '../api/programme-reminders.js';
import { GET as files } from '../api/programme-files.js';
import { POST as surveys } from '../api/programme-surveys.js';
import { POST as feedback } from '../api/programme-feedback.js';
import { GET as removalOpen, POST as remove } from '../api/survey-removal.js';
import { linkCookie, linkKeyFrom } from '../server/payments.js';
import { isCode, readFeedback, saveFeedback, removeSurveys, saveSurvey, surveysOpen } from '../server/surveys.js';

const env = { STRIPE_SECRET_KEY: 'rk_test_made_up', STRIPE_WEBHOOK_SECRET: 'whsec_made_up', STRIPE_PRICE_AUD: 'price_aud',
  STRIPE_PRICE_USD: 'price_usd', RESEND_API_KEY: 're_made_up', EMAIL_FROM: 'Test <test@example.com>', CRON_SECRET: 'made_up_cron', BLOB_STORE_ID: 'store_made_up' };
const useEnv = (values) => { Object.keys(env).concat('CW_LIVE_PAYMENTS', 'SURVEY_DATABASE_URL', 'CW_SURVEYS', 'CW_FEEDBACK').forEach((k) => delete process.env[k]); Object.assign(process.env, values); };
const site = 'https://x.test';
const program = { program: 'wellbeing-in-full' };
const paidAt = Date.UTC(2027, 1, 1) / 1000, now = new Date('2027-03-01T00:00:00Z');
const session = (more) => ({ id: 'cs_test_1', status: 'complete', payment_status: 'paid', metadata: program, created: paidAt,
  payment_intent: { id: 'pi_1', latest_charge: { refunded: false } }, customer_details: { email: 'carer@example.com' }, ...more });
const event = (type, object, livemode = false) => ({ id: 'evt_1', object: 'event', type, livemode, data: { object } });
const post = (handler, path, body) => handler(new Request(site + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const send = (body, secret = env.STRIPE_WEBHOOK_SECRET) => {
  const payload = JSON.stringify(body);
  const signature = new Stripe('rk_test_made_up').webhooks.generateTestHeaderString({ payload, secret });
  return webhook(new Request(`${site}/api/stripe-webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }));
};
const outbox = () => { const sent = []; const fn = async (m) => { sent.push(m); }; fn.sent = sent; return fn; };
const fakeStripe = (sessions) => ({ checkout: { sessions: {
  async retrieve(id, options) {
    assert.deepEqual(options.expand, ['payment_intent.latest_charge']);
    const found = sessions.find((s) => s.id === id);
    if (!found) throw Object.assign(new Error('No such checkout.session'), { code: 'resource_missing' });
    return found;
  },
  list({ customer_details: who, created }) {
    const data = sessions.filter((s) => (!who || s.customer_details.email === who.email) && (!created || s.created >= created.gte));
    return Object.assign(Promise.resolve({ data }), { async* [Symbol.asyncIterator]() { yield* data; } });
  },
} } });

test('everything is closed until every setting exists', async () => {
  for (const name of Object.keys(env)) assert.equal(paymentsOpen({ ...env, [name]: '' }), false, name);
  useEnv({});
  assert.deepEqual(await (await GET()).json(), { open: false });
  assert.equal((await post(checkout, '/api/checkout', { currency: 'aud', adult: true })).status, 503);
  assert.deepEqual(await (await post(link, '/api/programme-link', { key: 'cs_test_1' })).json(), { state: 'closed' });
  assert.equal((await send(event('checkout.session.completed', session()))).status, 503);
});
test('a live key stays off until approval is recorded', () => {
  const live = { ...env, STRIPE_SECRET_KEY: 'rk_live_made_up' };
  assert.equal(paymentsOpen(live), false);
  assert.equal(paymentsOpen({ ...live, CW_LIVE_PAYMENTS: 'approved' }), true);
});
test('checkout uses the right price, and sends Stripe nothing about caring', () => {
  const options = checkoutOptions('usd', site, env);
  assert.equal(options.line_items[0].price, 'price_usd');
  assert.equal(options.payment_method_types, undefined);
  assert.equal(options.automatic_tax, undefined);
  assert.deepEqual(options.metadata, program);
});
test('an unknown currency, an unticked age box and a broken request are refused', async () => {
  useEnv(env);
  for (const body of [{ currency: 'eur', adult: true }, { currency: 'aud' }, { currency: 'aud', adult: 'yes' }, 'null', 'not json'])
    assert.equal((await post(checkout, '/api/checkout', body)).status, 400);
});
test('a card payment emails the private link, and nothing else personal', async () => {
  const email = outbox();
  assert.equal(await handleEvent(event('checkout.session.completed', session()), site, email), 'confirmed');
  const [m] = email.sent;
  assert.equal(m.to, 'carer@example.com');
  assert.equal(m.once, 'welcome-cs_test_1');
  assert.match(m.text, /https:\/\/x\.test\/wellbeing-programme#cs_test_1\n/);
  assert.match(m.text, /1 May 2027/);
  assert.doesNotMatch(m.subject + m.text, /—|!/);
});
test('PayTo waits until the bank confirms, and a failed payment sends nothing', async () => {
  const email = outbox();
  assert.equal(await handleEvent(event('checkout.session.completed', session({ payment_status: 'unpaid' })), site, email), 'pending');
  await handleEvent(event('checkout.session.async_payment_failed', session({ payment_status: 'unpaid' })), site, email);
  assert.equal(email.sent.length, 0);
  await handleEvent(event('checkout.session.async_payment_succeeded', session()), site, email);
  assert.equal(email.sent.length, 1);
});
test('sales of anything else are left alone', async () => {
  const email = outbox();
  assert.equal(await handleEvent(event('checkout.session.completed', session({ metadata: {} })), site, email), 'ignored');
  assert.equal(email.sent.length, 0);
  assert.equal(accessState(session({ metadata: {} }), now), 'unknown');
});
test('a link opens when paid or fully sponsored, and closes on a full refund or after its time', async () => {
  const check = async (more, at = now) => (await checkLink('cs_test_1', fakeStripe([session(more)]), at)).state;
  assert.equal(await check(), 'open');
  assert.equal(await check({ payment_status: 'no_payment_required', payment_intent: null }), 'open');
  assert.equal(await check({ payment_status: 'unpaid' }), 'pending');
  assert.equal(await check({ status: 'open', payment_status: 'unpaid', payment_intent: null }), 'pending');
  assert.equal(await check({ payment_intent: { latest_charge: { refunded: true } } }), 'refunded');
  assert.equal(await check({ payment_intent: { latest_charge: { refunded: false, amount_refunded: 5000 } } }), 'open');
  assert.equal(await check({}, new Date('2027-04-30T23:59:59Z')), 'open');
  assert.equal(await check({}, new Date('2027-05-01T00:00:00Z')), 'ended');
  await assert.rejects(check({ payment_intent: 'pi_1' }), 'never opens without knowing about refunds');
});
test('three months from 30 November ends on the last day of February', () => {
  assert.equal(TERMS.accessMonths, 3);
  assert.equal(accessEnds({ created: Date.UTC(2027, 10, 30) / 1000 }).toISOString().slice(0, 10), '2028-02-29');
});
test('one reminder goes out 14 days before the link closes, and not after a refund or to other buyers', async () => {
  const email = outbox(), stripe = fakeStripe([session(), session({ id: 'cs_test_2', payment_intent: { latest_charge: { refunded: true } } }),
    session({ id: 'cs_test_3', metadata: {} }), session({ id: 'cs_test_4', created: paidAt + 86400 })]);
  await sendReminders(site, stripe, email, new Date('2027-04-16T22:00:00Z'));
  assert.equal(email.sent.length, 0);
  assert.deepEqual(await sendReminders(site, stripe, email, new Date('2027-04-17T22:00:00Z')), { sent: 1, failed: 0 });
  assert.equal(email.sent[0].once, 'ending-cs_test_1');
  assert.match(email.sent[0].subject, /1 May 2027/);
  assert.doesNotMatch(email.sent[0].subject + email.sent[0].text, /—|!/);
  useEnv(env);
  assert.equal((await reminders(new Request(`${site}/api/programme-reminders`))).status, 401);
});
test('made-up links are refused without opening anything', async () => {
  for (const key of ['', 'pi_1', 'cs_1/../x', 'cs_' + 'a'.repeat(300), 42, null, 'cs_test_other'])
    assert.deepEqual(await checkLink(key, fakeStripe([session()]), now), { state: 'unknown' });
});
test('a lost link goes only to the address that paid, newest first, and only if it still works', async () => {
  const email = outbox(), stripe = fakeStripe([session(), session({ id: 'cs_test_2', created: paidAt + 60 }),
    session({ id: 'cs_test_3', created: paidAt + 90, payment_intent: { latest_charge: { refunded: true } } })]);
  await resendLink('nobody@example.com', site, stripe, email, now);
  assert.equal(email.sent.length, 0);
  await resendLink('Carer@Example.com', site, stripe, email, now);
  assert.equal(email.sent.length, 1);
  assert.equal(email.sent[0].to, 'carer@example.com');
  assert.match(email.sent[0].text, /#cs_test_2\n/);
  await resendLink('carer@example.com', site, stripe, email, new Date(+now + 60e3));
  assert.equal(email.sent[0].once, email.sent[1].once, 'asking twice in an hour sends one email');
});
test('the webhook refuses forged and wrong-mode messages, and accepts a signed one', async () => {
  useEnv(env);
  assert.equal((await send(event('checkout.session.completed', session()), 'whsec_wrong')).status, 400);
  assert.equal((await send(event('checkout.session.completed', session(), true))).status, 400);
  assert.equal((await send(event('customer.created', {}))).status, 200);
});
test('if the email service is down, Stripe is asked to try again, and no address or link is logged', async (t) => {
  useEnv(env);
  const calls = [], logs = [];
  let status = 500;
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return new Response('carer@example.com', { status }); });
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  assert.equal((await send(event('checkout.session.completed', session()))).status, 500);
  assert.doesNotMatch(logs.join(), /carer@|cs_test/);
  status = 200;
  assert.equal((await send(event('checkout.session.completed', session()))).status, 200);
  assert.equal(calls[1].url, 'https://api.resend.com/emails');
  assert.equal(calls[1].options.headers['Idempotency-Key'], 'welcome-cs_test_1');
  assert.deepEqual(JSON.parse(calls[1].options.body).to, ['carer@example.com']);
});

test('no lesson is sent without a working link, and nothing outside the programme can be asked for', async () => {
  const ask = (file, cookie) => files(new Request(`${site}/wellbeing-programme/${file}`, { headers: cookie ? { cookie } : {} }));
  for (const values of [{}, env]) {
    useEnv(values);
    assert.equal((await ask('eight-weeks')).headers.get('location'), '/wellbeing-programme');
    assert.ok([401, 404].includes((await ask('downloads/week-1-body-energy.pdf')).status));
    assert.ok([401, 404].includes((await ask('downloads/week-1-body-energy.pdf', 'wif_link=made_up')).status));
  }
  for (const file of ['index.json', '..%2Fsecret.pdf', 'a/b.pdf', '.env']) assert.equal((await ask(file)).status, 404, file);
});
test('the link cookie is private to this site and read back exactly', () => {
  assert.match(linkCookie('cs_test_1'), /HttpOnly; Secure; SameSite=Strict/);
  assert.equal(linkKeyFrom(new Request(site, { headers: { cookie: `a=1; ${linkCookie('cs_test_1')}` } })), 'cs_test_1');
  assert.equal(linkKeyFrom(new Request(site)), undefined);
});
test('surveys stay closed until the agreement is approved, and then need a working link', async () => {
  const survey = { code: 'ABCDE-FGHJK-MNPQR-STUVW-XYZ23-4', stage: 'start', version: '2027-01', answers: { 'BODY-01': 2 }, groupTotals: false };
  assert.equal(surveysOpen({ SURVEY_DATABASE_URL: 'x' }), false);
  useEnv(env);
  assert.deepEqual(await (await post(surveys, '/api/programme-surveys', survey)).json(), { state: 'closed' });
  assert.deepEqual(await removalOpen().json(), { open: false });
  assert.equal((await post(remove, '/api/survey-removal', { code: survey.code })).status, 503);
  useEnv({ ...env, SURVEY_DATABASE_URL: 'postgres://nowhere.invalid/x', CW_SURVEYS: 'approved' });
  assert.equal((await post(surveys, '/api/programme-surveys', survey)).status, 401);
  for (const bad of [{ ...survey, code: 'short' }, { ...survey, stage: 'middle' }, { ...survey, answers: null }])
    assert.equal((await post(surveys, '/api/programme-surveys', bad)).status, 400);
  assert.equal((await post(remove, '/api/survey-removal', { code: 'short' })).status, 400);
});
test('only the code, survey and group choice reach the database, never the link', async () => {
  const calls = [], run = async (sql, values) => { calls.push(values); return true; };
  await saveSurvey({ code: 'C', stage: 'end', version: 'v', answers: { A: 1 }, groupTotals: 'yes', email: 'x@example.com' }, run);
  await removeSurveys('C', run);
  assert.deepEqual(calls, [['C', 'end', 'v', '{"A":1}', false], ['C']]);
  assert.equal(isCode('ABCDE-FGHJK-MNPQR-STUVW-XYZ23-4'), true);
  assert.equal(isCode('ABCDE'), false);
});

test('feedback has its own switch, needs a working link and at least one answer', async () => {
  const words = { code: 'ABCDE-FGHJK-MNPQR-STUVW-XYZ23-5', version: '2027-01', helped: 'The Rest card' };
  const send = (body) => post(feedback, '/api/programme-feedback', body);
  useEnv({ ...env, SURVEY_DATABASE_URL: 'postgres://nowhere.invalid/x', CW_SURVEYS: 'approved' });
  assert.deepEqual(await (await send(words)).json(), { state: 'closed' });
  useEnv({ ...env, SURVEY_DATABASE_URL: 'postgres://nowhere.invalid/x', CW_FEEDBACK: 'approved' });
  assert.equal((await send(words)).status, 401);
  for (const bad of [{ ...words, code: 'short' }, { ...words, version: 'x' }, { ...words, helped: ' ' }, { ...words, more: 'a'.repeat(2001) }, { ...words, more: 5 }, { ...words, more: 'a\0' }, 'not json'])
    assert.equal((await send(bad)).status, 400);
});
test('only the words, feedback code and quote choice reach the database', async () => {
  const calls = [], run = async (sql, values) => { calls.push(values); return true; };
  const code = 'ABCDE-FGHJK-MNPQR-STUVW-XYZ23-5';
  await saveFeedback(readFeedback({ code, version: '2027-01', helped: ' A ', change: '', quote: 'yes', email: 'x@example.com', surveyCode: 'B' }), run);
  assert.deepEqual(calls, [[code, '2027-01', 'A', null, null, false]]);
});
