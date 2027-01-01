/* Exposes React + ReactDOM on window so the prebuilt design-system bundle
   (_ds_bundle.js, which references a global React) and the site's classic-style
   component files resolve the same single React instance the app is bundled with.
   Imported first in every page entry, before the design-system bundle. */
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';

/* In the browser globalThis === window, so this is the global the design-system
   bundle reads as `React`. Using globalThis keeps it correct under any host. */
globalThis.React = React;
globalThis.ReactDOM = ReactDOMClient;

/* Puts a page into #app. The build (scripts/search-ready.mjs) has already filled
   #app with the page's HTML, so React takes that over rather than redrawing it.
   In development #app is empty and React draws the page. While building,
   renderPage is set and the HTML is handed back instead. */
globalThis.mountPage = (page) => {
  if (globalThis.renderPage) { globalThis.renderedPage = globalThis.renderPage(page); return; }
  const app = document.getElementById('app');
  if (app.firstElementChild) ReactDOMClient.hydrateRoot(app, page);
  else ReactDOMClient.createRoot(app).render(page);
};

/* The entrance reveal is for what comes into view on scrolling. Anything already
   on screen stays put, so text that has been read doesn't blink. */
globalThis.belowTheFold = (el) => el.getBoundingClientRect().top >= window.innerHeight;
