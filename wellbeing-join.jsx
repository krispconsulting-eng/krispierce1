/* Wellbeing in Full: the page where someone pays (JoinPage), and the page their
   private link opens (ProgrammePage).

   Neither is linked from anywhere, and both are hidden from search until Kris
   opens them. Until the payment settings exist (server/payments.js) they say
   the programme isn't open. The price and the draft rules come from the server,
   so they are never typed here. Payment happens on Stripe's own page. */

const CW_PRICE = { aud: 'A$', usd: 'US$' };
const cwMoney = (currency, cents) => CW_PRICE[currency] + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100);

async function cwAsk(path, body) {
  const res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(path + ' replied ' + res.status);
  return res.json();
}

const CwContact = () => <p className="cw-body">Questions? Email <a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a>.</p>;

const CwSay = ({ title, children }) => (
  <React.Fragment>
    <h1 className="cw-h2">{title}</h1>
    {children}
    <CwContact />
  </React.Fragment>
);

const CwClosed = () => (
  <CwSay title="The programme isn’t open yet">
    <p className="cw-body"><a className="cw-btn" href="/wellbeing-in-full#register-interest">Register your interest</a></p>
  </CwSay>
);

const CwShell = ({ children }) => (
  <div className="site cw-site">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Nav active="wellbeing" variant="light" quiet />
    <main id="main-content" className="cw">
      <section className="cw-panel cw-panel--white cw-intro">
        <div className="cw-title">
          <a href="/wellbeing-in-full"><img src="/assets/caregiver/wellbeing-in-full-logo.svg" width="1214" height="238" alt="Wellbeing in Full. On our terms." /></a>
        </div>
        {children}
      </section>
    </main>
    <Footer />
  </div>
);

function JoinPage() {
  const [offer, setOffer] = React.useState(null);
  const [currency, setCurrency] = React.useState('');
  const [adult, setAdult] = React.useState(false);
  const [message, setMessage] = React.useState(new URLSearchParams(window.location.search).has('cancelled')
    ? 'You left the payment page, and nothing was charged.' : '');
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    cwAsk('/api/checkout').then(setOffer, () => setOffer({ open: false }));
    /* Coming back with the browser's Back button must not leave the button stuck. */
    const reset = () => setSending(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const pay = async (e) => {
    e.preventDefault();
    if (!currency) { setMessage('Choose where you live to see your price.'); return; }
    if (offer.terms.adultsOnly && !adult) { setMessage('Tick the box to say you’re 18 or over.'); return; }
    setSending(true); setMessage('');
    try {
      const { url } = await cwAsk('/api/checkout', { currency, adult });
      window.location.assign(url);
    } catch (err) {
      setSending(false);
      setMessage('The payment page could not be opened, and nothing was charged. Please try again.');
    }
  };

  return (
    <CwShell>
      <div aria-live="polite">
        {!offer && <p className="cw-body">One moment.</p>}
        {offer && !offer.open && <CwClosed />}
      </div>
      {offer?.open && (
        <form onSubmit={pay} noValidate>
          <h1 className="cw-h2">Join the eight-week programme</h1>
          <p className="cw-body">You start with the full survey and your own Wheel report. Each week has one lesson,
            one activity and one tool to keep. At the end you do the survey again and see what has changed.</p>
          <p className="cw-body">After you pay, you get a private link that works for {offer.terms.accessMonths} months. There’s
            no account or password. Your weekly work stays in your own file.</p>
          <fieldset className="cw-choices">
            <legend>Where do you live?</legend>
            {[['aud', 'Australia'], ['usd', 'Another country']].map(([value, label]) => (
              <label key={value} className="cw-choice">
                <input type="radio" name="currency" value={value} checked={currency === value}
                  onChange={() => { setCurrency(value); setMessage(''); }} />
                {label}: {cwMoney(value, offer.prices[value])}
              </label>
            ))}
          </fieldset>
          {offer.terms.adultsOnly && (
            <div className="cw-consent">
              <input id="cw-adult" type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); setMessage(''); }} />
              <label htmlFor="cw-adult">I’m 18 or over.</label>
            </div>
          )}
          <p className="cw-body">This is one payment, with nothing to cancel later. If you have a code, enter it on the next page.</p>
          <p className="cw-body">If you change your mind within {offer.terms.refundDays} days of paying, email us for a full
            refund. After that, we refund where the law says we must, or if we agree to.</p>
          <button type="submit" className="cw-btn" disabled={sending}>{sending ? 'Opening the payment page' : 'Continue to payment'}</button>
          <p className="cw-meta">You’ll pay on Stripe’s secure page. We never see your card details, and Stripe
            never sees your survey answers.</p>
          <CwContact />
        </form>
      )}
      <div role="status" aria-live="polite">{message && offer?.open && <div className="cw-result"><p>{message}</p></div>}</div>
    </CwShell>
  );
}

