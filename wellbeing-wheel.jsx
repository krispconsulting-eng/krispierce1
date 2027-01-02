/* The Wheel and the free survey on the Wellbeing in Full page.

   Statements and the three responses are the locked "24-question entry Wheel
   v1.0" (Kris, 25 September 2026): keep them word for word. All 24 are the free
   survey (Kris, 28 December 2026). The 64-question survey belongs to the paid
   programme and must not be added here.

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

/* How far a wedge can reach, the open centre, and half the white space between wedges. */
const CW_FULL = 150, CW_HUB = 34, CW_GAP = 2.6;
const cwBetween = (n, low, high) => Math.min(1, Math.max(0, (n - low) / (high - low)));
const cwEase = (n) => n * n * (3 - 2 * n);
const cwPolar = (radius, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [radius * Math.cos(a), radius * Math.sin(a)];
};
const cwXY = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/* One wedge: one flat colour, softly rounded corners and the same white space from
   hub to edge. The deeper shade is for the names and icons only, so the length of
   a wedge is the only thing to read (Kris, 2 January 2027). */
/* One wedge: one flat colour with no shading (Kris, 2 January 2027), softly
   rounded corners, and the same white space from hub to edge. */
function cwWedge(i, reach) {
  const start = i * 45, end = start + 45, r = CW_HUB;
  const length = Math.max(0.5, reach - r), big = Math.min(16, length * 0.4), small = Math.min(5, length * 0.3);
  const gap = (radius) => (Math.asin(CW_GAP / radius) * 180) / Math.PI;
  const arc = (px, radius) => (px / radius) * (180 / Math.PI);
  const at = (radius, side, along = 0) => cwXY(cwPolar(radius, side ? end - gap(radius) - along : start + gap(radius) + along));
  return `M${at(reach, 0, arc(big, reach))}A${reach} ${reach} 0 0 1 ${at(reach, 1, arc(big, reach))}`
    + `Q${at(reach, 1)} ${at(reach - big, 1)}L${at(r + small, 1)}Q${at(r, 1)} ${at(r, 1, arc(small, r))}`
    + `A${r} ${r} 0 0 0 ${at(r, 0, arc(small, r))}Q${at(r, 0)} ${at(r + small, 0)}L${at(reach - big, 0)}Q${at(reach, 0)} ${at(reach, 0, arc(big, reach))}Z`;
}

/* The Wheel rolls in on its own wedges and comes to rest. Long wedges carry it.
   Where a wedge is short there is little underneath, so the Wheel dips and rises
   again. Level wedges roll smoothly. It never slips: how far it travels at each
   moment is its height above the ground times how far it has turned. */
const CW_ROLL = { pace: 128, edge: 452, rest: 620, names: 380, step: 40 };
function cwRide(values) {
  const reach = values.map(cwReach);
  /* Height of the centre at each degree: the wedge edges nearest the ground carry it. */
  const tips = reach.flatMap((len, i) => [6, 14, 22.5, 31, 39].map((off) => [len, i * 45 + off]));
  const sharp = Array.from({ length: 360 }, (_, turn) => (
    Math.max(...tips.map(([len, deg]) => -Math.cos(((deg + turn) * Math.PI) / 180) * len)) + 1));
  const height = sharp.map((_, deg) => [-3, -2, -1, 0, 1, 2, 3].reduce((sum, n) => sum + sharp[(deg + n + 360) % 360], 0) / 7);
  const at = (turn) => height[((turn % 360) + 360) % 360], top = Math.max(...height);
  /* Worked back from rest: [degrees still to turn, distance still to go, ms still to run]. */
  const path = [[0, 0, 0]];
  for (let left = 1, x = 0, ms = 0; x < CW_ROLL.edge; left += 1) {
    const h = at(-left);
    x += (h * Math.PI) / 180;
    /* Quicker as it drops, slower over the high points, and it runs out of pace at the end. */
    ms += 1000 / (CW_ROLL.pace * Math.sqrt(1 + (top - h) / 26) * Math.sqrt(Math.min(1, left / 110)));
    path.push([left, x, ms]);
  }
  return { at, path, roll: path[path.length - 1][2], ground: CW_FULL + 1 };
}
const cwRideLength = (ride) => ride.roll + CW_ROLL.rest + CW_ROLL.names + CW_ROLL.step * 7;

