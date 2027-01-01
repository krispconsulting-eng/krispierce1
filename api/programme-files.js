/* GET /wellbeing-programme/<file> (see vercel.json): the eight weeks.

   The lessons are not in this repository, which is public, or in the website's
   own files. They sit in a private Vercel Blob store, and each request is
   checked with Stripe before a file is sent. Put the programme's files under
   programme/ in that store: index.html, its scripts and downloads/*.pdf. */
import { get } from '@vercel/blob';
import { checkLink, linkKeyFrom, logError, paymentsOpen, stripeClient } from '../server/payments.js';
import { feedbackOpen, surveysOpen } from '../server/surveys.js';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', pdf: 'application/pdf' };
const PRIVATE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
/* The site drops .html from addresses, so these two arrive without it. */
const PAGES = { 'eight-weeks': 'index.html', 'capsule-template': 'capsule-template.html' };

export async function GET(request) {
  const env = process.env;
  const url = new URL(request.url);
  const asked = url.searchParams.get('file') ?? url.pathname.replace(/^\/wellbeing-programme\//, '');
  const name = PAGES[asked] ?? asked;
  const back = (status) => asked === 'eight-weeks'
    ? new Response(null, { status: 302, headers: { ...PRIVATE, Location: '/wellbeing-programme' } })
    : new Response('Not available', { status, headers: PRIVATE });
  if (!/^(downloads\/)?[a-z0-9-]+(\.min)?\.(html|js|pdf)$/.test(name)) return back(404);
  if (!paymentsOpen(env)) return back(404);
  try {
    if ((await checkLink(linkKeyFrom(request), stripeClient(env))).state !== 'open') return back(401);
    const file = await get(`programme/${name}`, { access: 'private' });
    if (file?.statusCode !== 200) return new Response('Not found', { status: 404, headers: PRIVATE });
    /* The page sends a survey or feedback only if it is given the address for it. */
    const addresses = (surveysOpen(env) ? 'window.WIF_SURVEY_URL="/api/programme-surveys";' : '')
      + (feedbackOpen(env) ? 'window.WIF_FEEDBACK_URL="/api/programme-feedback";' : '');
    const body = name === 'index.html' && addresses
      ? (await new Response(file.stream).text()).replace('<head>', `<head><script>${addresses}</script>`)
      : file.stream;
    return new Response(body, { headers: { ...PRIVATE, 'Content-Type': TYPES[name.split('.').pop()] } });
  } catch (error) {
    logError('programme-files', error);
    return new Response('This page can’t be opened right now. Please try again in a few minutes.', { status: 502, headers: PRIVATE });
  }
}