/* Stripe sends people back with ?session_id=. It moves behind the # straight
   away, so the address they bookmark is never sent to a server. */
function cwLinkKey() {
  const id = new URLSearchParams(window.location.search).get('session_id');
  if (id) window.history.replaceState(null, '', window.location.pathname + '#' + id);
  const key = id || window.location.hash.slice(1);
  return key.startsWith('cs_') ? key : '';
}

function ProgrammePage() {
  const [link, setLink] = React.useState({ state: 'loading' });
  const [copied, setCopied] = React.useState('');

  React.useEffect(() => {
    let run = 0, timer;
    const start = () => {
      const mine = ++run, key = cwLinkKey();
      clearTimeout(timer);
      const check = async (tries) => {
        let data;
        try { data = await cwAsk('/api/programme-link', { key }); } catch (e) { data = { state: 'unavailable' }; }
        if (mine !== run) return;
        setLink(data.state === 'unknown' && !key ? { state: 'none' } : data);
        if (data.state === 'pending' && tries > 0) timer = setTimeout(() => check(tries - 1), 5000);
      };
      check(12);
    };
    start();
    /* Opening a second link in the same tab only changes the part after the #. */
    window.addEventListener('hashchange', start);
    return () => { run = -1; clearTimeout(timer); window.removeEventListener('hashchange', start); };
  }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied('Link copied.'); }
    catch (e) { setCopied('Your browser didn’t allow that. Copy the address at the top of this page instead.'); }
  };

  const { state } = link;
  return (
    <CwShell>
      <div aria-live="polite">
        {state === 'loading' && <p className="cw-body">One moment.</p>}
        {state === 'closed' && <CwClosed />}
        {state === 'open' && (
          <CwSay title="Your place is confirmed">
            <p className="cw-body">This page is your private link. It works until {new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeZone: 'Australia/Brisbane' }).format(new Date(link.until))}.
              We’ve emailed it to you too.</p>
            <p className="cw-body">Anyone with the link can open your programme, so please don’t share it.
              We’ll email a reminder before it closes.</p>
            <p><a className="cw-btn" href="/wellbeing-programme/eight-weeks">Open my eight weeks</a></p>
            <p><button type="button" className="cw-btn" onClick={copy}>Copy my link</button></p>
            {copied && <div className="cw-result"><p>{copied}</p></div>}
          </CwSay>
        )}
        {state === 'pending' && (
          <CwSay title="Your bank is still confirming">
            <p className="cw-body">You don’t need to pay again. You can close this page. We’ll email your private link once the payment goes through.</p>
          </CwSay>
        )}
        {state === 'refunded' && (
          <CwSay title="This link has closed">
            <p className="cw-body">The payment was refunded in full, so the programme no longer opens here. Anything you saved is still yours.</p>
          </CwSay>
        )}
        {state === 'unavailable' && (
          <CwSay title="We can’t check your link right now">
            <p className="cw-body">Please don’t pay again. Try this page again in a few minutes, or email us and we’ll sort it out.</p>
          </CwSay>
        )}
        {state === 'ended' && (
          <CwSay title="Your time in the programme has ended">
            <p className="cw-body">This link has reached its end date. Anything you saved is still yours.</p>
          </CwSay>
        )}
      </div>
      {(state === 'none' || state === 'unknown') && <CwFindLink wrong={state === 'unknown'} />}
    </CwShell>
  );
}

