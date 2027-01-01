/* The start and end surveys. This is the only thing the programme stores, in a
   separate Postgres database (suggested: Neon, Sydney). It holds a scrambled
   copy of a random code, the month and the answers: no name, email, payment or
   exact time. Nothing here may log a code, an answer or a database message.

   Settings (Vercel, marked Sensitive; never commit them):
     SURVEY_DATABASE_URL   the connection for cw_server, which can save and delete but never read
     CW_SURVEYS            "approved" only once Kris approves the survey agreement
   Removing answers needs only the first, so it keeps working if surveys stop. */
import pg from 'pg';

export const surveysOpen = (env) => Boolean(env.SURVEY_DATABASE_URL) && env.CW_SURVEYS === 'approved';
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

export const removeSurveys = (code, run) => run('select public.delete_by_code($1) as result', [code]);

/* P0001 is the database saying the survey itself is wrong, rather than a fault. */
export const isRefusal = (error) => error.code === 'P0001';
export const logSurveyError = (where, error) => console.error(`[${where}]`, error.code ?? 'unknown');
