/* Kris Pierce Consulting — Privacy statement page.
   Plain-language privacy statement covering the contact form, newsletter
   signup, resource downloads, and Wellbeing in Full registrations (all
   delivered via Web3Forms).
   Voice: AU/British spelling, first person, no em dashes.
   Reuses the .page-block chrome from the About page; no new visual language. */

/* programme: the copy Wellbeing in Full links to. Same words, but it leads back
   to the programme and nowhere else on the site. */
function PrivacyPage({ programme }) {
  /* The page renders after load, so the browser can't find a linked section
     by itself. Used by the Wellbeing in Full form's privacy link. */
  React.useEffect(() => {
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView();
  }, []);
  return (
    <div className="site">
      <a className="skip-link" href="#main-content">Skip to content</a>
      {programme
        ? <header className="cw-back"><a href="/wellbeing-in-full"><img src="/assets/caregiver/wellbeing-in-full-logo.svg" width="1214" height="238" alt="Wellbeing in Full. On our terms. Back to the programme" /></a></header>
        : <Nav active="privacy" variant="light" />}
      <main id="main-content">
        <section className="v3-page-header">
          <div className="v3-page-header__inner">
            <span className="v3-overline v3-page-header__overline v3-header-reveal">Privacy</span>
            <h1 className="v3-page-header__title v3-header-reveal">Privacy <b>statement</b></h1>
            <p className="v3-page-header__lead v3-header-reveal">The short version: I collect what you type into the
              forms on this site, I use it to respond to you and to send what you asked for, and I never sell it.
              The longer version follows. Last updated: January 2027.</p>
          </div>
        </section>

        <section className="page-block">
          <div className="page-block__label">Who I am</div>
          <div className="page-block__body">
            <p className="page-prose">This site belongs to Kris Pierce Consulting (krispierce.com.au), my consulting
              practice based on the Sunshine Coast, Queensland. I help organisations across health, research, and
              advocacy with consumer and community engagement. When you get in touch through this site, your details
              come to me, and this page explains what happens to them.</p>
            <p className="page-prose">I handle personal information in line with the <strong>Privacy Act 1988
              (Cth)</strong> and the Australian Privacy Principles.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block">
          <div className="page-block__label">What I collect</div>
          <div className="page-block__body">
            <p className="page-prose">The contact form asks for your name, organisation, email, phone number, and a
              message about what you need. The newsletter signup and resource downloads ask for your name and email.
              Registering for Wellbeing in Full asks for your name, email, age group, who you care for (such as a
              child or a parent), country and state. There are no accounts and no profiling. When you send a form, the form service may also record
              technical details, set out below.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block">
          <div className="page-block__label">How submissions are delivered</div>
          <div className="page-block__body">
            <p className="page-prose">Form submissions are processed by <strong>Web3Forms</strong>, a third-party form
              service, which emails them to me and keeps its own copy. Web3Forms is based in India and uses service
              providers that may handle data in several countries, so your details are likely to be stored outside
              Australia. It keeps submissions for up to three years unless they are deleted sooner, and it may record
              your IP address, browser, the time, and the page you came from, to deliver messages and block spam. Its
              handling of your details is covered by
              its <a href="https://web3forms.com/privacy" target="_blank" rel="noopener">privacy policy</a>.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block">
          <div className="page-block__label">Visitor numbers</div>
          <div className="page-block__body">
            <p className="page-prose">I use <strong>Vercel Web Analytics</strong> to see how many people visit each
              page, which website or search engine they came from, their approximate location (such as a city), and the type of device and
              browser. It doesn't use third-party cookies, and it gives me totals, not a record of who you are. It doesn't
              receive anything you type into a form. Vercel explains
              it <a href="https://vercel.com/docs/analytics/privacy-policy" target="_blank" rel="noopener">here</a>.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block">
          <div className="page-block__label">How I use your details</div>
          <div className="page-block__body">
            <p className="page-prose">To respond to your enquiry, and to send the updates or resources you asked for.
              Wellbeing in Full registrations have one more use, set out below. I do not sell your details, and I do not share them with anyone beyond the service
              providers needed to run this site and deliver your message.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block" id="caregiver-wellbeing" style={{ scrollMarginTop: '96px' }}>
          <div className="page-block__label">Wellbeing in Full registrations</div>
          <div className="page-block__body">
            <p className="page-prose">Wellbeing in Full is run by Kris Pierce Consulting. When you register your
              interest, I collect your name, email, age group, who you care for (such as a child or a parent), country,
              state, and your agreement to receive emails. You can choose "Prefer not to say" for your age and for who
              you care for.</p>
            <p className="page-prose">I use your name and email to contact you about Wellbeing in Full. I use the other
              answers to understand who it reaches and to make it more useful. If I report on them, I use totals only,
              never names. Your details are stored in my email and by Web3Forms, as described above.</p>
            <p className="page-prose">Please don't send the name or health details of the person you care for, or health
              details about yourself. The form doesn't ask for them.</p>
            <p className="page-prose">To stop the emails, or to have your registration deleted, email
              <a href="mailto:info@krispierce.com.au"> info@krispierce.com.au</a>. I will remove your details from my
              records and from Web3Forms.</p>
          </div>
        </section>

        <hr className="page-divider" />

        {window.CW_TRIAL_OPEN && <>
          <section className="page-block" id="wheel-survey" style={{ scrollMarginTop: '96px' }}>
            <div className="page-block__label">The free Wheel survey</div>
            <div className="page-block__body">
              <p className="page-prose">Your answers to the free survey (the free trial) are kept in your own browser, so you can pause and
                come back. They are not sent to me or to anyone else, and I can't see them.</p>
              <p className="page-prose">Anyone who uses the same browser could see them. To remove them, choose "Clear my
                answers" in the survey, or clear this site's data in your browser settings.</p>
            </div>
          </section>

          <hr className="page-divider" />
        </>}

        <section className="page-block">
          <div className="page-block__label">Your choices</div>
          <div className="page-block__body">
            <p className="page-prose">You can unsubscribe from any email at any time by replying and saying so. You can
              also ask to see the personal information I hold about you, have it corrected, or have it deleted. Email
              <a href="mailto:info@krispierce.com.au"> info@krispierce.com.au</a> and I will sort it, no forms and no
              fuss.</p>
          </div>
        </section>

        <hr className="page-divider" />

        <section className="page-block">
          <div className="page-block__label">Complaints</div>
          <div className="page-block__body">
            <p className="page-prose">If you think I have mishandled your information, tell me first at
              <a href="mailto:info@krispierce.com.au"> info@krispierce.com.au</a> and I will do my best to put it right.
              If you are not satisfied with my response, you can complain to the Office of the Australian Information
              Commissioner (OAIC) at <a href="https://www.oaic.gov.au" target="_blank" rel="noopener">oaic.gov.au</a>.</p>
          </div>
        </section>
      </main>
      {programme ? <CwFooter /> : <Footer />}
    </div>
  );
}

const ProgrammePrivacyPage = () => <PrivacyPage programme />;

Object.assign(window, { PrivacyPage, ProgrammePrivacyPage });
