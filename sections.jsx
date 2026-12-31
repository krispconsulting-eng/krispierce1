/* Kris Pierce Consulting — website sections (part 1): Nav, SectionNav */

/* A link is [label, id, href]. A fourth entry makes it a dropdown group: the
   label becomes a heading and the entries are [label, href]; a null href
   shows the program as "Coming soon" and is not clickable. A list of
   [label, href] in place of the href makes the label a category heading. */
const NAV_LINKS = [
  ['Engagement','engagement','/engagement'],
  ['Work with me','work','/work-with-me'],
  ['About','about','/about'],
  ['Resources','resources','/resources'],
  ['Programmes','wellbeing',null,[
    ['Caregiving',[['Wellbeing in Full','/wellbeing-in-full']]],
    ['Wellness',null],
  ]],
];

function NavGroup({ label, id, items, active }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);
  const menuId = 'v3-nav-menu-' + id;
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className={'v3-nav__group' + (open ? ' is-open' : '')}
         onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" className={'v3-nav__trigger' + (active === id ? ' is-active' : '')}
              aria-expanded={open ? 'true' : 'false'} aria-controls={menuId}
              onClick={() => setOpen(o => !o)}>
        {label}
        <Icon name="chevron-down" size={14} />
      </button>
      <div id={menuId} className="v3-nav__menu" hidden={!open}>
        {items.map(([itemLabel, href]) => Array.isArray(href)
          ? <React.Fragment key={itemLabel}>
              <p className="v3-nav__category">{itemLabel}</p>
              {href.map(([subLabel, subHref]) => <a key={subLabel} href={subHref}>{subLabel}</a>)}
            </React.Fragment>
          : href
          ? <a key={itemLabel} href={href}>{itemLabel}</a>
          : <span key={itemLabel} className="v3-nav__soon">{itemLabel}<em>Coming soon</em></span>)}
      </div>
    </div>
  );
}

/* quiet: keeps the light header on scroll and leaves out the contact button,
   for pages with their own main action. */
function Nav({ active, variant, quiet }) {
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const isLight = variant === 'light';
  React.useEffect(() => {
    const onScroll = () => setScrolled(!quiet && window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const logoSrc = (isLight && !scrolled) ? '/assets/logo-wordmark.png' : '/assets/logo-wordmark-cream.png';
  return (
    <header className={'v3-nav' + (isLight ? ' v3-nav--light' : '') + (scrolled ? ' is-scrolled' : '') + (quiet ? ' v3-nav--quiet' : '')}>
      <div className="v3-nav__inner">
        <a href="/" className="v3-nav__mark" aria-label="Kris Pierce Consulting">
          <img src={logoSrc} alt="Kris Pierce Consulting" />
        </a>
        <nav className="v3-nav__links">
          {NAV_LINKS.map(([label, id, href, items]) => items
            ? <NavGroup key={id} label={label} id={id} items={items} active={active} />
            : <a key={id} href={href} className={active === id ? 'is-active' : ''}>{label}</a>)}
        </nav>
        {!quiet && <a href="/contact" className="v3-nav__cta">Start a conversation</a>}
        <button className="v3-nav__burger" aria-label="Menu" onClick={() => setOpen(o => !o)}>
          <Icon name={open ? 'x' : 'menu'} size={22} />
        </button>
        {open && (
          <div className="site-nav__sheet">
            {NAV_LINKS.map(([label, id, href, items]) => items ? (
              <div key={id} className="site-nav__group">
                <p className="site-nav__heading">{label}</p>
                {items.map(([itemLabel, itemHref]) => Array.isArray(itemHref)
                  ? <React.Fragment key={itemLabel}>
                      <p className="site-nav__category">{itemLabel}</p>
                      {itemHref.map(([subLabel, subHref]) => <a key={subLabel} href={subHref} onClick={() => setOpen(false)}>{subLabel}</a>)}
                    </React.Fragment>
                  : itemHref
                  ? <a key={itemLabel} href={itemHref} onClick={() => setOpen(false)}>{itemLabel}</a>
                  : <span key={itemLabel} className="site-nav__soon">{itemLabel}<em>Coming soon</em></span>)}
              </div>
            ) : (
              <a key={id} href={href} className={active === id ? 'is-active' : ''} onClick={() => setOpen(false)}>{label}</a>
            ))}
            <a href="/contact" className="v3-nav__cta" style={{marginTop: '20px'}} onClick={() => setOpen(false)}>Start a conversation</a>
          </div>
        )}
      </div>
    </header>
  );
}

/* Engagement section sub-navigation. The top nav is brand-level, so the
   engagement work area surfaces its own pages here: Overview, Expertise,
   Insights. Rendered on every page within the section so the subpages stay
   reachable. */
const ENGAGEMENT_SUBNAV = [
  ['Engagement', 'engagement', '/engagement'],
  ['Insights', 'insights', '/engagement/insights'],
];

function SectionNav({ active, label = 'Consumer & community engagement' }) {
  return (
    <nav className="subnav" aria-label="Engagement section">
      <div className="subnav__inner">
        <span className="subnav__label">{label}</span>
        <div className="subnav__links">
          {ENGAGEMENT_SUBNAV.map(([text, id, href]) => (
            <a key={id} href={href} aria-current={active === id ? 'page' : undefined}
              className={active === id ? 'is-active' : ''}>{text}</a>
          ))}
        </div>
      </div>
    </nav>
  );
}

Object.assign(window, { Nav, SectionNav });