/* Draws one moment, in ms, onto the Wheel's own shapes. */
function cwDrawRoll(wheel, { at, path, roll, ground }, ms) {
  const left = Math.max(0, roll - ms);
  let n = path.findIndex(([, , t]) => t >= left);
  if (n < 0) n = path.length - 1;
  const [deg, far, t] = path[n], [deg0, far0, t0] = path[Math.max(0, n - 1)];
  const part = t > t0 ? (left - t0) / (t - t0) : 0;
  const turn = -(deg0 + (deg - deg0) * part), x = -(far0 + (far - far0) * part);
  const low = Math.floor(turn), h = at(low) + (at(low + 1) - at(low)) * (turn - low);
  /* At rest it lifts to the middle. */
  const lift = cwEase(cwBetween(ms, roll + 60, roll + CW_ROLL.rest));
  wheel.querySelector('.cw-turning').setAttribute('transform', `translate(${x.toFixed(2)} ${((ground - h) * (1 - lift)).toFixed(2)}) rotate(${turn.toFixed(2)})`);
  wheel.querySelectorAll('.cw-name').forEach((el, i) => {
    const from = roll + CW_ROLL.rest * 0.6 + i * CW_ROLL.step;
    el.style.opacity = cwEase(cwBetween(ms, from, from + CW_ROLL.names));
  });
}

/* The Wheel. Without values every wedge is full length, and it opens once as the
   page loads; with values (1 to 3 for each area) the wedges reach out by
   different amounts. Each name has its icon. Eight flat shapes and nothing else:
   no fold, no ground and no pale shapes behind. The icons keep
   their two tones (Kris, 2 January 2027). */
