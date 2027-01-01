import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* Multi-page static build. Each HTML file is an entry; its single module
   script pulls in React (as a global for the design-system bundle), the
   design system, styles, and the site's component layers.
   Bundled output goes to dist/_assets so it never collides with the
   string-referenced images served from public/assets. */
export default defineConfig({
  plugins: [react()],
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
        'wellbeing-join': 'wellbeing-join.html',
        'wellbeing-in-full': 'wellbeing-in-full.html',
        'wellbeing-blogs': 'wellbeing-in-full/blog.html',
        'wellbeing-blog-1': 'wellbeing-in-full/the-work-that-does-not-appear-on-a-list.html',
        'wellbeing-blog-2': 'wellbeing-in-full/a-pause-that-fits-the-day-you-actually-have.html',
        'wellbeing-blog-3': 'wellbeing-in-full/you-do-not-have-to-make-your-feelings-tidy.html',
        'wellbeing-blog-4': 'wellbeing-in-full/when-practical-pressures-take-up-personal-space.html',
        'wellbeing-blog-5': 'wellbeing-in-full/connection-without-a-full-update.html',
        'wellbeing-blog-6': 'wellbeing-in-full/returning-does-not-need-a-restart.html',
        'wellbeing-blog-7': 'wellbeing-in-full/you-can-ask-a-clear-question-without-having-every-answer.html',
        'wellbeing-blog-8': 'wellbeing-in-full/what-you-keep-is-up-to-you.html',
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
