/* POST /api/programme-feedback: saves optional feedback after the end survey. It
   checks for a working link and then saves the words under their own code. Nothing
   that joins them to a person or a survey is kept or logged. Rules are in
   server/surveys.js. */
import { checkLink, linkKeyFrom, logError, paymentsOpen, reply, stripeClient } from '../server/payments.js';
import { feedbackOpen, isRefusal, logSurveyError, readFeedback, saveFeedback, surveyDatabase } from '../server/surveys.js';

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env) || !feedbackOpen(env)) return reply({ state: 'closed' });
  const feedback = readFeedback(await request.json().catch(() => null) ?? {});
  if (!feedback) return reply({ error: 'the feedback does not fit' }, 400);
  try {
    if ((await checkLink(linkKeyFrom(request), stripeClient(env))).state !== 'open') return reply({ error: 'link not valid' }, 401);
  } catch (error) {
    logError('programme-feedback', error);
    return reply({ error: 'unavailable' }, 502);
  }
  try {
    return reply({ saved: await saveFeedback(feedback, surveyDatabase(env)) });
  } catch (error) {
    if (isRefusal(error)) return reply({ error: 'the feedback does not fit' }, 400);
    logSurveyError('programme-feedback', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
