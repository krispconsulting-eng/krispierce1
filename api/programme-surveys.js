/* POST /api/programme-surveys: saves a start or end survey after the person
   says yes. It checks for a working link and then saves the answers. Nothing
   that joins the two is kept or logged. Rules are in server/surveys.js. */
import { checkLink, linkKeyFrom, logError, paymentsOpen, reply, stripeClient } from '../server/payments.js';
import { isCode, isRefusal, logSurveyError, saveSurvey, surveyDatabase, surveysOpen } from '../server/surveys.js';

export async function POST(request) {
  const env = process.env;
  if (!paymentsOpen(env) || !surveysOpen(env)) return reply({ state: 'closed' });
  const survey = await request.json().catch(() => null) ?? {};
  if (!isCode(survey.code) || !['start', 'end'].includes(survey.stage) || typeof survey.version !== 'string'
    || survey.answers === null || typeof survey.answers !== 'object') return reply({ error: 'the answers do not match the survey' }, 400);
  try {
    if ((await checkLink(linkKeyFrom(request), stripeClient(env))).state !== 'open') return reply({ error: 'link not valid' }, 401);
  } catch (error) {
    logError('programme-surveys', error);
    return reply({ error: 'unavailable' }, 502);
  }
  try {
    return reply({ saved: await saveSurvey(survey, surveyDatabase(env)) });
  } catch (error) {
    if (isRefusal(error)) return reply({ error: 'the answers do not match the survey' }, 400);
    logSurveyError('programme-surveys', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
