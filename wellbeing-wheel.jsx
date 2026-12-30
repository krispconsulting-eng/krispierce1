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

/* The Wheel rolls on its own wedges. Long wedges carry it. Where a wedge is
   short there is little underneath, so the Wheel dips and rises again. Level
   wedges roll smoothly. */
const CW_ROLL = { ms: 7600, landed: 0.12, from: 0.16, to: 0.85, turn: 720 };
const CW_HUB = 44, CW_GAP = 3.5;
const cwBetween = (n, low, high) => Math.min(1, Math.max(0, (n - low) / (high - low)));
const cwEase = (n) => n * n * (3 - 2 * n);
const cwPolar = (radius, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [radius * Math.cos(a), radius * Math.sin(a)];
};
const cwXY = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/* One wedge: softly rounded corners, and the same white gap from hub to edge. */
function cwWedge(i, reach) {
  const start = i * 45, end = start + 45, r = CW_HUB;
  const length = Math.max(0.5, reach - r), big = Math.min(11, length * 0.4), small = Math.min(6, length * 0.3);
  const gap = (radius) => (Math.asin(CW_GAP / radius) * 180) / Math.PI;
  const arc = (px, radius) => (px / radius) * (180 / Math.PI);
  const at = (radius, side, along = 0) => cwXY(cwPolar(radius, side ? end - gap(radius) - along : start + gap(radius) + along));
  return `M${at(reach, 0, arc(big, reach))}A${reach} ${reach} 0 0 1 ${at(reach, 1, arc(big, reach))}`
    + `Q${at(reach, 1)} ${at(reach - big, 1)}L${at(r + small, 1)}Q${at(r, 1)} ${at(r, 1, arc(small, r))}`
    + `A${r} ${r} 0 0 0 ${at(r, 0, arc(small, r))}Q${at(r, 0)} ${at(r + small, 0)}L${at(reach - big, 0)}Q${at(reach, 0)} ${at(reach, 0, arc(big, reach))}Z`;
}

function cwRide(values) {
  const reach = values.map(cwReach), far = Math.max(...reach);
  const soften = (list, by) => list.map((_, deg) => {
    let sum = 0;
    for (let n = -by; n <= by; n += 1) sum += list[(deg + n + 360) % 360];
    return sum / (by * 2 + 1);
  });
  /* Height of the centre above the ground at each degree of turn: the wedge
     edges nearest the ground carry the Wheel. */
  const tips = reach.flatMap((len, i) => [5.5, 14, 22.5, 31, 39.5].map((off) => [len, i * 45 + off]));
  const height = soften(Array.from({ length: 360 }, (_, turn) => (
    Math.max(...tips.map(([len, deg]) => -Math.cos(((deg + turn) * Math.PI) / 180) * len)) + 1)), 2);
  /* When each degree is reached: slower over the high points, quicker as it drops. */
  const top = Math.max(...height), time = [0];
  for (let n = 1; n <= CW_ROLL.turn; n += 1) {
    const ends = Math.min(1, 0.12 + Math.min(n, CW_ROLL.turn - n) / 110);
    time.push(time[n - 1] + 1 / (ends * Math.sqrt(1 + (top - height[n % 360]) / 14)));
  }
  return { reach, far, height, time, ground: far + 1 };
}

