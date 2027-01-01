/* GET /api/programme-reminders: Vercel calls this once a day (vercel.json), to
   email people whose link is about to close. Rules are in server/payments.js. */
import { emailSender, logError, paymentsOpen, reply, sendReminders, stripeClient } from '../server/payments.js';

export async function GET(request) {
  const env = process.env;
  if (!paymentsOpen(env)) return reply({ state: 'closed' });
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return reply({ error: 'not allowed' }, 401);
  try {
    const result = await sendReminders(new URL(request.url).origin, stripeClient(env), emailSender(env));
    return reply(result, result.failed ? 502 : 200);
  } catch (error) {
    logError('programme-reminders', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
