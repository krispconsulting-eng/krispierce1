import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import searchReady from './scripts/search-ready.mjs';

/* Multi-page static build. Each HTML file is an entry; its single module
   script pulls in React (as a global for the design-system bundle), the
   design system, styles, and the site's component layers.
   Bundled output goes to dist/_assets so it never collides with the
   string-referenced images served from public/assets. */
export default defineConfig({
  plugins: [react(), searchReady()],
  build: {
    assetsDir: '_assets',
    rollupOptions: {
      input: {
        index: 'index.html',
        engagement: 'engagement/index.html',
        'engagement-expertise': 'engagement/expertise.html',
        'engagement-insights': 'engagement/insights.html',
        about: 'about.html',
        'work-with-me': 'work-with-me.html',
        portfolio: 'portfolio.html',
        resources: 'resources.html',
        contact: 'contact.html',
        privacy: 'privacy.html',
        'wellbeing-privacy': 'wellbeing-privacy.html',
        'wellbeing-join': 'wellbeing-join.html',
        'wellbeing-programme': 'wellbeing-programme.html',
        'wellbeing-survey-removal': 'wellbeing-survey-removal.html',
        'wellbeing-in-full': 'wellbeing-in-full.html',
        wellbeing: 'wellbeing.html',
        'consulting-policy-hta-engagement': 'consulting/policy-hta-engagement.html',
        'consulting-clinical-trial-readiness': 'consulting/clinical-trial-readiness.html',
        'consulting-rare-disease-strategy': 'consulting/rare-disease-strategy.html',
        'consulting-consumer-engagement-frameworks': 'consulting/consumer-engagement-frameworks.html',
        'advisory-ongoing-strategic-advisor': 'advisory/ongoing-strategic-advisor.html',
        'advisory-consumer-engagement-design': 'advisory/consumer-engagement-design.html',
        'advisory-stakeholder-alignment-program': 'advisory/stakeholder-alignment-program.html',
        'advisory-strategic-advisory-sprint': 'advisory/strategic-advisory-sprint.html',
      },
    },
  },
});
