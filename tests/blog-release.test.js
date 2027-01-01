import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import blogs from '../wellbeing-blogs.js';
import { queenslandDate, releasedBlogs } from '../scripts/blog-release.mjs';

const count = (day) => releasedBlogs(day).length;

test('blogs are released one at a time, on their own day', () => {
  assert.equal(count('2027-01-06'), 0);
  const days = blogs.map((b) => b.releaseDate).sort();
  assert.equal(new Set(days).size, 8);
  days.forEach((day, i) => assert.equal(count(day), i + 1));
  assert.equal(releasedBlogs('2027-01-14')[0].title, 'Connection without a full update');
});

test('the day is counted in Queensland', () => {
  assert.equal(queenslandDate(new Date('2027-01-06T13:59:00Z')), '2027-01-06');
  assert.equal(queenslandDate(new Date('2027-01-06T14:00:00Z')), '2027-01-07');
});

test('each page carries its own release date', () => {
  for (const b of blogs) {
    const html = readFileSync(`wellbeing-in-full/${b.slug}.html`, 'utf8');
    assert.ok(html.includes(`"datePublished": "${b.releaseDate}"`), b.slug);
  }
});

/* Checks the built site, like search-ready.test.js. */
test('blog pages lead only to Wellbeing in Full', () => {
  const dir = 'dist/wellbeing-in-full';
  const pages = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html')) : [];
  for (const page of pages) {
    const body = readFileSync(`${dir}/${page}`, 'utf8').split('<body')[1];
    for (const [, href] of body.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
      assert.match(href, /^(#|tel:|\/wellbeing-in-full(?=[/#]|$)|\/wellbeing-privacy$)/, `${page} links to ${href}`);
    }
  }
});
