/* Caregiver Wellbeing: single top-level Wellbeing page.

   Governing files: DECISIONS.md and BRAND-BRIEF.md (Caregiver Wellbeing,
   10 October 2026) in the project folder. Registration and support copy comes
   from the launch plan (23 December 2026).

   Site chrome (Nav, Footer) stays in the Kris Pierce Consulting brand. The
   page body uses the Caregiver Wellbeing brand, scoped under .cw in
   wellbeing.css.

   Registrations go through sendLead (Web3Forms), like the site's other forms.
   Only krispierce.com.au sends: on any other address, such as a preview or
   localhost, the form shows the same states but sends nothing.

   The privacy statement (privacy.jsx, "Caregiver Wellbeing registrations")
   describes these fields and where they are stored. Change both together. */

const CW_DOMAINS = [
  ['Body & energy', '#275874'],
  ['Feelings & emotions', '#5F99B4'],
  ['People & connection', '#C8D8D4'],
  ['Purpose & everyday life', '#D8BA8E'],
  ['Money & practical needs', '#F7E5CC'],
  ['Home & surroundings', '#B1C0A2'],
  ['Learning & interests', '#97B6AB'],
  ['Meaning & what matters', '#4D7765'],
];

const CW_MSG = {
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Check your email address and try again.',
  consentMissing: 'Tick the box to agree to receive emails.',
  sending: 'Sending your registration',
  failed: 'Your registration could not be sent. Please try again.',
  unknown: 'We could not confirm your registration. Please try again.',
};

/* Sent with each registration, so the record shows what was agreed to. */
const CW_CONSENT = 'I agree to receive emails about Caregiver Wellbeing. I can unsubscribe at any time.';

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
    subject: 'Caregiver Wellbeing: new registration of interest',
    from_name: 'Caregiver Wellbeing',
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
        Caregiver Wellbeing and nothing else.</p>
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

      <p className="cw-meta"><a href="/privacy#caregiver-wellbeing">How your details are stored and used</a></p>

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
      <Nav active="wellbeing" variant="light" />
      <main id="main-content" className="cw">

        <section className="cw-intro" aria-labelledby="cw-title">
          <div className="cw-wrap">
            <h1 id="cw-title" className="cw-h1">Caregiver Wellbeing</h1>
            <p className="cw-tagline">Space for YOU</p>
            <p className="cw-lead">Caring for someone can leave little room to consider your own wellbeing.
              Caregiver Wellbeing offers a place to begin.</p>
            <p className="cw-body">For anyone providing unpaid care, whether you care for a child, young person,
              adult or ageing parent.</p>
            <a className="cw-btn" href="#register-interest">Register your interest</a>
          </div>
        </section>

        <section id="caregiving" className="cw-section cw-section--sand" aria-labelledby="cw-caregiving">
          <div className="cw-wrap cw-wrap--narrow">
            <h2 id="cw-caregiving" className="cw-h2">Your wellbeing belongs in the picture</h2>
            <p className="cw-body">Caring can shape your time, your routines and the choices available to you.
              Your own needs matter within that reality.</p>
            <p className="cw-body">Balance can look different from one week to the next. It can begin with
              noticing what needs attention and considering what is manageable for you.</p>
            <p className="cw-body">Caregiver Wellbeing brings attention to your own life alongside the care you
              provide.</p>
          </div>
        </section>

        <section id="guided-journey" className="cw-section" aria-labelledby="cw-journey">
          <div className="cw-wrap">
            <div className="cw-card">
              <h2 id="cw-journey" className="cw-h2">An eight-week Guided Journey</h2>
              <p className="cw-body">The Guided Journey will use One small thing: one action each week, taking
                less than five minutes.</p>
              <p className="cw-body">It is a way to make space to consider your wellbeing within everyday life.</p>
            </div>
          </div>
        </section>

        <section id="wheel" className="cw-section cw-section--white" aria-labelledby="cw-wheel">
          <div className="cw-wrap">
            <h2 id="cw-wheel" className="cw-h2">The Wheel</h2>
            <p className="cw-status">Coming soon</p>
            <p className="cw-body">The Wheel will offer a way to reflect on eight areas of wellbeing:</p>
            <ul className="cw-domains">
              {CW_DOMAINS.map(([name, colour]) => (
                <li key={name}><span className="cw-domains__mark" style={{ background: colour }} aria-hidden="true" />{name}</li>
              ))}
            </ul>
            <p className="cw-body">All eight areas have equal weight. The Wheel is for reflection, with no scores
              or ranking.</p>
          </div>
        </section>

        <section id="register-interest" className="cw-section cw-section--mist" aria-labelledby="cw-register">
          <div className="cw-wrap cw-wrap--narrow">
            <div className="cw-card">
              <h2 id="cw-register" className="cw-h2" tabIndex={-1}>Register your interest</h2>
              <RegistrationForm />
            </div>
          </div>
        </section>

        <section id="sponsorship" className="cw-section cw-section--sand" aria-labelledby="cw-sponsorship">
          <div className="cw-wrap cw-wrap--narrow">
            <h2 id="cw-sponsorship" className="cw-h2">Sponsorship</h2>
            <p className="cw-status cw-status--ocean">Coming soon</p>
          </div>
        </section>

        <section id="contact" className="cw-section" aria-labelledby="cw-contact">
          <div className="cw-wrap cw-wrap--narrow">
            <h2 id="cw-contact" className="cw-h2">Contact</h2>
            <p className="cw-body">Caregiver Wellbeing is operated by Kris Pierce Consulting.</p>
            <p className="cw-body"><a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a></p>
            <p className="cw-meta">This page provides general wellbeing information, not a diagnosis. If you are
              worried about your health or wellbeing, talk to your GP.</p>
            <div className="cw-card cw-support">
              <h2 className="cw-h2">Need support now?</h2>
              <p className="cw-body">In Australia, call Triple Zero (<a href="tel:000">000</a>) in an emergency.
                Lifeline is on <a href="tel:131114">13 11 14</a>. Carer Gateway is on{' '}
                <a href="tel:1800422737">1800 422 737</a>, Monday to Friday, 8am to 5pm.</p>
              <p className="cw-body">If you're outside Australia, contact your local emergency or support service.</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

Object.assign(window, { WellbeingPage });
