/* Releases the Wellbeing in Full blogs one at a time.

   Each blog in wellbeing-blogs.js has a releaseDate. A build leaves out every blog
   whose day has not come in Queensland: no page, no picture, no link, no sitemap
   entry, and no text in the site's scripts. Releasing the next blog means building
   the live site again on or after its day, with no change to the code.

   Vercel previews and `npm run dev` show every blog, so they can be reviewed.
   To see the site as it will be on a day: BLOG_DATE=2027-01-14 npm run build */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import blogs from '../wellbeing-blogs.js';

const SITE = 'https://krispierce.com.au';

export const queenslandDate = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/* Newest first. */
export const releasedBlogs = (day) =>
  blogs.filter((b) => b.releaseDate <= day).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));

const file = (b) => `wellbeing-in-full/${b.slug}.html`;

export default function blogRelease() {
  let released, root, outDir;
  return {
    name: 'blog-release',
    config(config, { command }) {
      root = config.root || process.cwd();
      const day = process.env.BLOG_DATE || queenslandDate();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`BLOG_DATE must look like 2027-01-14, not ${day}`);
      const showAll = command === 'serve' || (process.env.VERCEL_ENV === 'preview' && !process.env.BLOG_DATE);
      released = releasedBlogs(showAll ? '9999-12-31' : day);
      writeFileSync(join(root, 'src/released-blogs.js'),
        `/* Written by scripts/blog-release.mjs. Do not edit. */\nwindow.CW_BLOGS = ${JSON.stringify(released)};\n`);
      const input = Object.fromEntries(released.map((b) => [`wellbeing-blog-${b.slug}`, file(b)]));
      return { build: { rollupOptions: { input } } };
    },
    configResolved(c) { outDir = join(c.root, c.build.outDir); },
    writeBundle() {
      const map = join(outDir, 'sitemap.xml');
      const entries = released.map((b) => `  <url>\n    <loc>${SITE}/${file(b).replace('.html', '')}</loc>\n`
        + `    <lastmod>${b.releaseDate}</lastmod>\n    <priority>0.6</priority>\n  </url>\n`).join('');
      writeFileSync(map, readFileSync(map, 'utf8').replace('</urlset>', `${entries}</urlset>`));
      for (const b of blogs) if (b.image && !released.includes(b)) rmSync(join(outDir, b.image.src), { force: true });
    },
  };
}
