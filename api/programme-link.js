/* POST /api/programme-link: private links. Rules are in server/payments.js.
     {key}      does this link still work? Stripe is asked every time.
     {email}    send my link again. The answer is the same whether or not that
                address has paid. */
import { checkLink, emailSender, linkCookie, logError, paymentsOpen, reply, resendLink, stripeClient } from '../server/payments.js';

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ state: 'closed' });
  const { key, email } = await request.json().catch(() => null) ?? {};
  try {
    if (key !== undefined) {
      const link = await checkLink(key, stripeClient(env));
      return reply(link, 200, link.state === 'open' ? { 'Set-Cookie': linkCookie(key) } : undefined);
    }
    const address = typeof email === 'string' ? email.trim() : '';
    if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return reply({ error: 'check the email' }, 400);
    await resendLink(address, new URL(request.url).origin, stripeClient(env), emailSender(env));
    return reply({ asked: true });
  } catch (error) {
    logError('programme-link', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
