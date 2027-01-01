/* Makes the built pages readable without JavaScript, so search engines and AI
   assistants see the words, not an empty page. Runs at the end of `vite build`.

   For each page it runs the same React code once at build time and puts the
   result inside <div id="app">. In the browser, mountPage (src/global-react.js)
   picks up that HTML instead of drawing the page again.

   It also writes every full address on the site as https://www.krispierce.com.au,
   because that is where the site sends visitors. Source files may use either. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const SITE = 'https://www.krispierce.com.au';
const toSite = (text) => text.replace(/https:\/\/krispierce\.com\.au(?![\w.-])/g, SITE);
const EMPTY_APP = '<div id="app"></div>';
/* Until React is ready a form would submit itself and put what was typed in the
   address bar. Every form here sends through React, so never let that happen. */
const FORM_GUARD = '<script>document.addEventListener("submit",function(e){e.preventDefault()},true)</script>';

async function bundle(root, entry) {
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `import { renderToString } from 'react-dom/server.browser';
        import './src/global-react.js';
        globalThis.renderPage = renderToString;
        import(${JSON.stringify('.' + entry)}).catch((e) => { globalThis.renderFailure = e; });`,
      resolveDir: root,
      loader: 'js',
    },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    loader: { '.css': 'empty' },
    logLevel: 'error',
  });
  return result.outputFiles[0].text;
}

async function renderPage(html, url, code) {
  const { window } = new JSDOM(html, { url, runScripts: 'outside-only' });
  const inert = class { observe() {} unobserve() {} disconnect() {} };
  Object.assign(window, {
    TextEncoder, TextDecoder, ResizeObserver: inert, IntersectionObserver: inert,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    fetch: () => Promise.reject(new Error('No network while building')),
  });
  window.eval(code);
  for (let i = 0; i < 100 && window.renderedPage === undefined && !window.renderFailure; i += 1) await new Promise((r) => setTimeout(r, 10));
  const out = window.renderedPage, failure = window.renderFailure;
  window.close();
  if (out === '') return null; /* a page that only redirects */
  if (!out || !/<h1[\s>]/.test(out)) throw new Error(`search-ready: ${url} came out without a heading. ${failure ? failure.stack : ''}`);
  return out;
}

export default function searchReady() {
  let config;
  return {
    name: 'search-ready',
    apply: 'build',
    configResolved(c) { config = c; },
    async closeBundle() {
      const { root } = config;
      const dist = join(root, config.build.outDir);
      const bundles = {};
      for (const file of Object.values(config.build.rollupOptions.input)) {
        const out = join(dist, file);
        let html = toSite(readFileSync(out, 'utf8'));
        if (html.includes(EMPTY_APP) && !/name="robots" content="noindex/.test(html)) {
          const entry = readFileSync(join(root, file), 'utf8').match(/<script type="module" src="([^"]+)"/)[1];
          bundles[entry] = bundles[entry] || await bundle(root, entry);
          const path = file.replace(/(\/?index)?\.html$/, '');
          const body = await renderPage(html, `${SITE}/${path}`, bundles[entry]);
          if (body) html = html.replace(EMPTY_APP, () => `${FORM_GUARD}<div id="app">${body}</div>`);
        }
        writeFileSync(out, html);
      }
      for (const name of ['sitemap.xml', 'robots.txt']) {
        const out = join(dist, name);
        if (existsSync(out)) writeFileSync(out, toSite(readFileSync(out, 'utf8')));
      }
    },
  };
}
