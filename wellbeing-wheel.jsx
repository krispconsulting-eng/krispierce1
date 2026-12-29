/* The Wheel and the free survey on the Carer Wellbeing page.

   Statements and the three responses are the locked "24-question entry Wheel
   v1.0" (Kris, 25 September 2026): keep them word for word. All 24 are the free
   survey (Kris, 28 December 2026). The 64-question survey belongs to the paid
   Guided Journey and must not be added here.

   Answers stay in this browser (localStorage) and are never sent. The privacy
   statement (privacy.jsx, "The free Wheel survey") says so: change both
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

/* Locked wording: three for each area, in the same order as CW_DOMAINS. */
const CW_STATEMENTS = [
  ['BODY-01', 'I have enough energy for what my days ask of me.'],
  ['BODY-02', 'I have opportunities to rest or recover when I need to.'],
  ['BODY-03', 'My own health needs receive attention when I need it.'],
  ['FEEL-01', 'I can recognise how I am feeling.'],
  ['FEEL-02', 'I have a safe way to express or process difficult feelings.'],
  ['FEEL-03', 'I can be kind to myself when things are hard.'],
  ['PEOPLE-01', 'I feel understood by someone in my life about what caregiving involves for me.'],
  ['PEOPLE-02', 'I feel connected to people who matter to me.'],
  ['PEOPLE-03', 'I have someone or somewhere I can turn to when I am struggling.'],
  ['PURPOSE-01', 'I have some say in how my daily responsibilities are managed.'],
  ['PURPOSE-02', 'I retain a sense of who I am beyond caregiving.'],
  ['PURPOSE-03', 'The work I do, including caregiving, feels recognised.'],
  ['MONEY-01', 'I can meet the practical costs of daily life.'],
  ['MONEY-02', 'I have some say in financial decisions that affect me.'],
  ['MONEY-03', 'I know where to look for financial or practical support.'],
  ['HOME-01', 'My surroundings support the practical needs of daily caregiving.'],
  ['HOME-02', 'I have access to a place, however small, where I can pause.'],
  ['HOME-03', 'I feel safe in my physical surroundings.'],
  ['LEARN-01', 'I have room for interests that feel like mine.'],
  ['LEARN-02', 'I have opportunities to learn or explore something that interests me.'],
  ['LEARN-03', 'I have some mental space for curiosity.'],
  ['MEAN-01', 'I have a sense of what matters to me right now.'],
  ['MEAN-02', 'My values, beliefs or practices help me through difficult times.'],
  ['MEAN-03', 'I notice moments of meaning or connection in my life.'],
];
const CW_AREA = (i) => CW_STATEMENTS.slice(i * 3, i * 3 + 3);
const CW_ANSWERS = [[1, 'Not true for me right now'], [2, 'Partly true for me right now'], [3, 'Mostly true for me right now']];
/* Each area's value is the average of its three answers, from 1 to 3. It only
   sets how far the wedge reaches; the number itself is never shown. */
const cwReach = (value) => 70 + (value - 1) * 40;
const cwPlace = (value) => (value < 1.5 ? 'sits close to the centre'
  : value < 2.5 ? 'reaches part of the way out' : 'reaches close to the edge');
const CW_LEVEL_WITHIN = 0.6;
const CW_EXAMPLE = [3, 1, 2, 2, 1, 3, 2, 3];

/* The Wheel as a tyre with a puncture. A rubber tyre is stretched around the
   wedges. Where a wedge is short there is nothing to hold it up, so it sags and
   flops flat on the road. Level wedges give a round tyre that rolls smoothly.
   Kept under five seconds, so it needs no pause button. */
const CW_ROLL = { ms: 4900, from: 0.09, to: 0.85, road: 150, turn: 720 };
const cwBetween = (n, low, high) => Math.min(1, Math.max(0, (n - low) / (high - low)));
const cwEase = (n) => n * n * (3 - 2 * n);

