/* Wellbeing in Full: where someone deletes the survey answers they sent, using
   the code in their own file. Unlisted, and closed until the survey database
   exists. The code is sent in the request body, never in an address. */
function SurveyRemovalPage() {
  const [open, setOpen] = React.useState(null);
  const [code, setCode] = React.useState('');
  const [view, setView] = React.useState('');

  React.useEffect(() => { cwAsk('/api/survey-removal').then((d) => setOpen(d.open), () => setOpen(false)); }, []);

  const remove = async (e) => {
    e.preventDefault();
    if (!/^[A-Z0-9]{26,40}$/i.test(code.replace(/[\s-]/g, ''))) { setView('invalid'); return; }
    setView('sending');
    try {
      const { removed } = await cwAsk('/api/survey-removal', { code });
      setView(removed ? 'removed' : 'none');
      if (removed) setCode('');
    } catch (err) { setView('failed'); }
  };

  return (
    <CwShell>
      {open === null && <p className="cw-body">One moment.</p>}
      {open === false && (
        <CwSay title="This page isn’t open yet"><p className="cw-body">No survey answers are being collected, so there’s nothing to remove.</p></CwSay>
      )}
      {open && (
        <form onSubmit={remove} noValidate>
          <h1 className="cw-h2">Remove your survey answers</h1>
          <p className="cw-body">Enter the code from your own file. Every survey you sent with that code will be deleted for good.
            Your file and your place in the programme stay as they are.</p>
          <div className="cw-field">
            <label htmlFor="cw-code">Your code</label>
            <input id="cw-code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck="false" value={code}
              onChange={(e) => { setCode(e.target.value); setView(''); }}
              aria-invalid={view === 'invalid' || undefined} aria-describedby={view === 'invalid' ? 'cw-code-error cw-code-help' : 'cw-code-help'} />
            {view === 'invalid' && <p id="cw-code-error" className="cw-error" role="alert">That code isn’t complete. It has 26 letters and numbers.</p>}
            <p id="cw-code-help" className="cw-meta">If your file shows more than one code, enter them one at a time.</p>
          </div>
          <p><button type="submit" className="cw-btn" disabled={view === 'sending'}>{view === 'sending' ? 'Removing' : 'Remove my answers'}</button></p>
          <div role="status" aria-live="polite">
            {view === 'removed' && <div className="cw-result"><p>Your answers have been deleted.</p></div>}
            {view === 'none' && <div className="cw-result"><p>There are no answers under that code. They may already be deleted, or may never have been sent. Check the code and try again.</p></div>}
            {view === 'failed' && <div className="cw-result"><p>We couldn’t remove them just now. Please try again in a few minutes.</p></div>}
          </div>
          <p className="cw-body">Group totals that have already been shared can’t be changed, but they never show one person’s answers.</p>
          <CwContact />
        </form>
      )}
    </CwShell>
  );
}

Object.assign(window, { SurveyRemovalPage });
