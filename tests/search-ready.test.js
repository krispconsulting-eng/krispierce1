/* Checks the built site the way a search engine without JavaScript sees it.
   Run `npm run build` first; the checks are skipped when there is no build. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const skip = !existsSync('dist/sitemap.xml') && 'no build in dist/';
const SITE = 'https://www.krispierce.com.au';
const redirects = JSON.parse(readFileSync('vercel.json', 'utf8')).redirects.map((r) => r.source);

test('every page in the sitemap has its words, one address and its own title', { skip }, () => {
  const urls = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const titles = new Set();
  for (const url of urls) {
    const path = url.replace(SITE, '').replace(/^\/$/, '/index');
    const file = [`dist${path}.html`, `dist${path}/index.html`].find(existsSync);
    assert.ok(file, `${url} has no page`);
    assert.ok(!redirects.includes(path), `${url} redirects, so it should not be in the sitemap`);
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes(`<link rel="canonical" href="${url}"`), `${url}: canonical differs`);
    assert.ok(!html.includes('content="noindex'), `${url} is noindex`);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${url}: needs one h1`);
    assert.match(html, /<meta name="description" content="[^"]{50,}"/, `${url}: needs a description`);
    const body = html.slice(html.indexOf('<body')).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
    if (path === '/wellbeing-in-full/blog') {
      /* A list of cards, short until more blogs are out: every blog in the sitemap must be on it. */
      const blogs = urls.filter((u) => u.startsWith(`${url.replace(/blog$/, '')}`) && u !== url);
      assert.ok(blogs.length > 0, `${url}: no blogs are out, so it should not be in the sitemap`);
      for (const b of blogs) assert.ok(html.includes(`href="${b.replace(SITE, '')}"`), `${url}: ${b} is missing without JavaScript`);
    } else {
      assert.ok(body.split(/\s+/).length > 100, `${url}: the page text is missing without JavaScript`);
    }
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!titles.has(title), `${url}: title is used twice`);
    titles.add(title);
  }
});

test('no address on the site points at the version without www', { skip }, () => {
  for (const file of ['dist/index.html', 'dist/wellbeing-in-full.html', 'dist/sitemap.xml', 'dist/robots.txt']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /https:\/\/krispierce\.com\.au/, file);
  }
});
