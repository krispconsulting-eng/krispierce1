/* Caregiver: single top-level page.

   Governing files: DECISIONS.md and BRAND-BRIEF.md (Caregiver,
   10 October 2026) in the project folder. Registration and support copy comes
   from the launch plan (23 December 2026).

   Site chrome (Nav, Footer) stays in the Kris Pierce Consulting brand. The
   page body uses the Caregiver brand, scoped under .cw in
   wellbeing.css.

   Registrations go through sendLead (Web3Forms), like the site's other forms.
   Only krispierce.com.au sends: on any other address, such as a preview or
   localhost, the form shows the same states but sends nothing.

   The privacy statement (privacy.jsx, "Caregiver registrations")
   describes these fields and where they are stored. Change both together. */

/* Name, icon file, Wheel colour, Wheel label shade (Rose dawn, brand brief v3).
   Each icon file uses the same two colours as its Wheel wedge and label. */
const CW_DOMAINS = [
  ['Body & energy', 'body-energy', '#7CACC1', '#4B7A8E'],
  ['Feelings & emotions', 'feelings-emotions', '#C7788D', '#A95D72'],
  ['People & connection', 'people-connection', '#E69677', '#AA5F42'],
  ['Purpose & everyday life', 'purpose-everyday', '#E9B55A', '#986B00'],
  ['Money & practical needs', 'money-practical', '#B1C192', '#6A784C'],
  ['Home & surroundings', 'home-surroundings', '#79AE92', '#4B7E64'],
  ['Learning & interests', 'learning-interests', '#87C5CE', '#407D86'],
  ['Meaning & what matters', 'meaning-matters', '#9B85B9', '#7F6A9C'],
];