function cwTyre(values) {
  /* How far out the wedges support the tyre at every degree. */
  const tight = Array.from({ length: 360 }, (_, deg) => Math.max(...values.map((value, i) => {
    const off = Math.abs(((deg - (i * 45 + 22.5) + 540) % 360) - 180);
    return cwReach(value) - 0.1 * Math.max(0, off - 21) ** 2;
  })));
  const firm = tight.map((_, deg) => {
    let sum = 0;
    for (let n = -7; n <= 7; n += 1) sum += tight[(deg + n + 360) % 360];
    return sum / 15 + 13;
  });
  /* In the air the rubber keeps most of its round shape and only dents a little.
     On the road the firm parts hold and the unsupported parts collapse. */
  const full = Math.max(...firm);
  const tyre = firm.map((radius) => full - (full - radius) * 0.35);
  /* Height of the centre above the road after each degree of turn. The full
     parts of the tyre hold it up; the flat part lets it sink. */
  const height = firm.map((_, turn) => {
    const under = (180 - turn + 360) % 360;
    let held = 0;
    for (let n = -80; n <= 80; n += 1) held = Math.max(held, firm[(under + n + 360) % 360] * Math.cos((n * Math.PI) / 180));
    return held - (held - firm[under]) * 0.7 - 5;
  });
  /* When each degree is reached: slower on the way up, quicker as it flops. */
  const top = Math.max(...height), time = [0];
  for (let n = 1; n <= CW_ROLL.turn; n += 1) {
    const ends = Math.min(1, 0.2 + Math.min(n, CW_ROLL.turn - n) / 90);
    time.push(time[n - 1] + 1 / (ends * (1 + (top - height[n % 360]) / 30)));
  }
  return { tyre, height, time };
}

/* Draws one moment of the roll, from 0 to 1, onto the Wheel's own shapes. */
function cwDrawRoll(wheel, values, { tyre, height, time }, now) {
  const { from, to, road } = CW_ROLL;
  const want = cwBetween(now, from, to) * time[CW_ROLL.turn];
  let n = time.findIndex((t) => t >= want);
  if (n > 0) n -= (time[n] - want) / (time[n] - time[n - 1]);
  const low = Math.floor(n) % 360, h = height[low] + (height[(low + 1) % 360] - height[low]) * (n % 1);
  const down = cwEase(cwBetween(now, 0, from)) * (1 - cwEase(cwBetween(now, to, 1)));
  const y0 = (road - h) * down;
  /* Rubber that would go through the road spreads along it instead. */
  const point = (radius, deg, floor) => {
    const a = ((deg + n - 90) * Math.PI) / 180;
    const x = Math.cos(a) * radius, y = y0 + Math.sin(a) * radius;
    const push = cwEase(cwBetween(y, floor - 40, floor + 10)) * down * 0.13;
    return `${(x * (1 + push)).toFixed(1)} ${(y + (Math.min(y, floor) - y) * down).toFixed(1)}`;
  };
  wheel.querySelectorAll('.cw-wedge').forEach((el, i) => {
    const reach = cwReach(values[i]), start = i * 45, out = 114 / reach, inn = 114 / 44;
    const edge = Array.from({ length: 13 }, (_, k) => point(reach, start + out + ((45 - 2 * out) * k) / 12, road - 13));
    const hub = Array.from({ length: 7 }, (_, k) => point(44, start + 45 - inn - ((45 - 2 * inn) * k) / 6, road - 13));
    /* Points down each side let a squashed wedge bend. */
    const side = (deg0, deg1, outward) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((step) => step / 10).map((k) => {
      const f = outward ? k : 1 - k;
      return point(44 + (reach - 44) * f, deg0 + (deg1 - deg0) * f, road - 13);
    });
    el.setAttribute('d', `M${[...edge, ...side(start + 45 - inn, start + 45 - out, false), ...hub, ...side(start + inn, start + out, true)].join('L')}Z`);
  });
  const shown = cwBetween(now, 0.02, from) * (1 - cwBetween(now, to, to + 0.07));
  const rubber = wheel.querySelector('.cw-tyre'), line = wheel.querySelector('.cw-road');
  rubber.setAttribute('d', `M${Array.from({ length: 180 }, (_, k) => point(tyre[k * 2], k * 2, road - 5)).join('L')}Z`);
  rubber.style.opacity = shown;
  line.style.opacity = shown;
  line.style.strokeDashoffset = `${n * 2}px`;
  wheel.querySelectorAll('.cw-track').forEach((el) => { el.style.opacity = 1 - shown; });
  /* The names come back one after another, clockwise from the top. */
  wheel.querySelectorAll('text').forEach((el, i) => {
    el.style.opacity = now < 0.5 ? 1 - cwBetween(now, 0, from / 2) : cwBetween(now, to + i * 0.012, to + 0.06 + i * 0.012);
  });
}

