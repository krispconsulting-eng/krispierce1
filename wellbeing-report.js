/* The Wheel report: a PDF made in the person's own browser when they choose
   "Download my Wheel report". Nothing is sent. Loaded only when it is needed. */
import { PDFDocument, rgb, pushGraphicsState, popGraphicsState, setLineJoin, LineJoinStyle, LineCapStyle } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

/* Why the Wheel looks at eight parts. Draft for Kris to approve (30 December 2026).
   Everyday language only: no research claims. */
const PURPOSE = [
  ['Why look at eight parts of your life?', [
    'When you\'re caring for someone, most of the attention goes to them. That\'s natural, and it can leave little room to notice how you are.',
    'Caring touches more than your energy. It can reach your feelings, your friendships, your money, your home and the things that make you feel like yourself. The Wheel puts eight parts of your life side by side, so you can see which ones have support and which ones need more.',
  ]],
  ['Why every part matters', [
    'The parts of your life affect each other. A broken night can make a money worry feel heavier. A good talk with a friend can make a hard day easier to get through. When some parts get much less support than others, your wellbeing can become unbalanced.',
    'Paying attention to all eight doesn\'t mean doing more in all eight. It means noticing them, then choosing one small thing. You matter too, not only the person you care for.',
  ]],
];
/* One line for each part, in the same order as the Wheel. */
const PARTS = [
  'Rest, sleep and your own health. Caring draws on these every day.',
  'Room for whatever you\'re feeling, from love to grief, and a safe place to share it.',
  'People who understand, and someone to turn to. Caring can be lonely, even in a full house.',
  'A say in how your days run, and being someone beyond caring.',
  'Everyday costs, money decisions, and knowing what help there is.',
  'Surroundings that make caring easier, feel safe, and give you somewhere to pause.',
  'Curiosity, and interests that belong to you.',
  'What matters to you, and what steadies you when things are hard.',
];

const hex = (code) => rgb(...[1, 3, 5].map((at) => parseInt(code.slice(at, at + 2), 16) / 255));
const OCEAN = hex('#14384A'), ROSE = hex('#A3485F'), BLUSH = hex('#FCEBE8'), SEA = hex('#CFE8E3'), PAPER = hex('#F8F7F2');
const W = 595.28, H = 841.89, M = 48, INNER = W - M * 2, FOOT = H - 56;

