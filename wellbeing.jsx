/* Wellbeing in Full: the programme page, under Programmes, Caregiving.

   Name, byline, introduction, short description and approach wording: Kris,
   31 December 2026. Keep the introduction word for word. Registration and
   support copy comes from the launch plan (23 December 2026).

   Site chrome (Nav, Footer) stays in the Kris Pierce Consulting brand. The
   page body uses the Wellbeing in Full brand, scoped under .cw in
   wellbeing.css.

   Registrations go through sendLead (Web3Forms), like the site's other forms.
   Only krispierce.com.au sends: on any other address, such as a preview or
   localhost, the form shows the same states but sends nothing.

   The privacy statement (privacy.jsx, "Wellbeing in Full registrations")
   describes these fields and where they are stored. Change both together. */

/* The Wheel and the free survey are in wellbeing-wheel.jsx. */

const CW_MSG = {
  nameMissing: 'Enter your name.',
  ageMissing: 'Choose an age group, or "Prefer not to say".',
  caringForMissing: 'Choose at least one, or "Prefer not to say".',
  countryMissing: 'Choose your country.',
  stateMissing: 'Choose your state or territory.',
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Check your email address and try again.',
  consentMissing: 'Tick the box to agree to receive emails.',
  sending: 'Sending your registration',
  failed: 'Your registration could not be sent. Please try again.',
  unknown: 'We could not confirm your registration. Please try again.',
};

/* Sent with each registration, so the record shows what was agreed to. */
const CW_CONSENT = 'I agree to receive emails about Wellbeing in Full. I can unsubscribe at any time.';

const CW_NOT_SAID = 'Prefer not to say';
const CW_AGES = ['Under 18', '18 to 24', '25 to 34', '35 to 44', '45 to 54', '55 to 64', '65 to 74', '75 or over', CW_NOT_SAID];
/* Relationship only. The form never asks for the person's name or health. */
const CW_CARING_FOR = ['My child, of any age', 'My partner', 'My parent', 'My grandparent', 'My brother or sister',
  'Another family member', 'A friend or neighbour', 'Someone else', CW_NOT_SAID];
const CW_AU_STATES = ['Australian Capital Territory', 'New South Wales', 'Northern Territory', 'Queensland',
  'South Australia', 'Tasmania', 'Victoria', 'Western Australia'];
/* Worked out in the browser, not at build time: the two can spell a country
   differently. */
const cwCountries = () => {
  const codes = ('AF AL DZ AD AO AG AR AM AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD '
    + 'CL CN CO KM CG CD CK CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN '
    + 'GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI XK KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW '
    + 'MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG NU MK NO OM PK PW PS PA PG PY PE PH PL '
    + 'PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO '
    + 'TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW').split(' ');
  const names = new Intl.DisplayNames(['en-AU'], { type: 'region' });
  return codes.map((c) => names.of(c)).sort((a, b) => a.localeCompare(b, 'en-AU'));
};

const CW_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CW_LIVE = /(^|\.)krispierce\.com\.au$/i.test(window.location.hostname);
const CW_TIMEOUT_MS = 20000;

/* Resolves to 'accepted' only once Web3Forms confirms receipt, 'failed' when
   it refuses, and 'unknown' when there is no readable answer (a timeout or a
   dropped connection), because the registration may have arrived. */
function submitRegistration({ name, email, age, caringFor, country, state, attemptId }) {
  if (!CW_LIVE) return new Promise((resolve) => setTimeout(() => resolve('accepted'), 700));
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve('unknown'), CW_TIMEOUT_MS); });
  const send = sendLead({
    subject: 'Wellbeing in Full: new registration of interest',
    from_name: 'Wellbeing in Full',
    replyto: email,
    Name: name,
    Email: email,
    Age: age,
    'Cares for': caringFor.join('; '),
    Country: country,
    State: state || 'Not given',
    Consent: 'Yes: "' + CW_CONSENT + '"',
    Reference: attemptId,
  }).then(() => 'accepted', (err) => (err instanceof TypeError ? 'unknown' : 'failed'));
  return Promise.race([send, timeout]).finally(() => clearTimeout(timer));
}

/* Looks like the other dropdowns, but opens to tick boxes, because many people
   care for more than one person. Closes on Escape, or on a click or tab away. */