/* The Wheel. Without values every wedge is full length; with values (1 to 3
   for each area) the wedges reach out by different amounts. */
function CarerWheel({ values, label, wheelRef }) {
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
    <svg className="cw-wheel" viewBox="-300 -215 600 430" role="img" aria-label={label} ref={wheelRef}>
      {wheelRef && <path className="cw-road" d={`M-190 ${R + 2}H190`} />}
      {wheelRef && <path className="cw-tyre" />}
      {values && CW_DOMAINS.map(([name], i) => <path className="cw-track" key={name} fill="#F8F7F2" d={wedge(i, R)} />)}
      <g>
        {CW_DOMAINS.map(([name, , colour], i) => (
          <path className="cw-wedge" key={name} fill={colour} d={wedge(i, values ? cwReach(values[i]) : R)} />
        ))}
      </g>
      {CW_DOMAINS.map(([name, , , shade], i) => {
        const mid = ((i * 45 - 67.5) * Math.PI) / 180;
        const x = Math.cos(mid) * 166, y = Math.sin(mid) * 166;
        const split = name.indexOf('&') + 1;
        const firstLine = Math.sin(mid) < -0.5 ? y - 26 : Math.sin(mid) > 0.5 ? y + 22 : y - 4;
        return (
          <text key={name} x={x} y={firstLine} textAnchor={x > 0 ? 'start' : 'end'} fill={shade}>
            {name.slice(0, split)}<tspan x={x} dy="1.15em">{name.slice(split + 1)}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

const cwDescribe = (values) => CW_DOMAINS.map(([name], i) => `${name} ${cwPlace(values[i])}`).join('. ') + '.';
const cwList = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

/* What the shape is saying. No area is called good, bad or a priority. */
function cwShape(values) {
  const high = Math.max(...values), low = Math.min(...values);
  if (high - low < CW_LEVEL_WITHIN) {
    return high < 1.7
      ? { title: 'Your wedges are level, and all close to the centre', heavy: true,
        text: 'That can happen when a lot is being asked of you and little is coming back. It says something about the load you carry. If you only do one thing today, it could be telling someone.' }
      : { title: 'Your wedges are at about the same level',
        text: 'Nothing stands well apart from the rest at the moment. You might still see a part you would like to give some attention.' };
  }
  const names = (v) => CW_DOMAINS.filter((_, i) => Math.abs(values[i] - v) < 0.01).map(([name]) => name);
  const far = names(high), near = names(low);
  return { title: 'Your wedges are uneven at the moment',
    text: `${cwList(far)} ${far.length > 1 ? 'reach' : 'reaches'} furthest. ${cwList(near)} ${near.length > 1 ? 'sit' : 'sits'} closest to the centre. Caring can take attention from some parts of life before others.` };
}

/* The person's own Wheel. It rolls when the result opens, then settles with its
   labels. It stays still for anyone who has asked their device for less motion. */
function TurningWheel({ values, label }) {
  const wheelRef = React.useRef(null);
  const stopRef = React.useRef(() => {});
  const [still] = React.useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const roll = React.useCallback(() => {
    const wheel = wheelRef.current;
    if (still || !wheel) return undefined;
    stopRef.current();
    const wedges = [...wheel.querySelectorAll('.cw-wedge')], rest = wedges.map((el) => el.getAttribute('d'));
    const tyre = cwTyre(values);
    let frame, began;
    const stop = () => {
      cancelAnimationFrame(frame);
      wedges.forEach((el, i) => el.setAttribute('d', rest[i]));
      wheel.querySelectorAll('path, text').forEach((el) => el.removeAttribute('style'));
      stopRef.current = () => {};
    };
    const step = (time) => {
      began = began || time;
      const now = (time - began) / CW_ROLL.ms;
      if (now >= 1) { stop(); return; }
      cwDrawRoll(wheel, values, tyre, now);
      frame = requestAnimationFrame(step);
    };
    stopRef.current = stop;
    frame = requestAnimationFrame(step);
    return stop;
  }, [still, values.join()]);
  React.useEffect(() => roll(), [roll]);
  const even = Math.max(...values) - Math.min(...values) < CW_LEVEL_WITHIN;
  return (
    <div>
      <CarerWheel values={values} label={label} wheelRef={wheelRef} />
      {!still && (
        <div className="cw-turn">
          <p>{even
            ? 'Your wedges are close to the same length, so your Wheel rolls smoothly.'
            : 'Your Wheel rolls like a tyre with a puncture. It goes flat wherever a wedge is short. The aim is to bring the short wedges closer to the others, so it rolls smoothly.'}</p>
          <button type="button" className="cw-line" onClick={() => roll()}>Roll it again</button>
        </div>
      )}
    </div>
  );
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
  /* Areas with at least one statement still unanswered. */
  const open = CW_DOMAINS.map((_, i) => i).filter((i) => CW_AREA(i).some(([id]) => !answers[id]));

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
    const [name, icon] = CW_DOMAINS[step];
    const last = step === CW_DOMAINS.length - 1;
    return (
      <div>
        <p className="cw-meta">Part {step + 1} of {CW_DOMAINS.length}</p>
        <div className="cw-area">
          <img src={`/assets/caregiver/icon-${icon}.svg`} width="48" height="48" alt="" />
          <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{name}</h3>
        </div>
        {CW_AREA(step).map(([id, text]) => (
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
        ))}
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
    const values = CW_DOMAINS.map((_, i) => CW_AREA(i).reduce((sum, [id]) => sum + answers[id], 0) / 3);
    const shape = cwShape(values);
    return (
      <div>
        <div className="cw-split">
          <TurningWheel values={values} label={'Your Wheel. ' + cwDescribe(values)} />
          <div>
            <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{shape.title}</h3>
            <p className="cw-body">{shape.text}</p>
            <p className="cw-body">This is how the past two weeks have felt. It isn't a score, and it can look different
              next month. Some of what holds a wedge back is out of your hands.</p>
            <p><a className="cw-tap" href="#support">{shape.heavy ? 'See who you can call' : 'Support, if any of this feels heavy'}</a></p>
          </div>
        </div>
        {answers['HOME-03'] === 1 && (
          <div className="cw-result cw-safe">
            <p>You said you don't feel safe in your surroundings right now. If you're in danger, call{' '}
              <a href="tel:000">000</a>. If someone is hurting, threatening or controlling you, you can call 1800RESPECT
              on <a href="tel:1800737732">1800 737 732</a>, any time.</p>
          </div>
        )}
        <ul className="cw-domains">
          {CW_DOMAINS.map(([name, icon], i) => (
            <li key={name}>
              <img src={`/assets/caregiver/icon-${icon}.svg`} width="48" height="48" alt="" />
              <span>{name}<span className="cw-place">{cwPlace(values[i]).replace(/^./, (c) => c.toUpperCase())}.</span></span>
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
      <p className="cw-body">There are 24 statements, three for each part of the Wheel. Your answers stay on this device and are
        not sent to anyone. If you share this device, clear them when you finish. <a href="/privacy#wheel-survey">How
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