export default async function buildReport({ asset, today, domains, statements, answerNames, answers, reading, means, small, wedge, reach }) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle('My Wheel report, Carer Wellbeing', { showInWindowTitleBar: true });
  doc.setAuthor('Carer Wellbeing');
  doc.setLanguage('en-AU');
  const font = async (name) => doc.embedFont(await asset(`fonts/${name}.ttf`), { subset: true });
  const [body, strong, title, card] = await Promise.all(['hanken-grotesk-400', 'hanken-grotesk-600', 'newsreader-400', 'newsreader-500'].map(font));
  const art = async (name) => new DOMParser().parseFromString(new TextDecoder().decode(await asset(name)), 'image/svg+xml').documentElement;
  const logo = await art('carer-wellbeing-logo.svg');
  const icons = await Promise.all(domains.map(([, icon]) => art(`icon-${icon}.svg`)));

  let page, y;
  /* Draws one of the brand SVG files as it is, with its top left at x, top. */
  const drawArt = (svg, x, top, width) => {
    const [vx, vy, vw] = svg.getAttribute('viewBox').split(' ').map(Number);
    const paint = (node, dx, dy, scale) => [...node.children].forEach((el) => {
      if (el.tagName === 'g') {
        let [gx, gy, gs] = [dx, dy, scale];
        for (const [, kind, a, b] of (el.getAttribute('transform') || '').matchAll(/(translate|scale)\(([-\d.]+)(?:[ ,]+([-\d.]+))?\)/g)) {
          if (kind === 'scale') gs *= +a; else { gx += +a * gs; gy += +b * gs; }
        }
        paint(el, gx, gy, gs);
        return;
      }
      const colour = (name) => (/^#/.test(el.getAttribute(name) || '') ? hex(el.getAttribute(name)) : undefined);
      const fill = colour('fill'), stroke = colour('stroke');
      if (el.tagName === 'circle') {
        page.drawCircle({ x: dx + el.getAttribute('cx') * scale, y: H - dy - el.getAttribute('cy') * scale, size: el.getAttribute('r') * scale, color: fill });
      } else if (el.tagName === 'path') {
        page.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
        page.drawSvgPath(el.getAttribute('d'), {
          x: dx, y: H - dy, scale, color: fill, borderColor: stroke,
          borderWidth: stroke ? +el.getAttribute('stroke-width') : undefined, borderLineCap: LineCapStyle.Round,
        });
        page.pushOperators(popGraphicsState());
      }
    });
    const scale = width / vw;
    paint(svg, x - vx * scale, top - vy * scale, scale);
  };
  const box = (x, top, w, h, colour, r = 14) => page.drawSvgPath(
    `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`, { x, y: H - top, color: colour });
  const wrap = (text, face, size, width) => text.split(' ').reduce((lines, word) => {
    const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && face.widthOfTextAtSize(longer.replace(/\u00a0/g, ' '), size) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
    return lines;
  }, []);
  /* Phone numbers stay on one line. */
  const joined = (text) => text.replace(/\b(1800 \d{3} \d{3}|13 11 14)\b/g, (n) => n.replace(/ /g, '\u00a0'));
  /* A stack of text. Each item is [words, style]; the height is known before drawing. */
  const STYLE = {
    title: [title, 27, 32, 0], heading: [title, 19, 24, 10], card: [card, 14, 18, 0], label: [strong, 10.5, 15, 8],
    body: [body, 10.5, 15.5, 5], point: [body, 9.8, 13, 3], meta: [body, 9, 12.5, 2],
  };
  const stack = (items, width) => {
    let height = 0;
    const lines = items.flatMap(([words, style, colour = OCEAN], n) => {
      const [face, size, leading, before] = STYLE[style], inset = style === 'point' ? 11 : 0;
      if (n) height += before;
      return wrap(joined(words), face, size, width - inset).map((line, row) => {
        height += leading;
        return { line: line.replace(/\u00a0/g, ' '), face, size, colour, inset, dot: inset && !row, at: height - leading * 0.28 };
      });
    });
    return { height, draw: (x, top) => lines.forEach(({ line, face, size, colour, inset, dot, at }) => {
      if (dot) page.drawCircle({ x: x + 3, y: H - top - at + size * 0.32, size: 1.5, color: OCEAN });
      page.drawText(line, { x: x + inset, y: H - top - at, size, font: face, color: colour });
    }) };
  };
  const put = (items, gap = 0, x = M, width = INNER) => {
    const s = stack(items, width);
    if (y + s.height > FOOT) newPage();
    s.draw(x, y);
    y += s.height + gap;
  };
  function newPage() {
    page = doc.addPage([W, H]);
    drawArt(logo, M, 34, 112);
    const date = `My Wheel report, ${today}`;
    page.drawText(date, { x: W - M - body.widthOfTextAtSize(date, 9.5), y: H - 60, size: 9.5, font: body, color: OCEAN });
    y = 90;
  }
  /* Two columns of cards. Each row takes the height of its taller card. */
  const cards = (list, colour, pad = 12) => {
    const gap = 12, width = (INNER - gap) / 2;
    for (let n = 0; n < list.length; n += 2) {
      const row = list.slice(n, n + 2).map(({ i, items }) => ({ i, s: stack(items, width - pad * 2 - 36) }));
      const height = Math.max(30, ...row.map(({ s }) => s.height)) + pad * 2;
      if (y + height > FOOT) newPage();
      row.forEach(({ i, s }, col) => {
        const x = M + col * (width + gap);
        if (colour) box(x, y, width, height, colour);
        drawArt(icons[i], x + pad, y + pad - 2, 28);
        s.draw(x + pad + 36, y + pad);
      });
      y += height + (colour ? gap : 0);
    }
  };

  /* 1. The purpose */
  newPage();
  const why = PURPOSE.map(([heading, lines]) => [[heading, 'heading'], ...lines.map((line) => [line, 'body'])]);
  const inner = stack([['Your wellbeing matters too', 'title'], ...why.flat()], INNER - 48);
  box(M, y, INNER, inner.height + 40, BLUSH, 18);
  inner.draw(M + 24, y + 18);
  y += inner.height + 40 + 16;
  put([['The eight parts, and why each one is here', 'heading']], 2);
  cards(domains.map(([name, , , shade], i) => ({ i, items: [[name, 'card', hex(shade)], [PARTS[i], 'body']] })), null, 5);

  /* 2. The Wheel and what it shows */
  newPage();
  const size = 0.76, cx = W / 2, cy = y + 146;
  domains.forEach(([name, , colour, shade], i) => {
    page.drawSvgPath(wedge(i, 150), { x: cx, y: H - cy, scale: size, color: PAPER });
    page.drawSvgPath(wedge(i, reach(reading.values[i])), { x: cx, y: H - cy, scale: size, color: hex(colour) });
    const turn = ((i * 45 + 22.5 - 90) * Math.PI) / 180, x = Math.cos(turn) * 127, dy = Math.sin(turn) * 127;
    const cut = name.indexOf('&') + 1, right = x > 0;
    const top = dy < -80 ? dy - 14 : dy > 80 ? dy + 12 : dy - 3;
    const both = [name.slice(0, cut), name.slice(cut + 1)], wide = Math.max(...both.map((line) => strong.widthOfTextAtSize(line, 11))) + 9;
    both.forEach((line, row) => page.drawText(line, {
      x: cx + x - (right ? 0 : strong.widthOfTextAtSize(line, 11)), y: H - cy - top - row * 13, size: 11, font: strong, color: hex(shade) }));
    drawArt(icons[i], cx + (right ? x + wide : x - wide - 24), cy + top - 11, 24);
  });
  y = cy + 158;
  put([['My results', 'label', ROSE], [reading.heading, 'title'], ...reading.words.map((line) => [line, 'body'])], 16);
  if (reading.unsafe) {
    const s = stack([['Your safety comes first', 'card'], [reading.safety, 'body']], INNER - 36);
    if (y + s.height + 28 > FOOT) newPage();
    box(M, y, INNER, s.height + 28, SEA); s.draw(M + 18, y + 14); y += s.height + 28 + 16;
  }
  if (reading.explain.length) {
    const things = reading.explain.map((i) => ({ i, items: [[domains[i][0], 'card'], [small(i), 'body']] }));
    if (y + 170 > FOOT) newPage();
    put([['One small thing to try', 'heading']], 10);
    cards(things, PAPER);
  } else if (reading.gaps.length && reading.even && !reading.short) put([['What\'s hard right now', 'heading'], ...reading.gaps.map((id) => [means(id), 'point'])], 10);

  /* 3. What each part shows */
  newPage();
  put([['What you\'ve told us about each part', 'title'], ['How things have felt over the past two weeks, in the order of the Wheel.', 'body']], 14);
  cards(domains.map(([name], i) => ({ i, items: [[name, 'card'], ...statements.slice(i * 3, i * 3 + 3).map(([id]) => [means(id), 'point'])] })), PAPER);

  /* 4. The answers */
  newPage();
  put([['My answers', 'title']], 10);
  const COL = 66, first = INNER - COL * 3, mid = (n) => M + first + COL * n + COL / 2;
  answerNames.forEach(([, text], n) => wrap(text, strong, 8.5, COL - 8).forEach((line, row) => page.drawText(line, {
    x: mid(n) - strong.widthOfTextAtSize(line, 8.5) / 2, y: H - y - 8 - row * 11, size: 8.5, font: strong, color: OCEAN })));
  y += 28;
  domains.forEach(([name], i) => {
    put([[name, 'label']], 1);
    statements.slice(i * 3, i * 3 + 3).forEach(([id, text]) => {
      const s = stack([[text, 'meta']], first - 6);
      s.draw(M, y + 2);
      answerNames.forEach(([value], n) => {
        const at = { x: mid(n), y: H - y - 2 - s.height / 2 };
        page.drawCircle({ ...at, size: 4.6, borderColor: OCEAN, borderWidth: 0.9 });
        if (answers[id] === value) page.drawCircle({ ...at, size: 2.9, color: OCEAN });
      });
      y += s.height + 4.5;
      page.drawLine({ start: { x: M, y: H - y }, end: { x: W - M, y: H - y }, thickness: 0.7, color: SEA });
    });
    y += 6;
  });

  /* Support and limits at the foot of every page. */
  const pages = doc.getPages();
  pages.forEach((each, n) => {
    page = each;
    stack([['Carer Gateway 1800 422 737. Lifeline 13 11 14, any time. In an emergency, call 000.', 'meta'],
      ['General wellbeing information, not a score or a diagnosis. Kris Pierce Consulting, info@krispierce.com.au', 'meta']], INNER - 40).draw(M, H - 50);
    const count = `${n + 1} of ${pages.length}`;
    page.drawText(count, { x: W - M - body.widthOfTextAtSize(count, 9), y: H - (H - 50) - 9, size: 9, font: body, color: OCEAN });
  });
  return doc.save();
}