/* A still picture of the Wheel. The eight areas are listed as text below it. */
function WheelPicture() {
  const R = 150, r = 57;
  const at = (radius, deg) => {
    const a = (deg * Math.PI) / 180;
    return (radius * Math.cos(a)).toFixed(1) + ' ' + (radius * Math.sin(a)).toFixed(1);
  };
  return (
    <svg className="cw-wheel" viewBox="-300 -215 600 430" role="img"
      aria-label="The Wheel: eight equal areas of wellbeing, each in its own colour.">
      {CW_DOMAINS.map(([name, , colour, label], i) => {
        const start = i * 45 - 90;
        const mid = ((start + 22.5) * Math.PI) / 180;
        const x = Math.cos(mid) * 166, y = Math.sin(mid) * 166;
        const split = name.indexOf('&') + 1;
        const firstLine = Math.sin(mid) < -0.5 ? y - 26 : Math.sin(mid) > 0.5 ? y + 22 : y - 4;
        return (
          <g key={name}>
            <path fill={colour} d={`M${at(R, start + 0.76)}A${R} ${R} 0 0 1 ${at(R, start + 44.24)}L${at(r, start + 43)}A${r} ${r} 0 0 0 ${at(r, start + 2)}Z`} />
            <text x={x} y={firstLine} textAnchor={x > 0 ? 'start' : 'end'} fill={label}>
              {name.slice(0, split)}<tspan x={x} dy="1.15em">{name.slice(split + 1)}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const CW_MSG = {
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Check your email address and try again.',
  consentMissing: 'Tick the box to agree to receive emails.',
  sending: 'Sending your registration',
  failed: 'Your registration could not be sent. Please try again.',
  unknown: 'We could not confirm your registration. Please try again.',
};

/* Sent with each registration, so the record shows what was agreed to. */
const CW_CONSENT = 'I agree to receive emails about Caregiver. I can unsubscribe at any time.';

const CW_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CW_LIVE = /(^|\.)krispierce\.com\.au$/i.test(window.location.hostname);
const CW_TIMEOUT_MS = 20000;

/* Resolves to 'accepted' only once Web3Forms confirms receipt, 'failed' when
   it refuses, and 'unknown' when there is no readable answer (a timeout or a
   dropped connection), because the registration may have arrived. */
function submitRegistration({ firstName, email, country, attemptId }) {
  if (!CW_LIVE) return new Promise((resolve) => setTimeout(() => resolve('accepted'), 700));
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve('unknown'), CW_TIMEOUT_MS); });
  const send = sendLead({
    subject: 'Caregiver: new registration of interest',
    from_name: 'Caregiver',
    replyto: email,
    'First name': firstName || 'Not given',
    Email: email,
    Country: country || 'Not given',
    Consent: 'Yes: "' + CW_CONSENT + '"',
    Reference: attemptId,
  }).then(() => 'accepted', (err) => (err instanceof TypeError ? 'unknown' : 'failed'));
  return Promise.race([send, timeout]).finally(() => clearTimeout(timer));
}

function RegistrationForm() {
  const [form, setForm] = React.useState({ firstName: '', email: '', country: '', consent: false, check: '' });
  const [errors, setErrors] = React.useState({});
  const [status, setStatus] = React.useState('idle');
  const emailRef = React.useRef(null);
  const consentRef = React.useRef(null);
  const resultRef = React.useRef(null);
  const attemptRef = React.useRef(null);

  const sending = status === 'sending';
  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (sending) return;
    const email = form.email.trim();
    const next = {};
    if (!email) next.email = 'emailMissing';
    else if (!CW_EMAIL_RE.test(email)) next.email = 'emailInvalid';
    if (!form.consent) next.consent = 'consentMissing';
    setErrors(next);
    if (next.email) { emailRef.current && emailRef.current.focus(); return; }
    if (next.consent) { consentRef.current && consentRef.current.focus(); return; }
    /* Hidden field: only automated form fillers see it. Say it failed rather
       than thank someone whose browser filled it in. */
    if (form.check) { setStatus('failed'); return; }
    /* Same email, same reference, so a retry can be spotted as a duplicate. */
    if (!attemptRef.current || attemptRef.current.email !== email) {
      attemptRef.current = { email, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8) };
    }
    setStatus('sending');
    submitRegistration({
      firstName: form.firstName.trim(), email, country: form.country.trim(), attemptId: attemptRef.current.id,
    }).then(setStatus);
  };

  React.useEffect(() => {
    if (status === 'accepted' && resultRef.current) resultRef.current.focus();
  }, [status]);

  if (status === 'accepted') {
    return (
      <div className="cw-form" role="status" tabIndex={-1} ref={resultRef}>
        <p className="cw-form__done">Thank you. You're on the list.</p>
        <p className="cw-body">There's nothing you need to do now; we'll be in touch when there's news.</p>
        {!CW_LIVE && <p className="cw-meta">Preview only: nothing was sent.</p>}
      </div>
    );
  }

  return (
    <form className="cw-form" noValidate onSubmit={onSubmit} aria-busy={sending ? 'true' : 'false'}>
      <p className="cw-body">Be the first to hear when the eight-week Guided Journey opens. We'll email you about
        Caregiver and nothing else.</p>
      {!CW_LIVE && <p className="cw-meta">Preview only: this form doesn't send anything.</p>}

      <div className="cw-field">
        <label htmlFor="cw-first-name">First name <span className="cw-optional">(optional)</span></label>
        <input id="cw-first-name" type="text" name="given-name" autoComplete="given-name" maxLength={80}
          value={form.firstName} onChange={set('firstName')} />
      </div>

      <div className="cw-field">
        <label htmlFor="cw-email">Email</label>
        <input
          id="cw-email" ref={emailRef} type="email" name="email" autoComplete="email" inputMode="email"
          maxLength={254} required value={form.email} onChange={set('email')}
          aria-invalid={errors.email ? 'true' : 'false'} aria-describedby={errors.email ? 'cw-email-error' : undefined} />
        {errors.email && <p id="cw-email-error" className="cw-error">{CW_MSG[errors.email]}</p>}
      </div>

      <div className="cw-field">
        <label htmlFor="cw-country">Country <span className="cw-optional">(optional)</span></label>
        <input id="cw-country" type="text" name="country-name" autoComplete="country-name" maxLength={80}
          value={form.country} onChange={set('country')} />
      </div>

      <p className="cw-meta">Please don't include health details about yourself or the person you care for.</p>

      <input type="text" className="hp-field" name="cw-check" tabIndex={-1} autoComplete="off" aria-hidden="true"
        value={form.check} onChange={set('check')} />

      <div className="cw-consent">
        <input
          id="cw-consent" ref={consentRef} type="checkbox" name="consent" required
          checked={form.consent} onChange={set('consent')}
          aria-invalid={errors.consent ? 'true' : 'false'} aria-describedby={errors.consent ? 'cw-consent-error' : undefined} />
        <label htmlFor="cw-consent">{CW_CONSENT}</label>
      </div>
      {errors.consent && <p id="cw-consent-error" className="cw-error">{CW_MSG[errors.consent]}</p>}

      <p><a className="cw-tap" href="/privacy#caregiver-wellbeing">How your details are stored and used</a></p>

      <button type="submit" className="cw-btn" disabled={sending}>
        {sending ? CW_MSG.sending : 'Register my interest'}
      </button>

      <div role="status" aria-live="polite">
        {(status === 'failed' || status === 'unknown') && (
          <div className="cw-result">
            <p>{CW_MSG[status]}</p>
            <p>You can also email <a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a>.</p>
          </div>
        )}
      </div>
    </form>
  );
}

function WellbeingPage() {
  React.useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest && e.target.closest('a[href="#register-interest"]');
      if (!a) return;
      const target = document.getElementById('register-interest');
      if (!target) return;
      e.preventDefault();
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#register-interest');
      /* Focus the heading, not a field, so the purpose is read first and a
         phone keyboard doesn't cover it. */
      const heading = document.getElementById('cw-register');
      if (heading) setTimeout(() => heading.focus({ preventScroll: true }), reduce ? 0 : 450);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Nav active="wellbeing" variant="light" quiet />
      <main id="main-content" className="cw">

        <section className="cw-intro" aria-labelledby="cw-title">
          <div className="cw-wrap">
            <h1 id="cw-title" className="cw-h1">Caregiver</h1>
            <p className="cw-tagline">Space for YOU</p>
            <p className="cw-lead">Caring for someone can leave little room to consider your own wellbeing.
              Caregiver offers a place to begin.</p>
        <section className="cw-panel cw-panel--white cw-split cw-intro" aria-labelledby="cw-title">
          <div>
            <img className="cw-logo" src="/assets/caregiver/caregiver-wellbeing-logo.svg" width="734" height="288"
              alt="Caregiver Wellbeing. Space for YOU." />
            <h1 id="cw-title" className="cw-h1">Caring for someone can leave little room to consider your own
              wellbeing.</h1>
            <p className="cw-lead">Caregiver Wellbeing offers a place to begin.</p>
            <p className="cw-body">For anyone providing unpaid care, whether you care for a child, young person,
              adult or ageing parent.</p>
            <div className="cw-actions">
              <a className="cw-btn" href="#register-interest">Register your interest</a>
              <a className="cw-tap" href="#support">Need support now?</a>
            </div>
          </div>
          <WheelPicture />
        </section>

        <div className="cw-panel cw-panel--sea cw-split cw-split--top">
          <section id="caregiving" aria-labelledby="cw-caregiving">
            <h2 id="cw-caregiving" className="cw-h2">Your wellbeing belongs in the picture</h2>
            <p className="cw-body">Caring can shape your time, your routines and the choices available to you.
              Your own needs matter within that reality.</p>
            <p className="cw-body">Balance can look different from one week to the next. It can begin with
              noticing what needs attention and considering what is manageable for you.</p>
            <p className="cw-body">Caregiver brings attention to your own life alongside the care you
              provide.</p>
          </section>
          <section id="guided-journey" aria-labelledby="cw-journey">
            <h2 id="cw-journey" className="cw-h2">An eight-week Guided Journey</h2>
            <p className="cw-body">The Guided Journey will use One small thing: one action each week, taking
              less than five minutes.</p>
            <p className="cw-body">It is a way to make space to consider your wellbeing within everyday life.</p>
          </section>
        </div>

        <section id="wheel" className="cw-panel cw-panel--white" aria-labelledby="cw-wheel">
          <h2 id="cw-wheel" className="cw-h2">The Wheel</h2>
          <p className="cw-status">Coming soon</p>
          <p className="cw-body">The Wheel will offer a way to reflect on eight areas of wellbeing:</p>
          <ul className="cw-domains">
            {CW_DOMAINS.map(([name, icon]) => (
              <li key={name}><img src={`/assets/caregiver/icon-${icon}.svg`} width="56" height="56" alt="" />{name}</li>
            ))}
          </ul>
          <p className="cw-body">All eight areas have equal weight. The Wheel is for reflection, with no scores
            or ranking.</p>
        </section>

        <section id="register-interest" className="cw-panel cw-panel--sea cw-split cw-split--top" aria-labelledby="cw-register">
          <div>
            <h2 id="cw-register" className="cw-h2" tabIndex={-1}>Register your interest</h2>
            <p className="cw-body">Be the first to hear when the eight-week Guided Journey opens. We'll email you
              about Caregiver Wellbeing and nothing else.</p>
          </div>
          <div className="cw-card"><RegistrationForm /></div>
        </section>

        <div className="cw-pair">
          <section id="support" className="cw-panel cw-panel--white" aria-labelledby="cw-support">
            <h2 id="cw-support" className="cw-h2">Need support now?</h2>
            <p className="cw-body">In Australia, call:</p>
            <ul className="cw-numbers">
              <li><a className="cw-tap" href="tel:000">000</a> Triple Zero, in an emergency</li>
              <li><a className="cw-tap" href="tel:131114">13 11 14</a> Lifeline</li>
              <li><a className="cw-tap" href="tel:1800422737">1800 422 737</a> Carer Gateway, Monday to Friday,
                8am to 5pm</li>
            </ul>
            <p className="cw-body">If you're outside Australia, contact your local emergency or support service.</p>
          </section>
          <section id="contact" className="cw-panel cw-panel--white" aria-labelledby="cw-contact">
            <h2 id="cw-contact" className="cw-h2">Contact</h2>
            <p className="cw-body">Caregiver is operated by Kris Pierce Consulting.</p>
            <p className="cw-body"><a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a></p>
            <p className="cw-meta">This page provides general wellbeing information, not a diagnosis. If you are
            <p className="cw-body">Caregiver Wellbeing is operated by Kris Pierce Consulting.</p>
            <p><a className="cw-tap" href="mailto:info@krispierce.com.au">info@krispierce.com.au</a></p>
            <p className="cw-body">This page provides general wellbeing information, not a diagnosis. If you are
              worried about your health or wellbeing, talk to your GP.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

Object.assign(window, { WellbeingPage });