/* Draws one moment, from 0 to 1, onto the Wheel's own shapes. */
function cwDrawRoll(wheel, { reach, far, height, time, ground }, now) {
  const { landed, from, to, turn } = CW_ROLL;
  const want = cwBetween(now, from, to) * time[turn];
  let n = time.findIndex((t) => t >= want);
  if (n > 0) n -= (time[n] - want) / (time[n] - time[n - 1]);
  const low = Math.floor(n) % 360, h = height[low] + (height[(low + 1) % 360] - height[low]) * (n % 1);
  const down = cwEase(cwBetween(now, landed, from + 0.02)) * (1 - cwEase(cwBetween(now, to, to + 0.07)));
  const y0 = (ground - h) * down;

  /* First the wedges grow out from the hub, one after another. */
  if (now < landed + 0.02) {
    wheel.querySelectorAll('.cw-wedge').forEach((el, i) => {
      const grown = 1 - (1 - cwBetween(now, i * 0.007, 0.062 + i * 0.007)) ** 3;
      el.setAttribute('d', cwWedge(i, CW_HUB + 1 + (reach[i] - CW_HUB - 1) * grown));
    });
  }
  wheel.querySelector('.cw-turning').setAttribute('transform', `translate(0 ${y0.toFixed(2)}) rotate(${(n % 360).toFixed(2)})`);

  const on = cwEase(cwBetween(now, landed - 0.03, landed + 0.02)) * (1 - cwEase(cwBetween(now, to + 0.02, to + 0.08)));
  const line = wheel.querySelector('.cw-ground');
  line.style.opacity = on;
  line.setAttribute('transform', `translate(0 ${ground + 1})`);
  line.style.strokeDashoffset = `${((n * Math.PI) / 180) * far}px`;
  wheel.querySelectorAll('.cw-track').forEach((el) => { el.style.opacity = 1 - on; });
  /* The names arrive one after another, clockwise from the top. */
  wheel.querySelectorAll('.cw-name').forEach((el, i) => {
    el.style.opacity = cwEase(cwBetween(now, to + 0.05 + i * 0.008, to + 0.09 + i * 0.008));
  });
}

/* The Wheel. Without values every wedge is full length; with values (1 to 3
   for each area) the wedges reach out by different amounts. */