function CarerWheel({ values, label, wheelRef }) {
  return (
    <svg className={values ? 'cw-wheel' : 'cw-wheel cw-wheel--opens'} viewBox="-300 -262 600 524" role="img" aria-label={label} ref={wheelRef}>
      {wheelRef && <path className="cw-ground" d="M-300 151H300V262H-300Z" />}
      {values && CW_DOMAINS.map(([name], i) => <path className="cw-track" key={name} d={cwWedge(i, CW_FULL)} />)}
      <g className="cw-turning">
        {CW_DOMAINS.map(([name, , colour], i) => (
          <path className="cw-wedge" key={name} style={{ '--i': i }} fill={colour} d={cwWedge(i, values ? cwReach(values[i]) : CW_FULL)} />
        ))}
      <g className="cw-turning">
        {CW_DOMAINS.map(([name, , colour], i) => {
          const shape = cwWedge(i, values ? cwReach(values[i]) : CW_FULL);
          return <path className="cw-wedge" key={name} style={{ '--i': i }} fill={colour} d={shape} />;
        })}
      </g>
      {CW_DOMAINS.map(([name, icon, , shade], i) => {
        const [x, y] = cwPolar(169, i * 45 + 22.5), split = name.indexOf('&') + 1, right = x > 0;
        /* The icon sits on the outer side of the name: above it at the top, below it at the bottom. */
        const first = y < -80 ? y - 22 : y > 80 ? y + 20 : y < 0 ? y + 8 : y + 2;
        return (
          <g className="cw-name" key={name} style={{ '--i': i }}>
            <image href={`/assets/caregiver/icon-${icon}.svg`} x={right ? x - 3 : x - 45} y={y < 0 ? first - 71 : first + 34} width="48" height="48" />
            <text x={x} y={first} textAnchor={right ? 'start' : 'end'} fill={shade}>
              {name.slice(0, split)}<tspan x={x} dy="1.15em">{name.slice(split + 1)}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const cwDescribe = (values) => CW_DOMAINS.map(([name], i) => `${name} ${cwPlace(values[i])}`).join('. ') + '.';
const cwList = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

/* A Wheel that rolls in once it is on the screen, then settles with its names.
   It can be stopped at any time, and stays still for anyone who has asked their
   device for less motion. Without JavaScript it is simply still. */
function useRoll(values) {
  const wheelRef = React.useRef(null);
  const stopRef = React.useRef(() => {});
  const [can, setCan] = React.useState(false);
  const [rolling, setRolling] = React.useState(false);
  const roll = React.useCallback(() => {
    const wheel = wheelRef.current, ride = cwRide(values), length = cwRideLength(ride);
    stopRef.current();
    let frame, began;
    const stop = () => {
      cancelAnimationFrame(frame);
      wheel.classList.remove('is-rolling');
      wheel.querySelector('.cw-turning').removeAttribute('transform');
      wheel.querySelectorAll('.cw-name').forEach((el) => el.style.removeProperty('opacity'));
      stopRef.current = () => {};
      setRolling(false);
    };
    const step = (time) => {
      began = began || time;
      if (time - began >= length) { stop(); return; }
      cwDrawRoll(wheel, ride, time - began);
      frame = requestAnimationFrame(step);
    };
    stopRef.current = stop;
    wheel.classList.add('is-rolling');
    setRolling(true);
    cwDrawRoll(wheel, ride, 0);
    frame = requestAnimationFrame(step);
  }, [values.join()]);
  React.useEffect(() => {
    const wheel = wheelRef.current;
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    setCan(true);
    /* Waits out of sight until most of the Wheel is on the screen. */
    cwDrawRoll(wheel, cwRide(values), 0);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      roll();
    }, { threshold: 0.6 });
    seen.observe(wheel);
    return () => { seen.disconnect(); stopRef.current(); };
  }, [roll]);
  const button = can && <button type="button" className="cw-line" onClick={() => (rolling ? stopRef.current() : roll())}>{rolling ? 'Stop' : 'Watch it again'}</button>;
  return [wheelRef, button];
}

/* The example in "What the Wheel shows you". */
function RollingWheel({ values, label, children }) {
  const [wheelRef, button] = useRoll(values);
  return <>
    <CarerWheel values={values} label={label} wheelRef={wheelRef} />
    {children}
    {button}
  </>;
}

/* The person's own Wheel. */
function TurningWheel({ values, label }) {
  const [wheelRef, button] = useRoll(values);
  const even = Math.max(...values) - Math.min(...values) < CW_LEVEL_WITHIN;
  return (
    <div>
      <CarerWheel values={values} label={label} wheelRef={wheelRef} />
      {button && (
        <div className="cw-turn">
          <p>{even
            ? (Math.max(...values) < 1.7
              ? 'Your Wheel is small at the moment, because so much is resting on you. With more support, it can grow.'
              : 'The parts of your life are getting a similar amount of support, so your Wheel turns smoothly.')
            : 'When some parts of life get less support than others, your wellbeing becomes unbalanced and the ride gets bumpy.'}</p>
          {button}
        </div>
      )}
    </div>
  );
}

/* What a small wedge may suggest, in the same order as CW_DOMAINS. Each line
   follows "Your free Wheel may suggest:" (Kris, 30 December 2026). The free
   survey gives indications only. What each answer means, the suggestions and the
   report belong to the paid programme (Kris, 30 December 2026). */
const CW_SHOWS = [
  'Rest, energy or your own health are getting less attention than you need.',
  'You\'re carrying a lot of feeling without much room for it.',
  'You could do with more people who understand, or someone to turn to.',
  'Caring is taking up much of the room for your own choices and sense of self.',
  'Everyday costs, money decisions or finding practical help are weighing on you.',
  'Your surroundings aren\'t giving you the ease, safety or space to pause that you need.',
  'There\'s little room left for your own interests and curiosity.',
  'It\'s harder than usual to feel what matters to you, or what steadies you.',
];

/* Where the programme picks each part up, in the same order as CW_DOMAINS. Week
   titles are the ones in the lessons (caregiver-wellbeing, content/weeks). */
const CW_WEEKS = [
  [2, 'A body that never clocks off', 'Looking after your body when there\'s no spare time.'],
  [3, 'The feelings that come with caring', 'Putting names to grief, guilt and loneliness, at your own pace.'],
  [5, 'Your people and your mind', 'What caring does to friendships, and ways back to each other.'],
  [4, 'Money, work and the life you had planned', 'What caring does to work, and to who you are outside it.'],
  [4, 'Money, work and the life you had planned', 'What caring really costs, and finding support without drowning in it.'],
  [2, 'A body that never clocks off', 'Making home a place that restores you too.'],
  [5, 'Your people and your mind', 'Keeping a corner of your mind for yourself.'],
  [3, 'The feelings that come with caring', 'Finding anchors of meaning.'],
];

/* What the paid programme adds to the free trial. No urgency, guilt or
   pressure (brand brief). The report pages are a sample with made-up answers. */
function ProgrammeTeaser({ parts }) {
  return (
    <div className="cw-next">
      <h3 className="cw-h2">Find out more, and find ways to feel more balanced</h3>
      <p className="cw-body">That was your free trial. Wellbeing in Full, the eight-week programme, looks more closely at what your Wheel is showing,
        and helps you find ways to feel more balanced and focus on yourself, one thing at a time.</p>
      {parts.length > 0 && (
        <div>
          <h4>Where the programme would take you</h4>
          <ul className="cw-shows">{parts.map((i) => (
            <li key={i}><img src={`/assets/caregiver/icon-${CW_DOMAINS[i][1]}.svg`} width="36" height="36" alt="" />
              <span><strong>Week {CW_WEEKS[i][0]}: {CW_WEEKS[i][1]}</strong><br />{CW_WEEKS[i][2]}</span></li>
          ))}</ul>
        </div>
      )}
      <div className="cw-peek">
        <figure>
          <div>
            <img src="/assets/caregiver/sample-report-2.webp" width="910" height="1287" loading="lazy" alt="A sample report page: a Wheel, what it shows, and one thing that feels possible for two parts of life." />
            <img src="/assets/caregiver/sample-report-3.webp" width="910" height="1287" loading="lazy" alt="A sample report page: what the answers say about each of the eight parts of life." />
          </div>
          <figcaption className="cw-meta">Pages from a sample report, with made-up answers.</figcaption>
        </figure>
        <div>
          <h4>In the full programme you get</h4>
          <ul>
            <li><strong>The full survey.</strong> 64 questions, for a much closer look than the 24 in your trial.</li>
            <li><strong>Your own Wheel report to keep.</strong> What your answers mean, part by part, and one thing that feels possible for you.</li>
            <li><strong>Eight weeks of short lessons.</strong> Each one is made for days that are already full.</li>
            <li><strong>Your Wheel, before and after.</strong> Take the survey again at the end and see what has changed.</li>
          </ul>
          <a className="cw-btn" href="#register-interest">I'd like the full programme</a>
          <p className="cw-meta">The programme is paid and isn't open yet. Leave your details and you'll be the first to hear. There's nothing to pay now.</p>
        </div>
      </div>
    </div>
  );
}

/* The free result: the person's Wheel, a short summary and the way on to the
   programme. Support and safety numbers always stay in the free result. */
function Result({ answers, headingRef, change, clear }) {
  const values = CW_DOMAINS.map((_, i) => CW_AREA(i).reduce((sum, [id]) => sum + answers[id], 0) / 3);
  const high = Math.max(...values), low = Math.min(...values), even = high - low < CW_LEVEL_WITHIN;
  const same = (v) => CW_DOMAINS.map((_, i) => i).filter((i) => Math.abs(values[i] - v) < 0.01);
  const names = (list) => cwList(list.map((i) => CW_DOMAINS[i][0]));
  const near = same(low), far = same(high), stretched = even && high < 1.7;
  return (
    <div>
      <div className="cw-split">
        <TurningWheel values={values} label={'Your Wheel. ' + cwDescribe(values)} />
        <div>
          <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{stretched ? 'You\'re carrying a lot, in every part of life'
            : even ? 'Your wellbeing is fairly balanced right now' : 'Your wellbeing has become unbalanced'}</h3>
          {stretched && <p className="cw-body">Your free Wheel may suggest that all eight parts of your life are low on support at the same time. That says how much is being asked
            of you, not how well you're coping. Carer Gateway can talk with you about respite and counselling on <a href="tel:1800422737">1800 422 737</a>.
            If you need to talk to someone now, Lifeline is there any time on <a href="tel:131114">13 11 14</a>.</p>}
          {even && !stretched && <p className="cw-body">Your free Wheel may suggest that the eight parts of your life are getting a similar amount of support.
            {Object.values(answers).includes(1) && ' Some things are still hard at the moment, even so.'}</p>}
          {!even && <p className="cw-body">{names(near)} {near.length > 1 ? 'have' : 'has'} had the least support lately. {far.length > 3
            ? 'Other parts of your life are better supported.' : `${names(far)} ${far.length > 1 ? 'are' : 'is'} better supported.`} That
            happens easily when you're looking after someone else.</p>}
          {!even && near.length < 4 && (
            <div>
            <p className="cw-body"><strong>Your free Wheel may suggest:</strong></p>
            <ul className="cw-shows">{near.map((i) => (
              <li key={i}><img src={`/assets/caregiver/icon-${CW_DOMAINS[i][1]}.svg`} width="36" height="36" alt="" />
                <span><strong>{CW_DOMAINS[i][0]}</strong><br />{CW_SHOWS[i]}</span></li>
            ))}</ul>
            </div>
          )}
          <p className="cw-body">This is a first look at how your past two weeks have felt, and it can change. It isn't a score or a diagnosis. If you're worried
            about how you're feeling, your GP can help.</p>
        </div>
      </div>
      {answers['HOME-03'] === 1 && (
        <div className="cw-result cw-safe">
          <p>You told us you don't feel safe where you are, and that matters most. If you're in danger, call <a href="tel:000">000</a>. If someone is hurting,
            threatening or controlling you, you can call 1800RESPECT on <a href="tel:1800737732">1800 737 732</a>, any time.</p>
        </div>
      )}
      {answers['HOME-03'] === 1
        ? <p className="cw-body" style={{ marginTop: 28 }}>When you're ready, you can <a href="#register-interest">read about the eight-week programme</a>. There's no rush.</p>
        : <ProgrammeTeaser parts={!even && near.length < 4 ? near : []} />}
      <div className="cw-actions">
        <button type="button" className="cw-line" onClick={change}>Change my answers</button>
        <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>
      </div>
    </div>
  );
}

/* Prints one sheet and nothing else from the page. Nothing is sent. The copy
   stays in place until the next click, as some phones open the print window late. */
async function cwPrint(sheet) {
  document.getElementById('cw-paper')?.remove();
  const paper = sheet.cloneNode(true);
  paper.id = 'cw-paper';
  paper.hidden = false;
  document.body.append(paper);
  await Promise.all([...paper.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
  window.print();
  ['pointerdown', 'keydown'].forEach((type) => addEventListener(type, () => paper.remove(), { once: true }));
}

/* The 24 statements on one page, to fill in by hand. */
function PrintQuestions() {
  const sheetRef = React.useRef(null);
  return (
    <div className="cw-toprint">
      <p className="cw-body">Prefer pen and paper? You can print the 24 statements and fill them in by hand.</p>
      <button type="button" className="cw-line" onClick={() => cwPrint(sheetRef.current)}>Print the questions</button>
      <div className="cw-site cw cw-paper" ref={sheetRef} hidden>
        <header>
          <img src="/assets/caregiver/wellbeing-in-full-logo.svg" alt="Wellbeing in Full. On our terms." />
          <p>The free Wheel survey</p>
        </header>
        <h3 className="cw-h3">A little space to reflect</h3>
        <p>Think about how things have felt over the past two weeks. Tick the response that feels closest for each statement. There are no right answers.</p>
        <table>
          <thead><tr><th scope="col">Statement</th>{CW_ANSWERS.map(([value, text]) => <th scope="col" key={value}>{text}</th>)}</tr></thead>
          {CW_DOMAINS.map(([area], i) => (
            <tbody key={area}>
              <tr><th colSpan="4" scope="rowgroup">{area}</th></tr>
              {CW_AREA(i).map(([id, text]) => (
                <tr key={id}><td>{text}</td>{CW_ANSWERS.map(([value]) => (
                  <td key={value}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                    <circle cx="10" cy="10" r="8" fill="none" stroke="#14384A" strokeWidth="1.5" />
                  </svg></td>
                ))}</tr>
              ))}
            </tbody>
          ))}
        </table>
        <footer>
          <p>Carer Gateway 1800 422 737. Lifeline 13 11 14, any time. In an emergency, call 000.</p>
          <p>To see your Wheel, answer the same statements at krispierce.com.au/wellbeing. Wellbeing in Full, Kris Pierce Consulting, info@krispierce.com.au</p>
        </footer>
      </div>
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

  if (view === 'result') return <Result answers={answers} headingRef={headingRef} change={() => go('ask')} clear={clear} />;

  return (
    <div>
      <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>A little space to reflect</h3>
      <p className="cw-body">Think about how things have felt over the past two weeks. Choose the response that feels
        closest for each statement. There are no right answers. You can pause and come back.</p>
      <p className="cw-body">Your free trial is 24 statements, three for each part of the Wheel. At the end you'll see your own
        Wheel and what it may be telling you. There's no sign-up and nothing to pay. Your answers stay on this device and are
        not sent to anyone. If you share this device, clear them when you finish. <a href="/wellbeing-privacy#wheel-survey">How
        this works</a>.</p>
      <div className="cw-actions">
        <button type="button" className="cw-btn" onClick={() => (started && !open.length ? go('result') : go('ask', open[0] || 0))}>
          {!started ? 'Start my free trial' : open.length ? 'Carry on' : 'See my Wheel'}
        </button>
        {started && <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>}
      </div>
      <PrintQuestions />
    </div>
  );
}

/* The free trial is held back until Kris gives the go-ahead (1 January 2027).
   Change this to true to show its link and section on the programme page, and its
   note on the privacy page, again. */
const CW_TRIAL_OPEN = false;

Object.assign(window, { CW_DOMAINS, CW_EXAMPLE, CW_TRIAL_OPEN, CarerWheel, RollingWheel, FreeSurvey });
