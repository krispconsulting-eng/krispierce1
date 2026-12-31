/* Wellbeing in Full: the page where a carer pays for the programme.

   Not linked from anywhere and hidden from search until Kris opens it. Until
   the payment settings exist (server/payments.js) it says the programme isn't
   open. The price comes from Stripe, so it is never typed here. Payment itself
   happens on Stripe's own page. */

const CW_PRICE = { aud: 'A$', usd: 'US$' };
const cwMoney = (currency, cents) => CW_PRICE[currency] + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100);

async function cwPayments(path = '', options) {
  const res = await fetch('/api/checkout' + path, options);
  if (!res.ok) throw new Error('Payments replied ' + res.status);
  return res.json();
}

function JoinPage() {
  const query = new URLSearchParams(window.location.search);
  const sessionId = query.get('session_id');
  const [view, setView] = React.useState('loading');
  const [prices, setPrices] = React.useState(null);
  const [currency, setCurrency] = React.useState('');
  const [message, setMessage] = React.useState(query.has('cancelled') ? 'You left the payment page, and nothing was charged.' : '');
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    let stop = false, timer;
    const check = async (tries) => {
      try {
        const data = await cwPayments(sessionId ? '?session_id=' + encodeURIComponent(sessionId) : '');
        if (stop) return;
        if (sessionId && data.payment) {
          setView(data.payment === 'confirmed' ? 'confirmed' : 'pending');
          if (data.payment === 'pending' && tries > 0) timer = setTimeout(() => check(tries - 1), 5000);
        } else if (data.open) { setPrices(data.prices); setView('open'); } else setView('closed');
      } catch (e) { if (!stop) setView(sessionId ? 'unknown' : 'closed'); }
    };
    check(12);
    return () => { stop = true; clearTimeout(timer); };
  }, []);

  /* Coming back with the browser's Back button must not leave the button stuck. */
  React.useEffect(() => {
    const reset = () => setSending(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const pay = async (e) => {
    e.preventDefault();
    if (!currency) { setMessage('Choose where you live to see your price.'); return; }
    setSending(true); setMessage('');
    try {
      const { url } = await cwPayments('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currency }) });
      window.location.assign(url);
    } catch (err) {
      setSending(false);
      setMessage('The payment page could not be opened, and nothing was charged. Please try again.');
    }
  };

  const contact = <p className="cw-body">Questions? Email <a href="mailto:info@krispierce.com.au">info@krispierce.com.au</a>.</p>;
  const say = (title, ...lines) => (
    <React.Fragment>
      <h1 className="cw-h2">{title}</h1>
      {lines.map((line, i) => <p key={i} className="cw-body">{line}</p>)}
      {contact}
    </React.Fragment>
  );

  return (
    <div className="site cw-site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Nav active="wellbeing" variant="light" quiet />
      <main id="main-content" className="cw">
        <section className="cw-panel cw-panel--white cw-intro">
          <div className="cw-title">
            <a href="/wellbeing-in-full"><img src="/assets/caregiver/wellbeing-in-full-logo.svg" width="1214" height="238" alt="Wellbeing in Full. On our terms." /></a>
          </div>
          <div aria-live="polite">
            {view === 'loading' && <p className="cw-body">One moment.</p>}
            {view === 'closed' && say('The programme isn’t open yet',
              <a className="cw-btn" href="/wellbeing-in-full#register-interest">Register your interest</a>)}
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
      <Footer />
    </div>
  );
}

Object.assign(window, { JoinPage });