function CaringForField({ chosen, onToggle, hasError, children }) {
  const [open, setOpen] = React.useState(false);
  const boxRef = React.useRef(null);
  const buttonRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);

  const onKeyDown = (e) => {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    buttonRef.current.focus();
  };

  return (
    <fieldset className="cw-choices">
      <legend id="cw-caring-label">Who do you care for?</legend>
      <p className="cw-meta" id="cw-caring-hint">Choose all that apply. We don't need their name or any health details.</p>
      <div className="cw-drop" ref={boxRef} onKeyDown={onKeyDown}>
        <button type="button" ref={buttonRef} data-field="caringFor"
          className={'cw-drop__btn' + (hasError ? ' cw-drop__btn--error' : '')}
          aria-expanded={open ? 'true' : 'false'} aria-controls="cw-caring-list"
          aria-labelledby="cw-caring-label cw-caring-value"
          aria-describedby={'cw-caring-hint' + (hasError ? ' cw-caringFor-error' : '')}
          onClick={() => setOpen((o) => !o)}>
          <span id="cw-caring-value">{chosen.length ? chosen.join('; ') : 'Choose who you care for'}</span>
          <svg width="14" height="9" viewBox="0 0 14 9" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.5 1.5 7 7l5.5-5.5" /></svg>
        </button>
        <div id="cw-caring-list" className="cw-drop__list" hidden={!open}>
          {CW_CARING_FOR.map((o) => (
            <label key={o} className="cw-choice">
              <input type="checkbox" name="caring-for" value={o} checked={chosen.includes(o)} onChange={onToggle(o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </div>
      {children}
    </fieldset>
  );
}

function RegistrationForm() {
  const [form, setForm] = React.useState({
    name: '', email: '', age: '', caringFor: [], country: '', state: '', consent: false, check: '',
  });
  const [errors, setErrors] = React.useState({});
  const [status, setStatus] = React.useState('idle');
  const formRef = React.useRef(null);
  const resultRef = React.useRef(null);
  const attemptRef = React.useRef(null);
  /* These depend on the visitor's browser, so they come after the first draw,
     which has to match the HTML made at build time. */
  const [countries, setCountries] = React.useState([]);
  const [preview, setPreview] = React.useState(false);
  React.useEffect(() => { setCountries(cwCountries()); setPreview(!CW_LIVE); }, []);

  const sending = status === 'sending';
  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };

  /* A state belongs to its country, so changing country clears it. */
  const setCountry = (e) => {
    const country = e.target.value;
    setForm((f) => ({ ...f, country, state: '' }));
    setErrors((er) => ({ ...er, country: undefined, state: undefined }));
  };
  /* "Prefer not to say" and the other answers rule each other out. */
  const toggleCaring = (option) => () => {
    setForm((f) => {
      if (f.caringFor.includes(option)) return { ...f, caringFor: f.caringFor.filter((o) => o !== option) };
      if (option === CW_NOT_SAID) return { ...f, caringFor: [option] };
      return { ...f, caringFor: CW_CARING_FOR.filter((o) => o === option || (o !== CW_NOT_SAID && f.caringFor.includes(o))) };
    });
    setErrors((er) => ({ ...er, caringFor: undefined }));
  };
  const inAustralia = form.country === 'Australia';
  const invalid = (key) => ({
    'aria-invalid': errors[key] ? 'true' : 'false',
    'aria-describedby': errors[key] ? 'cw-' + key + '-error' : undefined,
  });
  const error = (key) => errors[key] && <p id={'cw-' + key + '-error'} className="cw-error">{CW_MSG[errors[key]]}</p>;

  const onSubmit = (e) => {
    e.preventDefault();
    if (sending) return;
    const email = form.email.trim();
    const next = {};
    if (!form.name.trim()) next.name = 'nameMissing';
    if (!email) next.email = 'emailMissing';
    else if (!CW_EMAIL_RE.test(email)) next.email = 'emailInvalid';
    if (!form.age) next.age = 'ageMissing';
    if (!form.caringFor.length) next.caringFor = 'caringForMissing';
    if (!form.country) next.country = 'countryMissing';
    if (inAustralia && !form.state) next.state = 'stateMissing';
    if (!form.consent) next.consent = 'consentMissing';
    setErrors(next);
    /* Keys were added in page order, so the first is the highest on the page. */
    const first = Object.keys(next)[0];
    if (first) {
      const field = formRef.current && formRef.current.querySelector('[data-field="' + first + '"]');
      if (field) field.focus();
      return;
    }
    /* Hidden field: only automated form fillers see it. Say it failed rather
       than thank someone whose browser filled it in. */
    if (form.check) { setStatus('failed'); return; }
    /* Same email, same reference, so a retry can be spotted as a duplicate. */
    if (!attemptRef.current || attemptRef.current.email !== email) {
      attemptRef.current = { email, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8) };
    }
    setStatus('sending');
    submitRegistration({
      name: form.name.trim(), email, age: form.age, caringFor: form.caringFor, country: form.country,
      state: form.state.trim(), attemptId: attemptRef.current.id,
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
        {preview && <p className="cw-meta">Preview only: nothing was sent.</p>}
      </div>
    );
  }

  return (
    <form className="cw-form" ref={formRef} noValidate onSubmit={onSubmit} aria-busy={sending ? 'true' : 'false'}>
      {preview && <p className="cw-meta">Preview only: this form doesn't send anything.</p>}

      <div className="cw-field">
        <label htmlFor="cw-name">Your name</label>
        <input id="cw-name" data-field="name" type="text" name="name" autoComplete="name" maxLength={120} required
          value={form.name} onChange={set('name')} {...invalid('name')} />
        {error('name')}
      </div>

      <div className="cw-field">
        <label htmlFor="cw-email">Email</label>
        <input
          id="cw-email" data-field="email" type="email" name="email" autoComplete="email" inputMode="email"
          maxLength={254} required value={form.email} onChange={set('email')} {...invalid('email')} />
        {error('email')}
      </div>

      <div className="cw-field">
        <label htmlFor="cw-age">Your age</label>
        <select id="cw-age" data-field="age" name="age" required value={form.age} onChange={set('age')} {...invalid('age')}>
          <option value="">Choose an age group</option>
          {CW_AGES.map((o) => <option key={o}>{o}</option>)}
        </select>
        {error('age')}
      </div>

      <CaringForField chosen={form.caringFor} onToggle={toggleCaring} hasError={!!errors.caringFor}>
        {error('caringFor')}
      </CaringForField>

      <div className="cw-field">
        <label htmlFor="cw-country">Country</label>
        <select id="cw-country" data-field="country" name="country-name" autoComplete="country-name" required
          value={form.country} onChange={setCountry} {...invalid('country')}>
          <option value="">Choose your country</option>
          <option>Australia</option>
          {countries.map((o) => <option key={o}>{o}</option>)}
        </select>
        {error('country')}
      </div>

      {inAustralia && (
        <div className="cw-field">
          <label htmlFor="cw-state">State or territory</label>
          <select id="cw-state" data-field="state" name="state" autoComplete="address-level1" required
            value={form.state} onChange={set('state')} {...invalid('state')}>
            <option value="">Choose your state or territory</option>
            {CW_AU_STATES.map((o) => <option key={o}>{o}</option>)}
          </select>
          {error('state')}
        </div>
      )}
      {form.country && !inAustralia && (
        <div className="cw-field">
          <label htmlFor="cw-state">State, province or region <span className="cw-optional">(optional)</span></label>
          <input id="cw-state" type="text" name="state" autoComplete="address-level1" maxLength={80}
            value={form.state} onChange={set('state')} />
        </div>
      )}

      <p className="cw-meta">Your age, who you care for and where you live help us see who Wellbeing in Full reaches
        and make it more useful.</p>

      <input type="text" className="hp-field" name="cw-check" tabIndex={-1} autoComplete="off" aria-hidden="true"
        value={form.check} onChange={set('check')} />

      <div className="cw-consent">
        <input
          id="cw-consent" data-field="consent" type="checkbox" name="consent" required
          checked={form.consent} onChange={set('consent')} {...invalid('consent')} />
        <label htmlFor="cw-consent">{CW_CONSENT}</label>
      </div>
      {error('consent')}

      <p><a className="cw-tap" href="/wellbeing-privacy#caregiver-wellbeing">How your details are stored and used</a></p>

      <button type="submit" className="cw-btn" disabled={sending}>
        {sending ? CW_MSG.sending : 'Register your interest'}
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

/* Eight rooms of one home, in programme order. Each holds one Dusty rose thing,
   which is the carer's own. Drawn by design-upgrade/source/scenes.js. */
const CW_ROOMS = ['body-energy', 'feelings-emotions', 'money-practical', 'people-connection',
  'purpose-everyday', 'home-surroundings', 'learning-interests', 'meaning-matters'];
function EightRooms() {
  return (
    <ul className="cw-rooms">
      {CW_ROOMS.map((key) => {
        const [name, icon, , shade] = CW_DOMAINS.find((d) => d[1] === key);
        return (
          <li key={key}>
            <img src={`/assets/caregiver/home/room-${key}.svg`} width="720" height="492" alt="" loading="lazy" />
            <p style={{ color: shade }}><img src={`/assets/caregiver/icon-${icon}.svg`} width="28" height="28" alt="" />{name}</p>
          </li>
        );
      })}
    </ul>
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
      /* Focus the opening line, not a field, so the purpose is read first and a
         phone keyboard doesn't cover it. */
      const heading = document.getElementById('cw-register-lead');
      if (heading) setTimeout(() => heading.focus({ preventScroll: true }), reduce ? 0 : 450);
    };
    document.addEventListener('click', onClick);

    /* A shared link such as /wellbeing#register-interest: the browser
       looks for the section before React has drawn it, so go there once it
       exists, and stay lined up while fonts and images settle. Stops as soon as
       the person scrolls, taps or types. */
    let linked = null;
    try { linked = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch (e) { /* malformed link */ }
    const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const align = () => linked && linked.scrollIntoView({ behavior: 'instant', block: 'start' });
    let settle = null;
    const stop = () => {
      linked = null;
      if (settle) settle.disconnect();
      moves.forEach((m) => window.removeEventListener(m, stop));
    };
    let timer;
    if (linked) {
      align();
      moves.forEach((m) => window.addEventListener(m, stop, { passive: true }));
      if (window.ResizeObserver) {
        settle = new ResizeObserver(align);
        settle.observe(document.body);
      }
      timer = setTimeout(stop, 4000);
    }

    return () => {
      document.removeEventListener('click', onClick);
      clearTimeout(timer);
      stop();
    };
  }, []);

  return (
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <main id="main-content" className="cw">

        <section className="cw-hero" aria-labelledby="cw-title">
          <div className="cw-hero__words">
            <h1 id="cw-title" className="cw-title">
              <img src="/assets/caregiver/wellbeing-in-full-logo-rose.svg" width="1214" height="238" alt="Wellbeing in Full. On our terms." />
            </h1>
            <p className="cw-lead"><strong>An eight-week, self-paced wellbeing programme for carers and caregivers.</strong></p>
            <div className="cw-actions">
              <a className="cw-btn" href="#register-interest">Register your interest</a>
              {CW_TRIAL_OPEN && <a className="cw-tap" href="#wheel">Start your free trial</a>}
              <a className="cw-tap" href="#support">Need support now?</a>
            </div>
          </div>
          <div className="cw-hero__wall">
            <div className="cw-sheet">
              <CarerWheel label="The Wheel: eight equal parts of life, each in its own colour." />
            </div>
            <img className="cw-hero__things" src="/assets/caregiver/home/on-the-bench.svg" width="570" height="410" alt="" />
          </div>
          <div className="cw-hero__more">
            <p className="cw-body">Caring can take up a great deal of time and attention. Alongside the needs of the
              person you care for, you have your own health, relationships, interests and priorities.</p>
            <p className="cw-body"><strong>Wellbeing in Full</strong> gives you space to consider eight areas of your
              life, from your energy and emotions to your connections, practical needs and what matters to you.</p>
            <p className="cw-body">You can consider <strong>one thing</strong> that feels possible in your
              circumstances, and we build on that across the weeks. At the end you have a toolkit for your own
              wellbeing. There is no score to achieve and no expectation that you change everything.</p>
            <p className="cw-body">Created by Kris Pierce, a carer with a background in health and wellbeing, the
              programme is being designed to work around the realities of caring.</p>
          </div>
        </section>

        <section id="how-it-works" className="cw-panel cw-panel--sea cw-kitchen" aria-labelledby="cw-how">
          <div className="cw-kitchen__words">
            <h2 id="cw-how" className="cw-h2">What the Wheel shows you</h2>
            <p className="cw-body">Each wedge is one part of your life. The further it reaches, the more that part is
              working for you at the moment.</p>
            <p className="cw-body">Caring can pull the wedges out of line. You might be keeping up with exercise while
              money worries go unopened on the bench, or holding the house together while nobody asks how you are.</p>
            <p className="cw-body">The aim is to bring the wedges closer to the same level, by giving a little attention
              to the parts that get missed. Some of what holds a wedge back is out of your hands, and the Wheel isn't a
              judgement of how you're doing.</p>
          </div>
          <img className="cw-kitchen__things" src="/assets/caregiver/home/unopened-post.svg" width="570" height="230" alt="" loading="lazy" />
          <div className="cw-sheet cw-sheet--standing">
            <CarerWheel values={CW_EXAMPLE} label="An example Wheel with uneven wedges." />
            <p className="cw-meta">An example. Body &amp; energy reaches close to the edge, while Money &amp; practical needs and
              Feelings &amp; emotions sit close to the centre.</p>
          </div>
        </section>

        {CW_TRIAL_OPEN && (
          <section id="wheel" className="cw-panel cw-panel--white" aria-labelledby="cw-wheel">
            <h2 id="cw-wheel" className="cw-h2">Your free trial</h2>
            <FreeSurvey />
          </section>
        )}

        <section id="programme" className="cw-programme" aria-labelledby="cw-register">
          <h2 id="cw-register" className="cw-h2 cw-h2--big">The eight-week programme</h2>
          <div className="cw-columns">
            <p className="cw-body">Wellbeing in Full recognises that wellbeing includes more than physical health. It
              brings together eight areas of life and invites carers to choose what, if anything, they would like to
              focus on.</p>
            <p className="cw-body">There is one lesson a week, each with a wellness activity, and these build up over
              the programme. There is no requirement to change everything or work through the programme in a
              particular way.</p>
            <p className="cw-body">It's for anyone providing unpaid care, whether you care for a child, young person,
              adult or ageing parent. It will include a fuller survey and your own Wheel. If a week falls apart, you
              pick up where you left off.</p>
          </div>
          <EightRooms />
        </section>

        <section id="register-interest" className="cw-panel cw-panel--sea cw-split cw-split--top cw-register" aria-labelledby="cw-register-lead">
          <div className="cw-register__words">
            <p id="cw-register-lead" className="cw-body" tabIndex={-1}>It isn't open yet. Register your interest and be the first to hear when it is. We'll
              email you about Wellbeing in Full and nothing else.</p>
            <img className="cw-register__door" src="/assets/caregiver/home/front-door.svg" width="680" height="472" alt="" loading="lazy" />
          </div>
          <div className="cw-card"><RegistrationForm /></div>
        </section>

        {window.CW_BLOGS.length > 0 && (
          <section id="blog" className="cw-panel cw-panel--white" aria-labelledby="cw-blog">
            <h2 id="cw-blog" className="cw-h2">From the blog</h2>
            <p><a className="cw-btn" href="/wellbeing/blog">Read the blog</a></p>
          </section>
        )}

        <section id="speaking" className="cw-panel cw-panel--white cw-split cw-split--top" aria-labelledby="cw-speaking">
          <div>
            <h2 id="cw-speaking" className="cw-h2">For workplaces and organisations</h2>
            <p className="cw-body">Many people at work are also caring for someone, and it often goes unsaid. Kris Pierce
              can speak to your team about caring, work and the eight parts of the Wheel.</p>
          </div>
          <div>
            <h3 className="cw-h3">Ask about a talk</h3>
            <p className="cw-body">Email <a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a> with your
              organisation, the audience and a rough date.</p>
          </div>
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
            <p className="cw-body">Wellbeing in Full is operated by Kris Pierce Consulting.</p>
            <p><a className="cw-tap" href="mailto:info@krispierce.com.au">info@krispierce.com.au</a></p>
            <p className="cw-body">This page provides general wellbeing information, not a diagnosis. If you are
              worried about your health or wellbeing, talk to your GP.</p>
          </section>
        </div>
      </main>
      <CwFooter />
    </div>
  );
}

/* Carers stay with the programme: its pages have no menu and no link to the
   rest of the consulting site (Kris, 2 January 2027). */
function CwFooter() {
  return (
    <footer className="v3-foot">
      <div className="v3-foot__inner">
        <div className="v3-foot__info">Kris Pierce Consulting · Sunshine Coast, Queensland · © {new Date().getFullYear()} · <a href="/wellbeing-privacy">Privacy</a></div>
      </div>
    </footer>
  );
}

Object.assign(window, { WellbeingPage, CwFooter });