function CwFindLink({ wrong }) {
  const [email, setEmail] = React.useState('');
  const [view, setView] = React.useState('');
  const ask = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setView('invalid'); return; }
    setView('sending');
    try { await cwAsk('/api/programme-link', { email }); setView('asked'); } catch (err) { setView('failed'); }
  };
  return (
    <form onSubmit={ask} noValidate>
      <h1 className="cw-h2">{wrong ? 'We don’t recognise this link' : 'Find your private link'}</h1>
      <p className="cw-body">{wrong && 'Part of the address may be missing. '}Enter the email you paid with, and we’ll send your link again.</p>
      <div className="cw-field">
        <label htmlFor="cw-find">Email</label>
        <input id="cw-find" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setView(''); }}
          aria-invalid={view === 'invalid' || undefined} aria-describedby={view === 'invalid' ? 'cw-find-error' : undefined} />
        {view === 'invalid' && <p id="cw-find-error" className="cw-error" role="alert">Enter your full email address.</p>}
      </div>
      <p><button type="submit" className="cw-btn" disabled={view === 'sending'}>{view === 'sending' ? 'Sending' : 'Send my link'}</button></p>
      <div role="status" aria-live="polite">
        {view === 'asked' && <div className="cw-result"><p>If that email has a current place, the link is on its way. Check your junk folder too.
          If you asked less than an hour ago, look for the first email.</p></div>}
        {view === 'failed' && <div className="cw-result"><p>We couldn’t send it just now. Please try again in a few minutes.</p></div>}
      </div>
      <CwContact />
    </form>
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <main id="main-content" className="cw">
        <section className="cw-panel cw-panel--white cw-intro">
          <div className="cw-title">
            <a href="/wellbeing"><img src="/assets/caregiver/wellbeing-in-full-logo.svg" width="1214" height="238" alt="Wellbeing in Full. On our terms." /></a>
          </div>
          <div aria-live="polite">
            {view === 'loading' && <p className="cw-body">One moment.</p>}
            {view === 'closed' && say('The programme isn’t open yet',
              <a className="cw-btn" href="/wellbeing#register-interest">Register your interest</a>)}
            {view === 'confirmed' && say('You’re in',
              'Your payment went through and your place in the eight-week programme is confirmed.')}
            {view === 'pending' && say('Your bank is still confirming',
              'This usually takes a minute or two. You don’t need to pay again. You can close this page and your place will still be saved once the payment goes through.')}
            {view === 'unknown' && say('We can’t check your payment right now',
              'Please don’t pay again. If the money has left your account, email us and we’ll sort it out.')}
          </div>
          {view === 'open' && (
            <form onSubmit={pay} noValidate>
              <h1 className="cw-h2">Join the eight-week programme</h1>
              <p className="cw-lead">All eight parts of your life, one small piece at a time.</p>
              <p className="cw-body">You start with the full survey and your own Wheel, then take one short lesson a
                week. At the end you do the survey again and see the two Wheels side by side.</p>
              <fieldset className="cw-choices">
                <legend>Where do you live?</legend>
                {[['aud', 'Australia'], ['usd', 'Another country']].map(([value, label]) => (
                  <label key={value} className="cw-choice">
                    <input type="radio" name="currency" value={value} checked={currency === value}
                      onChange={() => { setCurrency(value); setMessage(''); }} />
                    {label}: {cwMoney(value, prices[value])}
                  </label>
                ))}
              </fieldset>
              <p className="cw-body">One payment, with nothing to cancel later. If you have a code, enter it on the next page.</p>
              <button type="submit" className="cw-btn" disabled={sending}>{sending ? 'Opening the payment page' : 'Continue to payment'}</button>
              <p className="cw-meta">You’ll pay on Stripe’s secure page. We never see your card details, and Stripe
                never sees your survey answers.</p>
              {contact}
            </form>
          )}
          <div role="status" aria-live="polite">{message && view === 'open' && <div className="cw-result"><p>{message}</p></div>}</div>
        </section>
      </main>
      <CwFooter />
    </div>
  );
}

Object.assign(window, { JoinPage, ProgrammePage, CwShell, CwSay, CwContact, cwAsk });
