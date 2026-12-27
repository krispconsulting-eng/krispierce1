/* The Wheel and the free survey on the Carer Wellbeing page.

   Statements and the three responses are the locked "24-question entry Wheel
   v1.0" (Kris, 25 September 2026): keep them word for word. The free survey
   uses eight of the 24, one for each area. The full 24 belong to the paid
   Guided Journey and must not be added here.

   Answers stay in this browser (localStorage) and are never sent. The privacy
   statement (privacy.jsx, "Carer Wellbeing free survey") says so: change both
   together. No scores: the result never shows a number or ranks the areas. */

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

/* Locked wording, in the same order as CW_DOMAINS. */
const CW_STATEMENTS = [
  ['BODY-01', 'I have enough energy for what my days ask of me.'],
  ['FEEL-02', 'I have a safe way to express or process difficult feelings.'],
  ['PEOPLE-01', 'I feel understood by someone in my life about what caregiving involves for me.'],
  ['PURPOSE-02', 'I retain a sense of who I am beyond caregiving.'],
  ['MONEY-01', 'I can meet the practical costs of daily life.'],
  ['HOME-02', 'I have access to a place, however small, where I can pause.'],
  ['LEARN-01', 'I have room for interests that feel like mine.'],
  ['MEAN-01', 'I have a sense of what matters to me right now.'],
];
const CW_ANSWERS = [[1, 'Not true for me right now'], [2, 'Partly true for me right now'], [3, 'Mostly true for me right now']];
const CW_REACH = { 1: 70, 2: 110, 3: 150 };
const CW_PLACE = { 1: 'sits close to the centre', 2: 'reaches part of the way out', 3: 'reaches the edge' };
const CW_EXAMPLE = [3, 1, 2, 2, 1, 3, 2, 3];

/* The Wheel. Without values every wedge is full length; with values (1 to 3
   for each area) the wedges reach out by different amounts. */
