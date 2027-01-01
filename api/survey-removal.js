/* /api/survey-removal: someone deletes their own survey answers or feedback
   with the matching code in their file. No payment or link is needed, so it works after access ends.
     GET           is there anywhere to delete from yet?
     POST {code}   delete; returns how many surveys or feedback went */
import { reply } from '../server/payments.js';
import { isCode, logSurveyError, removeSurveys, surveyDatabase } from '../server/surveys.js';

export const GET = () => reply({ open: Boolean(process.env.SURVEY_DATABASE_URL) });

export async function POST(request) {
  const env = process.env;
  if (!env.SURVEY_DATABASE_URL) return reply({ error: 'closed' }, 503);
  const { code } = await request.json().catch(() => null) ?? {};
  if (!isCode(code)) return reply({ error: 'check the code' }, 400);
  try {
    return reply({ removed: await removeSurveys(code, surveyDatabase(env)) });
  } catch (error) {
    logSurveyError('survey-removal', error);
    return reply({ error: 'unavailable' }, 502);
  }
}