function CarerWheel({ values, label, wheelRef }) {
  const R = 150, own = !!wheelRef;
  return (
    <svg className={own ? 'cw-wheel cw-wheel--own' : 'cw-wheel'} viewBox={own ? '-262 -240 524 480' : '-300 -215 600 430'} role="img" aria-label={label} ref={wheelRef}>
      {values && CW_DOMAINS.map(([name], i) => <path className="cw-track" key={name} fill="#F8F7F2" d={cwWedge(i, R)} />)}
      {wheelRef && <path className="cw-ground" d="M-200 0H200" />}
      <g className="cw-turning">
        {CW_DOMAINS.map(([name, , colour], i) => (
          <path className="cw-wedge" key={name} fill={colour} d={cwWedge(i, values ? cwReach(values[i]) : R)} />
        ))}
      </g>
      {CW_DOMAINS.map(([name, icon, , shade], i) => {
        const [x, y] = cwPolar(166, i * 45 + 22.5);
        const split = name.indexOf('&') + 1, end = y < -80 ? -1 : y > 80 ? 1 : 0;
        const firstLine = end < 0 ? y - 26 : end > 0 ? y + 22 : y - 4;
        /* On the person's own Wheel each name has its icon, above or below it. */
        const iconY = end > 0 || (!end && y > 0) ? firstLine + 30 : firstLine - 52;
        return (
          <g className="cw-name" key={name}>
            {own && <image href={`/assets/caregiver/icon-${icon}.svg`} x={x > 0 ? x - 2 : x - 34} y={iconY} width="36" height="36" />}
            <text x={x} y={firstLine} textAnchor={x > 0 ? 'start' : 'end'} fill={shade}>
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

/* The person's own Wheel. It rolls when the result opens, then settles with its
   labels. It can be stopped at any time, and stays still for anyone who has
   asked their device for less motion. */
function TurningWheel({ values, label }) {
  const wheelRef = React.useRef(null);
  const stopRef = React.useRef(() => {});
  const [still] = React.useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [rolling, setRolling] = React.useState(false);
  const roll = React.useCallback(() => {
    const wheel = wheelRef.current;
    if (still || !wheel) return undefined;
    stopRef.current();
    const ride = cwRide(values);
    let frame, began;
    const stop = () => {
      cancelAnimationFrame(frame);
      wheel.querySelectorAll('.cw-wedge').forEach((el, i) => el.setAttribute('d', cwWedge(i, ride.reach[i])));
      wheel.querySelector('.cw-turning').removeAttribute('transform');
      wheel.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'));
      stopRef.current = () => {};
      setRolling(false);
    };
    const step = (time) => {
      began = began || time;
      const now = (time - began) / CW_ROLL.ms;
      if (now >= 1) { stop(); return; }
      cwDrawRoll(wheel, ride, now);
      frame = requestAnimationFrame(step);
    };
    stopRef.current = stop;
    setRolling(true);
    cwDrawRoll(wheel, ride, 0);
    frame = requestAnimationFrame(step);
    return stop;
  }, [still, values.join()]);
  React.useLayoutEffect(() => roll(), [roll]);
  const even = Math.max(...values) - Math.min(...values) < CW_LEVEL_WITHIN;
  return (
    <div>
      <CarerWheel values={values} label={label} wheelRef={wheelRef} />
      {!still && (
        <div className="cw-turn">
          <p>{even
            ? (Math.max(...values) < 1.7
              ? 'Your Wheel is small at the moment, because so much is resting on you. With more support, it can grow.'
              : 'The parts of your life are getting a similar amount of support, so your Wheel turns smoothly.')
            : 'When some parts of life get less support than others, your wellbeing becomes unbalanced and the ride gets bumpy. A little care for the smaller wedges can help it feel steadier.'}</p>
          <button type="button" className="cw-line" onClick={() => (rolling ? stopRef.current() : roll())}>{rolling ? 'Stop' : 'Watch it again'}</button>
        </div>
      )}
    </div>
  );
}

/* What each answer means: not true, partly true, mostly true. Gentle and
   specific, about circumstances and never fault (Kris, 30 December 2026). */
const CW_MEANS = {
  'BODY-01': ["Your days are asking for more energy than you have.", "Some days you have the energy you need. Other days ask for more.", "You have the energy your days ask for."],
  'BODY-02': ["Chances to rest have been hard to find.", "You get some rest, though not always when you need it most.", "You can rest when you need to."],
  'BODY-03': ["Your own health has had to wait.", "Some of your health needs are being looked after, and some are still waiting.", "Your own health is being looked after."],
  'FEEL-01': ["It's hard to put a name to how you're feeling, which is common when there's a lot going on.", "Some of the time you can tell how you're feeling.", "You can tell how you're feeling."],
  'FEEL-02': ["You've been carrying difficult feelings without a safe place to share them.", "You sometimes have a safe place for difficult feelings.", "You have a safe place for difficult feelings."],
  'FEEL-03': ["Being kind to yourself is hard at the moment.", "You're kind to yourself some of the time. You deserve that on the hard days too.", "You're kind to yourself when things are hard."],
  'PEOPLE-01': ["You've been caring without someone who really understands what it involves.", "Someone understands part of what caring involves for you.", "Someone in your life understands what caring involves for you."],
  'PEOPLE-02': ["The people who matter to you feel far away at the moment.", "You feel close to the people who matter to you some of the time.", "You feel connected to the people who matter to you."],
  'PEOPLE-03': ["You've been getting through the hard times without someone to turn to.", "Sometimes there's someone to turn to when things are hard.", "You have someone or somewhere to turn to when things are hard."],
  'PURPOSE-01': ["Your days are mostly being decided by what others need.", "You have a say in some parts of your day.", "You have a say in how your days run."],
  'PURPOSE-02': ["Caring has taken up so much room that it's hard to feel like yourself.", "You feel like yourself some of the time, outside caring.", "You still have a sense of who you are beyond caring."],
  'PURPOSE-03': ["You do a great deal, and it isn't being recognised.", "What you do is recognised some of the time.", "The work you do is recognised."],
  'MONEY-01': ["Meeting everyday costs is hard right now.", "You can meet some everyday costs, and others are a stretch.", "You can meet the practical costs of daily life."],
  'MONEY-02': ["Money decisions that affect you are being made without your say.", "You have a say in some of the money decisions that affect you.", "You have a say in the money decisions that affect you."],
  'MONEY-03': ["It isn't clear where to go for help with money or practical needs. There may be support you haven't been told about.", "You know some places to look for help. There may be more you haven't been told about.", "You know where to look for financial or practical help."],
  'HOME-01': ["Your surroundings are making caring harder than it needs to be.", "Your surroundings help with some of the caring you do.", "Your surroundings support the caring you do."],
  'HOME-02': ["You don't have a place to pause at the moment.", "You sometimes have a place to pause.", "You have a place where you can pause."],
  'HOME-03': ["You don't feel safe where you are right now.", "You don't always feel safe where you are.", "You feel safe where you are."],
  'LEARN-01': ["Your own interests have had to be set aside.", "There's a little room for your own interests.", "You have room for interests of your own."],
  'LEARN-02': ["It's been hard to find a chance to learn or explore something you enjoy.", "Now and then you get to learn or explore something you enjoy.", "You get to learn and explore things that interest you."],
  'LEARN-03': ["Your mind is full, with little space left to be curious.", "Some of the time your mind has space to be curious.", "Your mind has space to be curious."],
  'MEAN-01': ["It's hard to see what matters to you right now, with so much else to think about.", "You have some sense of what matters to you, and it comes and goes.", "You know what matters to you right now."],
  'MEAN-02': ["The things that usually steady you, such as your values, beliefs or practices, aren't bringing much comfort at the moment.", "Your values, beliefs or practices help some of the time.", "Your values, beliefs or practices help you through hard times."],
  'MEAN-03': ["Moments of meaning or connection have been hard to notice lately.", "You notice moments of meaning or connection now and then.", "You notice moments of meaning and connection."],
};
/* Where to start, in the same order as CW_DOMAINS. */
const CW_START = [
  "Next time the kettle boils, take three slow breaths before you pour. If a proper break would help, Carer Gateway can talk with you about respite on 1800 422 737. If the tiredness stays, your GP is a good person to tell.",
  "When a harsh thought about yourself turns up, try adding \"and I'm tired\" or \"and this is hard\". If you'd like someone to talk to, Carer Gateway offers counselling for carers on 1800 422 737.",
  "Next time the kettle boils, send one text to someone you miss. \"Thinking of you\" is enough. Carer Gateway can also introduce you to other carers on 1800 422 737.",
  "Choose one thing that would make your days a little easier, and tell one person about it.",
  "When you have ten minutes, Carer Gateway can talk you through the support you may be able to get, on 1800 422 737. If a bill arrives first, write the next step on it, then put it down.",
  "Choose one small spot, such as a chair or the end of a bench, and let it be yours.",
  "Give ten minutes this week to something you used to love that has nothing to do with caring.",
  "Think of one thing that has steadied you before, such as faith, nature, music or quiet. Go back to it once this week.",
];

/* What the answers show, in words. The page and the report both use it. */
const CW_SAFETY = 'If you\'re in danger, call 000. If someone is hurting, threatening or controlling you, you can call 1800RESPECT on 1800 737 732, any time.';
const CW_SAFE_START = 'Your safety comes first. The people on the numbers above can help.';
function cwReading(answers) {
  const values = CW_DOMAINS.map((_, i) => CW_AREA(i).reduce((sum, [id]) => sum + answers[id], 0) / 3);
  const high = Math.max(...values), low = Math.min(...values), even = high - low < CW_LEVEL_WITHIN;
  const same = (v) => CW_DOMAINS.map((_, i) => i).filter((i) => Math.abs(values[i] - v) < 0.01);
  const names = (list) => cwList(list.map((i) => CW_DOMAINS[i][0]));
  const near = same(low), far = same(high), unsafe = answers['HOME-03'] === 1;
  const gaps = CW_STATEMENTS.filter(([id]) => answers[id] === 1).map(([id]) => id);
  const short = even && high < 1.7;
  const words = [];
  if (short) words.push('All eight parts of your life are low on support at the same time. That says how much is being asked of you, not how well you\'re coping. You don\'t have to sort this out alone. Carer Gateway can talk with you about respite and counselling on 1800 422 737. If you need to talk to someone now, Lifeline is there any time on 13 11 14.');
  else if (even) words.push(`The eight parts of your life are getting a similar amount of support. ${gaps.length
    ? 'A few things are still hard at the moment, and they\'re listed below.'
    : 'Nothing stood out as missing. If some answers were "partly true", those are places you could come back to when you have room.'}`);
  else words.push(
    `${names(near)} ${near.length > 1 ? 'have' : 'has'} had the least support lately. ${far.length > 3 ? 'The other parts of your life are better supported.'
      : `${names(far)} ${far.length > 1 ? 'are' : 'is'} better supported.`} That happens easily when you're looking after someone else.`,
    `You don't need to do more of everything. ${near.length > 1 ? 'Beginning with one of the smaller wedges' : 'Beginning with the smallest wedge'} is enough.`);
  words.push('This reflects your past two weeks, and it can change. It isn\'t a score or a diagnosis. If you\'re worried about how you\'re feeling, your GP can help.');
  return {
    values, even, short, far, unsafe, gaps, words,
    heading: short ? 'You\'re carrying a lot, in every part of life' : even ? 'Your wellbeing is fairly balanced right now' : 'Your wellbeing has become unbalanced',
    explain: !even && near.length < 4 ? near : [],
  };
}
const cwMeans = (answers, id) => CW_MEANS[id][answers[id] - 1];

/* The result on the page. */
function Result({ answers, headingRef, change, clear }) {
  const { values, even, short, far, unsafe, gaps, words, heading, explain } = cwReading(answers);
  const means = (i) => CW_AREA(i).map(([id]) => <li key={id}>{cwMeans(answers, id)}</li>);
  return (
    <div>
      <div className="cw-split">
        <TurningWheel values={values} label={'Your Wheel. ' + cwDescribe(values)} />
        <div>
          <h3 className="cw-h3" tabIndex={-1} ref={headingRef}>{heading}</h3>
          {words.map((line) => <p className="cw-body" key={line}>{line}</p>)}
        </div>
      </div>
      {unsafe && (
        <div className="cw-result cw-safe">
          <p>You told us you don't feel safe where you are, and that matters most. If you're in danger, call <a href="tel:000">000</a>. If someone is hurting,
            threatening or controlling you, you can call 1800RESPECT on <a href="tel:1800737732">1800 737 732</a>, any time.</p>
        </div>
      )}
      {!even && (
        <div className="cw-why">
          {explain.map((i) => (
            <article key={i}>
              <h3 className="cw-h3">{CW_DOMAINS[i][0]}</h3>
              <h4>What you've told us</h4><ul>{means(i)}</ul>
              <h4>One small thing to try</h4><p>{i === 5 && unsafe ? CW_SAFE_START : CW_START[i]}</p>
            </article>
          ))}
          {!explain.length && <article><h3 className="cw-h3">What's hard right now</h3><ul>{gaps.map((id) => <li key={id}>{CW_MEANS[id][0]}</li>)}</ul></article>}
          {far.length < 4 && explain.length > 0 && explain.length < 3 && (
            <article>
              <h3 className="cw-h3">{CW_DOMAINS[far[0]][0]}</h3>
              <h4>What you've told us</h4><ul>{means(far[0])}</ul>
              <h4>Good to know</h4><p>This part of your life is well supported. You can leave it as it is for now.</p>
            </article>
          )}
        </div>
      )}
      {even && !short && gaps.length > 0 && (
        <div className="cw-why"><article><h3 className="cw-h3">What's hard right now</h3><ul>{gaps.map((id) => <li key={id}>{CW_MEANS[id][0]}</li>)}</ul></article></div>
      )}
      <p className="cw-body" style={{ marginTop: 28 }}>The Guided Journey looks at all eight parts, one small thing at a time, and shows your Wheel before and after.</p>
      <div className="cw-actions">
        <a className="cw-btn" href="#register-interest">Hear when the Guided Journey opens</a>
        <button type="button" className="cw-line" onClick={change}>Change my answers</button>
        <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>
      </div>
      <DownloadPart answers={answers} unsafe={unsafe} />
    </div>
  );
}

const cwToday = () => new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
const cwAsset = async (name) => {
  const file = await fetch(`/assets/caregiver/${name}`);
  if (!file.ok) throw new Error(name);
  return new Uint8Array(await file.arrayBuffer());
};
async function cwSaveFile({ url, name }) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}
/* The browsers inside social media apps often block downloads. */
const cwInsideApp = () => /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|BytedanceWebview|musical_ly|TikTok/i.test(navigator.userAgent);

/* The report: why the Wheel looks at eight parts, then the person's own
   results and answers. It is made in this browser and saved to this device. */
function DownloadPart({ answers, unsafe }) {
  const [state, setState] = React.useState('');
  const [file, setFile] = React.useState('');
  React.useEffect(() => () => { if (file) URL.revokeObjectURL(file); }, [file]);
  const download = async () => {
    if (state === 'busy') return;
    setState('busy');
    try {
      const { default: buildReport } = await import('./wellbeing-report.js');
      const bytes = await buildReport({
        asset: cwAsset, today: cwToday(), domains: CW_DOMAINS, statements: CW_STATEMENTS, answerNames: CW_ANSWERS, answers,
        reading: { ...cwReading(answers), safety: CW_SAFETY }, means: (id) => cwMeans(answers, id),
        small: (i) => (i === 5 && unsafe ? 'Your safety comes first. 1800RESPECT can help, any time, on 1800 737 732.' : CW_START[i]), wedge: cwWedge, reach: cwReach,
      });
      const pdf = new Blob([bytes], { type: 'application/pdf' }), url = URL.createObjectURL(pdf);
      setFile(url);
      await cwSaveFile({ pdf, url, name: 'my-wheel-report.pdf' });
      setState('done');
    } catch (e) { setState('failed'); }
  };
  return (
    <div className="cw-toprint">
      <h3 className="cw-h3">Keep your results</h3>
      <p className="cw-body">Your report explains why every part of your life matters when you're caring, then shows your Wheel, what
        you've told us and your answers. {unsafe
        ? 'It includes your answer about feeling safe. Only download it if it\'s safe for you to have it on this device.'
        : 'You can keep it, print it, or take it to your GP or someone you trust. It includes your answers, so keep it somewhere private.'}</p>
      <button type="button" className="cw-line" onClick={download}>Download my Wheel report (PDF)</button>
      <p className="cw-body" role="status" style={{ marginTop: 12 }}>{{ busy: 'Making your report.', done: 'Your report is ready. Look in your downloads.',
        failed: 'The report couldn\'t be made this time. Please try again.' }[state]}</p>
      {state === 'done' && <p className="cw-body">Can't find it? <a href={file} target="_blank" rel="noopener">Open the report</a>, then save it from there.</p>}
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
          <img src="/assets/caregiver/carer-wellbeing-logo.svg" alt="Carer Wellbeing" />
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
          <p>To see your Wheel, answer the same statements at krispierce.com.au/wellbeing. Carer Wellbeing, Kris Pierce Consulting, info@krispierce.com.au</p>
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
      <p className="cw-body">There are 24 statements, three for each part of the Wheel. Your answers stay on this device and are
        not sent to anyone. If you share this device, clear them when you finish. <a href="/privacy#wheel-survey">How
        this works</a>.</p>
      <div className="cw-actions">
        <button type="button" className="cw-btn" onClick={() => (started && !open.length ? go('result') : go('ask', open[0] || 0))}>
          {!started ? 'Start' : open.length ? 'Carry on' : 'See my Wheel'}
        </button>
        {started && <button type="button" className="cw-line" onClick={clear}>Clear my answers</button>}
      </div>
      {cwInsideApp() && <p className="cw-body" style={{ marginTop: 20 }}>If you'd like to keep a copy of your results, open this page in your
        usual browser, such as Safari or Chrome, before you start. Downloads often don't work inside social media apps.</p>}
      <PrintQuestions />
    </div>
  );
}

Object.assign(window, { CW_DOMAINS, CW_EXAMPLE, CarerWheel, FreeSurvey });