function CarerWheel({ values, label }) {
  const R = 150, r = 44;
  const at = (radius, deg) => {
    const a = (deg * Math.PI) / 180;
    return (radius * Math.cos(a)).toFixed(1) + ' ' + (radius * Math.sin(a)).toFixed(1);
  };
  const wedge = (i, reach) => {
    const start = i * 45 - 90, out = 114 / reach, inn = 114 / r;
    return `M${at(reach, start + out)}A${reach} ${reach} 0 0 1 ${at(reach, start + 45 - out)}L${at(r, start + 45 - inn)}A${r} ${r} 0 0 0 ${at(r, start + inn)}Z`;
  };
  return (
    <svg className="cw-wheel" viewBox="-300 -215 600 430" role="img" aria-label={label}>
      {CW_DOMAINS.map(([name, , colour, shade], i) => {
        const mid = ((i * 45 - 67.5) * Math.PI) / 180;
        const x = Math.cos(mid) * 166, y = Math.sin(mid) * 166;
        const split = name.indexOf('&') + 1;
        const firstLine = Math.sin(mid) < -0.5 ? y - 26 : Math.sin(mid) > 0.5 ? y + 22 : y - 4;
        return (
          <g key={name}>
            {values && <path fill="#F8F7F2" d={wedge(i, R)} />}
            <path fill={colour} d={wedge(i, values ? CW_REACH[values[i]] : R)} />
            <text x={x} y={firstLine} textAnchor={x > 0 ? 'start' : 'end'} fill={shade}>
              {name.slice(0, split)}<tspan x={x} dy="1.15em">{name.slice(split + 1)}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const cwDescribe = (values) => CW_DOMAINS.map(([name], i) => `${name} ${CW_PLACE[values[i]]}`).join('. ') + '.';
const cwList = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

/* What the shape is saying. No area is called good, bad or a priority. */
function cwShape(values) {
  const high = Math.max(...values), low = Math.min(...values);
  if (high === low) {
    return low === 1
      ? { title: 'Your wedges are level, and all close to the centre', heavy: true,
        text: 'That can happen when a lot is being asked of you and little is coming back. It says something about the load you carry. If you only do one thing today, it could be telling someone.' }
      : { title: 'Your wedges are at about the same level',
        text: 'Nothing stands well apart from the rest at the moment. You might still see a part you would like to give some attention.' };
  }
  const names = (v) => CW_DOMAINS.filter((_, i) => values[i] === v).map(([name]) => name);
  const far = names(high), near = names(low);
  return { title: 'Your wedges are uneven at the moment',
    text: `${cwList(far)} ${far.length > 1 ? 'reach' : 'reaches'} furthest. ${cwList(near)} ${near.length > 1 ? 'sit' : 'sits'} closest to the centre. Caring can take attention from some parts of life before others.` };
}

const CW_WHEEL_KEY = 'cw-free-survey-1';
function cwReadAnswers() {
  const answers = {};
  try {
    const saved = JSON.parse(localStorage.getItem(CW_WHEEL_KEY)) || {};
    CW_STATEMENTS.forEach(([id]) => { if ([1, 2, 3].includes(saved[id])) answers[id] = saved[id]; });
  } catch (e) { /* Storage is blocked or unreadable: start fresh. */ }
  return answers;
}
function cwSaveAnswers(answers) {
  try {
    if (Object.keys(answers).length) localStorage.setItem(CW_WHEEL_KEY, JSON.stringify(answers));
    else localStorage.removeItem(CW_WHEEL_KEY);
  } catch (e) { /* The survey still works; it just can't be resumed. */ }
}

function FreeSurvey() {
  const [answers, setAnswers] = React.useState(cwReadAnswers);
  const [view, setView] = React.useState('start');
  const [step, setStep] = React.useState(0);
  const [asked, setAsked] = React.useState(false);
  const headingRef = React.useRef(null);
  const movedRef = React.useRef(false);

  const started = Object.keys(answers).length > 0;
  const open = CW_STATEMENTS.map(([id], i) => (answers[id] ? -1 : i)).filter((i) => i >= 0);

  const go = (nextView, nextStep = 0) => { movedRef.current = true; setView(nextView); setStep(nextStep); };
  const answer = (id, value) => {
    const next = { ...answers, [id]: value };
    setAnswers(next);
    cwSaveAnswers(next);
  };
  const clear = () => { setAnswers({}); cwSaveAnswers({}); setAsked(false); go('start'); };

  /* After each move, show the panel from its top, so the Wheel is seen before
     the words on a phone, and read the new heading out. */
  React.useEffect(() => {
    if (!movedRef.current || !headingRef.current) return;
    headingRef.current.focus({ preventScroll: true });
    headingRef.current.closest('.cw-panel').scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [view, step]);

  if (view === 'ask') {
    const [id, text] = CW_STATEMENTS[step];
    const [name, icon] = CW_DOMAINS[step];
    const last = step === CW_STATEMENTS.length - 1;
    return (
      <div>
        <p className="cw-meta">Part {step + 1} of {CW_STATEMENTS.length}</p>
        <div className="cw-area">
          <img src={`/assets/caregiver/icon-${icon}.svg`} width="48" height="48" alt="" />
          <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{name}</h3>
        </div>
        <fieldset className="cw-ask" key={id}>
          <legend>{text}</legend>
          <div className="cw-opts">
            {CW_ANSWERS.map(([value, label]) => (
              <label key={value} className={answers[id] === value ? 'is-on' : undefined}>
                <input type="radio" name={id} value={value} checked={answers[id] === value} onChange={() => answer(id, value)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div role="status">
          {last && asked && open.length > 0 && (
            <div>
              <p className="cw-body">A few statements are still open. Your Wheel appears once they all have an answer.</p>
              <div className="cw-open">
                {open.map((i) => <button type="button" className="cw-line" key={i} onClick={() => go('ask', i)}>{CW_DOMAINS[i][0]}</button>)}
              </div>
            </div>
          )}
        </div>
        <div className="cw-actions">
          {last
            ? <button type="button" className="cw-btn" onClick={() => { setAsked(true); if (!open.length) go('result'); }}>See my Wheel</button>
            : <button type="button" className="cw-btn" onClick={() => go('ask', step + 1)}>Next</button>}
          <button type="button" className="cw-line" onClick={() => (step ? go('ask', step - 1) : go('start'))}>Back</button>
        </div>
      </div>
    );
  }

  if (view === 'result') {
    const values = CW_STATEMENTS.map(([id]) => answers[id]);
    const shape = cwShape(values);
    return (
      <div>
        <div className="cw-split">
          <CarerWheel values={values} label={'Your Wheel. ' + cwDescribe(values)} />
          <div>
            <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{shape.title}</h3>
            <p className="cw-body">{shape.text}</p>
            <p className="cw-body">This is how the past two weeks have felt. It isn't a score, and it can look different
              next month. Some of what holds a wedge back is out of your hands.</p>
            <p><a className="cw-tap" href="#support">{shape.heavy ? 'See who you can call' : 'Support, if any of this feels heavy'}</a></p>
          </div>
        </div>
        <ul className="cw-domains">
          {CW_DOMAINS.map(([name, icon], i) => (
            <li key={name}>
              <img src={`/assets/caregiver/icon-${icon}.svg`} width="48" height="48" alt="" />
              <span>{name}<span className="cw-place">{CW_PLACE[values[i]].replace(/^./, (c) => c.toUpperCase())}.</span></span>
            </li>
          ))}
        </ul>
        <p className="cw-body">Where you look first is your choice. It doesn't have to be the shortest wedge.</p>
        <div className="cw-actions">
          <a className="cw-btn" href="#register-interest">Hear when the Guided Journey opens</a>
          <button type="button" className="cw-line" onClick={() => go('ask')}>Change my answers</button>
          <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>A little space to reflect</h3>
      <p className="cw-body">Think about how things have felt over the past two weeks. Choose the response that feels
        closest for each statement. There are no right answers. You can pause and come back.</p>
      <p className="cw-body">Eight statements, one for each part of the Wheel. Your answers stay on this device and are
        not sent to anyone. If you share this device, clear them when you finish. <a href="/privacy#carer-wellbeing-survey">How
        this works</a>.</p>
      <div className="cw-actions">
        <button type="button" className="cw-btn" onClick={() => (started && !open.length ? go('result') : go('ask', open[0] || 0))}>
          {!started ? 'Start' : open.length ? 'Carry on' : 'See my Wheel'}
        </button>
        {started && <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>}
      </div>
    </div>
  );
}

Object.assign(window, { CW_DOMAINS, CW_EXAMPLE, CarerWheel, FreeSurvey });
