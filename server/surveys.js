/* The start and end surveys, and optional feedback. These are the only things
   the programme stores, in a separate Postgres database (suggested: Neon,
   Sydney). Each holds a scrambled copy of a random code, the month and what was
   sent: no name, email, payment or exact time. Feedback has its own table and
   its own code, so it isn't matched to a survey. Nothing here may log a code,
   an answer, someone's words or a database message.

   Settings (Vercel, marked Sensitive; never commit them):
     SURVEY_DATABASE_URL   the connection for cw_server, which can save and delete but never read
     CW_SURVEYS            "approved" only once Kris approves the survey agreement
     CW_FEEDBACK           "approved" only once Kris approves the feedback wording
   Removing answers needs only the first, so it keeps working if surveys stop. */
import pg from 'pg';

export const surveysOpen = (env) => Boolean(env.SURVEY_DATABASE_URL) && env.CW_SURVEYS === 'approved';
export const feedbackOpen = (env) => Boolean(env.SURVEY_DATABASE_URL) && env.CW_FEEDBACK === 'approved';
export const isCode = (code) => typeof code === 'string' && code.length <= 60 && /^[A-Z0-9]{26,40}$/i.test(code.replace(/[\s-]/g, ''));

export const surveyDatabase = (env) => async (sql, values) => {
  const client = new pg.Client({ connectionString: env.SURVEY_DATABASE_URL, connectionTimeoutMillis: 8000 });
  try {
    await client.connect();
    return (await client.query(sql, values)).rows[0].result;
  } finally { await client.end().catch(() => {}); }
};

/* True if saved, false if this code already sent this survey. The database
   refuses anything that isn't a known question with an answer from 0 to 3. */
export const saveSurvey = ({ code, stage, version, answers, groupTotals }, run) =>
  run('select public.send_survey($1, $2, $3, $4::jsonb, $5) as result', [code, stage, version, JSON.stringify(answers), groupTotals === true]);

/* The three texts, tidied, or null if nothing was written or something doesn't fit. */
const TEXTS = ['helped', 'change', 'more'];
export const readFeedback = (body) => {
  const texts = TEXTS.map((name) => body[name] ?? '');
  if (!isCode(body.code) || !/^\d{4}-\d{2}$/.test(body.version) || texts.some((t) => typeof t !== 'string' || t.length > 2000 || t.includes('\0'))) return null;
  const words = texts.map((t) => t.trim() || null);
  return words.some(Boolean) ? { code: body.code, version: body.version, words, quote: body.quote === true } : null;
};
export const saveFeedback = ({ code, version, words, quote }, run) =>
  run('select public.send_feedback($1, $2, $3, $4, $5, $6) as result', [code, version, ...words, quote]);

/* Once a day: deletes whatever has reached the end of its time. */
export const removeOld = (run) => run('select public.remove_old_surveys() as result', []);

export const removeSurveys = (code, run) => run('select public.delete_by_code($1) as result', [code]);

/* P0001 is the database saying the survey itself is wrong, rather than a fault. */
export const isRefusal = (error) => error.code === 'P0001';
export const logSurveyError = (where, error) => console.error(`[${where}]`, error.code ?? 'unknown');
