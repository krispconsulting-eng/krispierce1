/* GET /api/programme-reminders: Vercel calls this once a day (vercel.json). It
   deletes survey answers and feedback that have reached the end of their time,
   even if payments have stopped, then emails people whose link is about to
   close. Rules are in server/surveys.js and server/payments.js. */
import { emailSender, logError, paymentsOpen, reply, sendReminders, stripeClient } from '../server/payments.js';
import { logSurveyError, removeOld, surveyDatabase } from '../server/surveys.js';

export async function GET(request) {
  const env = process.env;
  const allowed = Boolean(env.CRON_SECRET) && request.headers.get('authorization') === `Bearer ${env.CRON_SECRET}`;
  let tidied = true;
  if (allowed && env.SURVEY_DATABASE_URL) {
    try { await removeOld(surveyDatabase(env)); } catch (error) { tidied = false; logSurveyError('remove-old', error); }
  }
  if (!paymentsOpen(env)) return reply({ state: 'closed' }, tidied ? 200 : 502);
  if (!allowed) return reply({ error: 'not allowed' }, 401);
  try {
    const result = await sendReminders(new URL(request.url).origin, stripeClient(env), emailSender(env));
    return reply(result, result.failed || !tidied ? 502 : 200);
  } catch (error) {
    logError('programme-reminders', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
