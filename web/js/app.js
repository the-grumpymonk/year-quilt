import * as Q from './square.js';
import { Sheet, drawSquare, needle, W } from './draw.js';
import { View } from './view.js';
import { sampleYear } from './sample.js';

const $ = id => document.getElementById(id), MONTHS = 'January February March April May June July August September October November December'.split(' '), DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const long = d => { const t = new Date(Q.parse(d)); return `${DAYS[t.getUTCDay()]}, ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`; };
const short = d => { const t = new Date(Q.parse(d)); return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** tiny helper: h('p', {class:'x', onclick}, ...children) */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'value' ? e.value = v : k === 'checked' ? e.checked = v : e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e;
}

// ---------------------------------------------------------------- talking to the little server
async function api(path, body) {
  let r;
  try { r = await fetch('api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Year-Quilt': '1' }, body: JSON.stringify(body) }); }
  catch { throw new Error("The quilt isn't answering, so nothing was saved. Your answers are still here. Open Year Quilt from the launcher again, then come back and press the button."); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(j?.error || 'Something went wrong. Nothing was changed.');
  return j;
}

// ---------------------------------------------------------------- what we know
const S = { real: null, sample: null, mode: 'real', year: 0, hide: 0, sel: 0, wx: null, preview: false };
let view, sheet, places;
const data = () => S.mode === 'sample' ? S.sample : S.real;
const today = () => S.real.today;
const thisYear = () => S.mode === 'real' && S.year === Q.yearOf(today());

function model() {
  const y = S.year, count = Q.daysIn(y), id = S.mode + y;
  if (S.mode === 'sample') { const s = S.sample; return { id, year: y, count, today: 999, began: 1, days: s.days, thread: { from: Q.dayNumber(s.sobriety.start), to: count, starts: true } }; }
  const r = S.real, days = new Map(); for (const [d, e] of Object.entries(r.days)) if (Q.yearOf(d) === y) days.set(Q.dayNumber(d), e);
  const now = Q.yearOf(r.today), b = Q.yearOf(r.began), t = y < now ? 999 : y > now ? 0 : Q.dayNumber(r.today);
  let thread = null; const s = r.sobriety;
  if (s?.show && Q.yearOf(s.start) <= y && y <= now) { const own = Q.yearOf(s.start) === y; thread = { from: own ? Q.dayNumber(s.start) : 1, to: Math.min(t, count), starts: own }; }
  return { id, year: y, count, today: t, began: y < b ? 999 : y > b ? 1 : Q.dayNumber(r.began), days, thread };
}
function repaint() { S.q = model(); view.wear(sheet.paint(S.q, S.hide)); kick(); }

// ---------------------------------------------------------------- frame loop: runs only while something moves
const perf = { frames: 0, work: 0, times: [], running: false };
let raf = 0, last = 0, cam = null, sewing = null, dirty = true;
function kick() { dirty = true; if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
function frame(t) {
  raf = 0; const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; if (last) { perf.times.push(t - last); if (perf.times.length > 600) perf.times.shift(); } last = t;
  const a = performance.now(); let more = view.cloth.advance(dt);
  if (cam) { cam.t = Math.min(1, cam.t + dt / cam.d); const e = cam.t < .5 ? 4 * cam.t ** 3 : 1 - (-2 * cam.t + 2) ** 3 / 2, to = cam.follow ? cam.follow() : cam.to, z = Math.exp(Math.log(cam.from.s) + (Math.log(to.s) - Math.log(cam.from.s)) * e), k = Math.abs(to.s - cam.from.s) < .01 ? e : (1 / cam.from.s - 1 / z) / (1 / cam.from.s - 1 / to.s); view.cam = { s: z, x: cam.from.x + (to.x - cam.from.x) * k, y: cam.from.y + (to.y - cam.from.y) * k }; if (cam.t >= 1) { const done = cam.done; if (!cam.hold) cam = null; else cam.done = null; done?.(); } more = true; }
  if (sewing) { sewing(dt); more = true; }
  dirty = false; view.render(); perf.frames++; perf.work = perf.work * .95 + (performance.now() - a) * .05;
  if ((more || dirty) && !raf) raf = requestAnimationFrame(frame); perf.running = !!raf;
}
const moveCam = (to, d = .7, more = {}) => { if (calm.matches) { view.cam = more.follow ? more.follow() : to; cam = null; kick(); more.done?.(); return; } cam = { from: { ...view.cam }, to, d, t: 0, ...more }; kick(); };
const home = () => { const open = !$('panel').hidden && innerWidth > 900 ? 420 : 0; return view.whole(0, S.mode === 'sample' ? 96 : 50, open, open || S.mode === 'sample' ? 14 : 92); };

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2); view.size(innerWidth, innerHeight, d);
  const s = $('sewing'); s.width = innerWidth * d; s.height = innerHeight * d; view.cam = home(); cam = null; kick();
}

// ---------------------------------------------------------------- the things around the quilt
let toastTimer;
function say(text, ms = 4200) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }

function chrome() {
  const sample = S.mode === 'sample', r = S.real, mine = !sample && thisYear(), has = mine && r.days[r.today];
  $('banner').hidden = !sample; $('leaveSample').hidden = S.preview; $('sampleBtn').hidden = $('settingsBtn').hidden = sample; $('years').hidden = false;
  $('year').textContent = sample ? 'Sample' : S.year;
  const first = Math.min(Q.yearOf(r.began), ...Object.keys(r.days).map(Q.yearOf)), now = Q.yearOf(r.today);
  $('yback').hidden = $('ynext').hidden = sample || first === now; $('yback').disabled = S.year <= first; $('ynext').disabled = S.year >= now;
  $('todayBtn').hidden = !mine; $('todayBtn').textContent = has ? "Change today's square" : "Add today's square"; $('todayBtn').className = has ? 'plain' : 'main';
  const y = Q.addDays(r.today, -1); $('yesterdayBtn').hidden = !(mine && y >= r.began && !r.days[y]);
  const n = Q.dayNumber(r.today), end = n === Q.daysIn(S.year); let hint = '';
  if (sample) hint = ''; else if (!mine) hint = `Your ${S.year} quilt. Click any square to open that day.`;
  else if (n === 1 && !has) hint = `Today is the center knot. The ${S.year} quilt starts here.`;
  else if (end && !has) hint = `Today is the last square of the ${S.year} quilt, down in the corner. Tomorrow a new quilt begins.`;
  else if (end) hint = `The ${S.year} quilt has its last square. Tomorrow a new one begins from the center.`;
  else if (!has && !Object.keys(r.days).some(d => Q.yearOf(d) === S.year)) hint = 'Each day adds one square. The needle marks where today goes.';
  $('hint').textContent = hint; document.title = sample ? 'Year Quilt (sample)' : 'Year Quilt';
  const w = S.wx?.now; $('now').textContent = sample ? '' : `${long(r.today)}${w ? `  ·  ${w.temp}° and ${Q.labelOf(Q.WEATHER, Q.weatherKind(w.code, w.wind)).toLowerCase()} now` : ''}`;
}
async function checkWeather() { if (S.preview) return; try { const w = await api('weather?date=' + today()); S.wx = w.ok ? w : null; } catch { S.wx = null; } chrome(); }

function show(mode, year) {
  const wasCount = view.cloth?.count; S.mode = mode; S.year = year; S.sel = 0; view.glow = [0, 0, 0];
  if (Q.daysIn(year) !== wasCount) view.hang(Q.daysIn(year));
  close(true); repaint(); chrome(); moveCam(home(), .5); if (!calm.matches) view.cloth.gust(5);
}

// ---------------------------------------------------------------- side panel
let back = null;
function open(title, kids, bar = []) {
  const p = $('panel'), was = p.hidden; if (was) back = document.activeElement;
  $('pbody').replaceChildren(h('div', { class: 'bar' }, h('h2', { id: 'ptitle', tabindex: -1 }, title), ...bar, h('button', { onclick: () => close(), 'aria-label': 'Close' }, 'Close')), ...kids.filter(Boolean));
  p.hidden = false; p.scrollTop = 0; document.body.classList.add('open'); $('ptitle').focus({ preventScroll: true }); $('tip').hidden = true; if (was) moveCam(home());
}
function close(quick) { const p = $('panel'); if (p.hidden) return; p.hidden = true; document.body.classList.remove('open'); mark(0); if (!quick) { moveCam(home()); (back?.isConnected && !back.hidden ? back : $('cloth')).focus?.(); } }
function mark(n) { S.sel = n; if (n) { const [x, y] = Q.CELLS[n - 1]; view.glow = [x + .5, y + .5, .5]; } else view.glow = [0, 0, 0]; kick(); }
function square(sq, seed, px, cls) { const k = Math.min(devicePixelRatio || 1, 2), c = h('canvas', { class: cls }); c.width = c.height = px * k; if (sq) drawSquare(c.getContext('2d'), sq, px * k, seed); return c; }
function chip(label, on, act) { return h('button', { type: 'button', 'aria-pressed': String(!!on), onclick: act }, label); }

function openDay(n) {
  if (!n) return; const date = Q.dateOf(S.year, n), e = S.q.days.get(n);
  if (e) return showDay(n, date, e);
  if (S.mode === 'sample') return; mark(n);
  if (date > today()) { say(`${long(date)} hasn't come yet.`); setTimeout(() => S.sel === n && $('panel').hidden && mark(0), 1600); return; }
  askDay(date);
}
function step(n, d) { for (let k = n + d; k >= 1 && k <= S.q.count; k += d) if (S.q.days.has(k)) return k; return 0; }
function weatherWords(w) {
  if (!w) return 'Not noted'; const t = Q.labelOf(Q.TEMPS, w.temp).toLowerCase(), k = Q.labelOf(Q.WEATHER, w.kind);
  return w.high === undefined ? `${k} and ${t}` : `${k}, high of ${w.high}°${w.low === undefined ? '' : `, low of ${w.low}°`}`;
}
function showDay(n, date, e) {
  mark(n); const d = data(), m = e.milestone, loss = m?.kind === 'loss', b = step(n, -1), f = step(n, 1), s = d.sobriety, row = (a, ...v) => [h('dt', {}, a), h('dd', {}, ...v)];
  const on = s && s.show !== false && date >= s.start ? Math.round((Q.parse(date) - Q.parse(s.start)) / 864e5) + 1 : 0;
  open(long(date), [
    S.mode === 'sample' && h('p', { class: 'soft' }, 'A made-up day from the sample year.'),
    square(e.square, e.date, 230, 'big'), e.note && h('blockquote', { class: loss ? 'quiet' : null }, e.note),
    h('dl', {}, m && row(loss ? 'Remembering' : 'Milestone', loss ? m.label || 'A loss in the family' : [Q.labelOf(Q.MILESTONES, m.kind), m.label].filter(Boolean).join(': ')),
      row('Felt', Q.labelOf(Q.FEELINGS, e.feeling)), e.filled.length ? row('Filled with', e.filled.map(x => Q.labelOf(Q.FILLED, x)).join(', ')) : null, row('Weather', weatherWords(e.weather)),
      on > 0 && row('Thread', `Day ${on} on the sobriety thread.${e.mend ? ' Mended here in gold, and it goes on.' : ''}`),
      row('Fabric', [...new Set(e.square.fabrics)].map(x => { const c = h('canvas', { 'aria-hidden': 'true' }); c.width = c.height = 16; const g = c.getContext('2d'); g.fillStyle = Q.FABRICS[x]; g.fillRect(0, 0, 16, 16); return h('span', { class: 'swatch' }, c, x); }))),
    S.mode === 'real' && h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => askDay(date) }, 'Change this square'), h('button', { class: 'link', onclick: ev => unpick(ev.target, date) }, 'Take it out')),
  ], [h('button', { disabled: !b, 'aria-label': 'Square before', onclick: () => openDay(b) }, '‹'), h('button', { disabled: !f, 'aria-label': 'Next square', onclick: () => openDay(f) }, '›')]);
}
async function unpick(btn, date) {
  if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Yes, take this square out'; return; }
  try { await api('unpick/' + date, {}); delete S.real.days[date]; close(); repaint(); chrome(); say('The square is out. Its place is still marked in chalk.'); } catch (e) { say(e.message, 8000); }
}

// ---------------------------------------------------------------- the questions
function askDay(date) {
  const old = S.real.days[date], isToday = date === today(), set = S.real.settings, thread = S.real.sobriety;
  const d = old ? structuredClone(old) : { date, feeling: null, filled: [], note: '', milestone: null, weather: null, mend: false };
  delete d.square; let byHand = false, loading = false, note = '', asked = false; mark(Q.dayNumber(date));
  const pv = h('canvas', { role: 'img', 'aria-label': 'Preview of the square' }), pw = h('p'), wx = h('div'), feel = h('div', { class: 'feel', role: 'group', 'aria-label': 'How did it feel?' }), fill = h('div', { class: 'chips', role: 'group', 'aria-label': 'What filled the day?' }), ms = h('div'), th = h('div'), err = h('p', { class: 'error', role: 'alert' });
  const words = h('textarea', { maxlength: 400, id: 'words', placeholder: isToday ? 'One line about today, if you like' : 'One line about the day, if you like', value: d.note, oninput: e => { d.note = e.target.value; } });
  const go = h('button', { type: 'button', class: 'go', onclick: save }, old ? 'Save and re-sew' : 'Sew it in');
  const refresh = () => {
    const k = Math.min(devicePixelRatio || 1, 2); pv.width = pv.height = 124 * k; const c = pv.getContext('2d');
    if (d.feeling) drawSquare(c, Q.makeSquare(d), 124 * k, date);
    else { c.fillStyle = '#48675a'; c.fillRect(0, 0, 124 * k, 124 * k); c.strokeStyle = 'rgba(243,240,222,.8)'; c.lineWidth = 1.6 * k; c.setLineDash([9 * k, 5 * k]); c.strokeRect(13 * k, 13 * k, 98 * k, 98 * k); }
    pw.textContent = d.milestone && d.feeling ? HELP[d.milestone.kind][1] : d.feeling ? 'The weather picks the fabrics, the feeling picks the pattern, and what filled the day picks the prints.' : 'Pick how it felt and the square appears here.'; go.disabled = !d.feeling;
  };
  const drawFeel = () => {
    const had = feel.contains(document.activeElement) ? [...feel.children].indexOf(document.activeElement) : -1;
    feel.replaceChildren(...Q.FEELINGS.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(d.feeling === id), onclick: () => { d.feeling = id; drawFeel(); refresh(); } }, square(Q.makeSquare({ ...d, feeling: id, milestone: null, mend: false }), date, 46), label))); if (had >= 0) feel.children[had].focus();
  };
  const redo = (box, fn) => { const i = [...box.querySelectorAll('button')].indexOf(document.activeElement); fn(); if (i >= 0) box.querySelectorAll('button')[i]?.focus(); };
  const drawFill = () => fill.replaceChildren(...Q.FILLED.map(([id, label]) => { const on = d.filled.includes(id), b = chip(label, on, () => { d.filled = on ? d.filled.filter(x => x !== id) : [...d.filled, id].sort(); redo(fill, drawFill); drawFeel(); refresh(); }); b.disabled = !on && d.filled.length >= 3; return b; }));
  const drawWx = () => {
    const w = d.weather, hand = (key, v) => () => { byHand = true; d.weather = { kind: w?.kind || 'partly', temp: w?.temp || { winter: 'cold', spring: 'mild', summer: 'warm', fall: 'mild' }[Q.seasonOf(date)], source: 'hand', [key]: v }; redo(wx, drawWx); drawFeel(); refresh(); };
    wx.replaceChildren(...[
      loading ? h('p', { class: 'soft' }, 'Looking up the weather…') : w && !byHand ? h('p', {}, weatherWords(w) + '.  ', h('button', { type: 'button', class: 'link', onclick: () => { byHand = true; drawWx(); } }, 'Change'), isToday && old ? '  ' : null, isToday && old && w.source !== 'hand' ? h('button', { type: 'button', class: 'link', onclick: () => look() }, 'Check again') : null) : null,
      !loading && note ? h('p', { class: 'soft' }, note) : null,
      !loading && (byHand || !w) ? h('div', { class: 'box' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Sky' }, Q.WEATHER.map(([id, l]) => chip(l, w?.kind === id, hand('kind', id)))), h('div', { class: 'chips', role: 'group', 'aria-label': 'How warm' }, Q.TEMPS.map(([id, l]) => chip(l, w?.temp === id, hand('temp', id)))), asked ? null : h('p', {}, h('button', { type: 'button', class: 'link', onclick: () => look() }, 'Look it up for me'))) : null,
    ].filter(Boolean));
  };
  async function look() {
    loading = true; asked = true; note = ''; drawWx(); let w = null; try { w = await api('weather?date=' + date); } catch { /* same as offline */ } loading = false;
    if (w?.ok) { byHand = false; d.weather = { kind: Q.weatherKind(w.code, w.wind), temp: Q.tempBand(w.high), high: w.high, low: w.low, source: w.source }; }
    else { note = w?.noplace ? 'No place is set yet, so pick the weather yourself. You can choose a place in Settings.' : "The weather couldn't be reached. Pick it yourself:"; asked = false; if (!d.weather) byHand = true; }
    if (wx.isConnected) { drawWx(); drawFeel(); refresh(); }
  }
  const HELP = {
    birthday: ['Whose birthday?', 'A square with candles.'], newjob: ['What is the job?', 'A path climbing upward.'], moving: ['Where to?', 'A little house.'],
    loss: ["Who you're remembering, if you'd like to say", 'A dark patch, held together with gold.'], custom: ['What was it?', 'A keepsake square.'],
    sobriety: thread ? ["What are you marking? (optional)", 'A lantern, to mark a day along your thread.'] : ['A few words, if you like', `This starts a blue thread on ${short(date)} that runs through every day after it. It never starts over.`],
  };
  let msOpen = !!d.milestone;
  const drawMs = () => {
    if (!set.milestones && !d.milestone) return ms.replaceChildren();
    if (!msOpen) return ms.replaceChildren(h('button', { type: 'button', class: 'link', onclick: () => { msOpen = true; drawMs(); ms.querySelector('button').focus(); } }, 'Add a milestone (optional)'));
    const m = d.milestone; ms.replaceChildren(h('h3', {}, 'Milestone ', h('small', {}, 'optional')), h('div', { class: 'chips' }, Q.MILESTONES.map(([id, l]) => chip(l, m?.kind === id, () => { d.milestone = m?.kind === id ? null : { kind: id, label: m?.label || '' }; redo(ms, drawMs); refresh(); }))),
      ...(m ? [h('div', { class: 'box' }, h('p', {}, HELP[m.kind][1]), h('input', { type: 'text', maxlength: 80, 'aria-label': HELP[m.kind][0], placeholder: HELP[m.kind][0], value: m.label, oninput: e => { m.label = e.target.value; } }))] : []));
  };
  const drawTh = () => {
    if (!thread?.show || date < thread.start) return th.replaceChildren();
    th.replaceChildren(h('h3', {}, 'Your sobriety thread ', h('small', {}, 'optional')), h('div', { class: 'chips' }, chip('It held', d.held, () => { d.held = !d.held; d.mend = false; redo(th, drawTh); refresh(); }), chip('It needs a mend', d.mend, () => { d.mend = !d.mend; d.held = false; redo(th, drawTh); refresh(); })), ...(d.mend ? [h('div', { class: 'box' }, h('p', {}, 'It will be mended in gold right here, and the thread goes on from this day. Nothing starts over.'))] : []));
  };
  async function save() {
    if (!d.feeling) return; go.disabled = true; err.textContent = ''; d.square = Q.makeSquare(d);
    try {
      const r = await api('day/' + date, d), box = pv.getBoundingClientRect(), n = Q.dayNumber(date), starts = !S.real.sobriety && r.sobriety; S.real.sobriety = r.sobriety; if (Q.yearOf(date) !== S.year) { S.real.days[date] = r.day; show('real', Q.yearOf(date)); } S.real.days[date] = r.day;
      const kind = r.day.milestone?.kind; close(true);
      sew(n, r.day, box, () => { chrome(); say(kind === 'loss' ? 'This day is kept.' : r.day.mend ? 'Mended in gold. The thread goes on.' : starts ? 'Your thread starts here.' : old ? 'Sewn back in.' : `${short(date)} is sewn in.`); });
    } catch (e) { err.textContent = e.message; go.disabled = false; err.scrollIntoView({ block: 'nearest' }); }
  }
  open(old ? `Change ${short(date)}` : isToday ? "Today's square" : `Fill in ${short(date)}`, [
    h('p', { class: 'soft' }, isToday ? long(date) : `${long(date)}, ${date.slice(0, 4)}`), h('div', { class: 'preview' }, pv, pw),
    h('h3', {}, isToday ? 'How did today feel?' : 'How did the day feel?'), feel, h('h3', {}, 'What filled it? ', h('small', {}, 'up to three')), fill,
    h('h3', {}, 'Weather'), wx, h('h3', {}, h('label', { for: 'words' }, 'A line to remember it by '), h('small', {}, 'optional')), words, th, ms, err, h('div', { class: 'foot' }, go)]);
  drawFeel(); drawFill(); drawWx(); drawMs(); drawTh(); refresh(); if (!old) look();
}

// ---------------------------------------------------------------- sewing a square in
function sew(n, e, from, done) {
  const cv = $('sewing'), c = cv.getContext('2d'), k = cv.width / innerWidth;
  const finish = () => { sewing = null; cam = null; S.hide = 0; document.body.classList.remove('busy'); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); repaint(); const [x, y] = view.center(n); if (!calm.matches) view.cloth.push(x, y, 2.6, 0, 0, 4.5); moveCam(home(), 1.1); done(); };
  const skip = ev => { ev.preventDefault(); ev.stopPropagation(); finish(); };
  if (calm.matches) return finish();
  document.body.classList.add('busy'); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
  S.hide = n; repaint(); const big = Math.min(innerWidth, innerHeight) * .3, img = square(e.square, e.date, Math.min(big, 420)), gold = e.milestone?.kind === 'loss' || e.mend, col = gold ? Q.GOLD : '#cc2129';
  const goal = () => { const [x, y] = view.center(n); return { s: big, x, y }; };
  moveCam(null, 1.25, { follow: goal, hold: true }); let t = 0, landed = false; const IN = 1.3, SEW = 2.5, per = 6, total = per * 4;
  sewing = dt => {
    t += dt; const q = view.corners(n), s = Math.min(1, t / IN), ease = 1 - (1 - s) ** 3, A = [[from.left, from.top], [from.right, from.top], [from.right, from.bottom], [from.left, from.bottom]];
    const lift = Math.sin(Math.min(1, t / IN) * Math.PI) * 26, P = A.map(([x, y], i) => [x + (q[i][0] - x) * ease, y + (q[i][1] - y) * ease - lift]);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], vx = P[3][0] - P[0][0], vy = P[3][1] - P[0][1];
    const up = 1 - ease, sh = 3 + up * 26; c.setTransform(k, 0, 0, k, 0, 0); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = (5 + up * 22) * k; c.shadowOffsetX = sh * .5 * k; c.shadowOffsetY = sh * k;
    c.fillStyle = '#333'; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); c.restore();
    c.save(); c.transform(ux / img.width, uy / img.width, vx / img.height, vy / img.height, P[0][0], P[0][1]); c.drawImage(img, 0, 0); c.restore();
    if (t < IN) return; if (!landed) { landed = true; const [x, y] = view.center(n); view.cloth.push(x, y, 1.6, 0, 0, -1.6); }
    // whip stitches around the edge, one after another, needle leading
    const p = Math.min(1, (t - IN) / SEW) * total, at = i => { const a = Math.min(3, Math.floor(i / per)), u = (i - a * per) / per, x = P[a], y = P[(a + 1) % 4]; return [x[0] + (y[0] - x[0]) * u, y[1] * u + x[1] * (1 - u), a]; }, side = Math.hypot(ux, uy), L = side * .045;
    c.lineCap = 'round'; for (let i = 0; i < Math.floor(p); i++) { const [x, y, a] = at(i + .5), dir = [[0, 1], [-1, 0], [0, -1], [1, 0]][a], w = [dir[1] * .55, dir[0] * .55]; for (const [o, s2, lw] of [[side * .008, 'rgba(0,0,0,.4)', .022], [0, col, .018]]) { c.strokeStyle = s2; c.lineWidth = side * lw; c.beginPath(); c.moveTo(x - (dir[0] + w[0]) * L + o, y - (dir[1] + w[1]) * L + o); c.lineTo(x + (dir[0] + w[0]) * L + o, y + (dir[1] + w[1]) * L + o); c.stroke(); } }
    if (p < total) { const [x, y, a] = at(p), dip = Math.abs(Math.sin(p * Math.PI)), dir = [[0, 1], [-1, 0], [0, -1], [1, 0]][a], ex = x - dir[0] * L * 3 * dip, ey = y - dir[1] * L * 3 * dip, ang = Math.atan2(dir[1], dir[0]) - .7; const [lx, ly] = at(Math.max(0, Math.floor(p) - .5)); c.strokeStyle = col; c.lineWidth = side * .013; c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo((lx + ex) / 2, (ly + ey) / 2 + side * .07, ex - Math.cos(ang) * side * .2, ey - Math.sin(ang) * side * .2); c.stroke(); needle(c, ex - Math.cos(ang) * side * .22, ey - Math.sin(ang) * side * .22, ang, side / 210); }
    if (t > IN + SEW + .35) finish();
  };
  kick();
}

// ---------------------------------------------------------------- settings
async function settings() {
  const r = S.real, err = h('p', { class: 'error', role: 'alert' }), placeBox = h('div'), threadBox = h('div');
  places ||= await fetch('places.json').then(x => x.json()).catch(() => ({}));
  const send = async b => { try { const j = await api('settings', b); r.settings = j.settings; r.sobriety = j.sobriety; err.textContent = ''; repaint(); return true; } catch (e) { err.textContent = e.message; return false; } };
  const setPlace = async p => { if (await send({ place: p })) { drawPlace(); checkWeather(); } };
  const drawPlace = (open = false) => {
    const p = r.settings.place; if (p && !open) return placeBox.replaceChildren(h('p', {}, `${p.name}  `, h('button', { class: 'link', onclick: () => drawPlace(true) }, 'Change')));
    const list = h('div', { class: 'places', hidden: true }), lat = h('input', { type: 'number', step: '0.1', min: -90, max: 90, 'aria-label': 'Latitude', placeholder: 'Latitude, like 40.7' }), lon = h('input', { type: 'number', step: '0.1', min: -180, max: 180, 'aria-label': 'Longitude', placeholder: 'Longitude, like -74.0' }), own = h('div', { hidden: true }, h('div', { class: 'two' }, lat, lon), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => lat.value !== '' && lon.value !== '' ? setPlace({ name: 'My place', lat: +lat.value, lon: +lon.value }) : (err.textContent = 'Please fill in both numbers.') }, 'Use these')));
    const find = h('input', { type: 'text', 'aria-label': 'Find a town', placeholder: 'Type the nearest big town', oninput: () => { const q = find.value.trim().toLowerCase(), hit = q.length < 2 ? [] : Object.keys(places).filter(x => x.toLowerCase().includes(q)).sort((a, b) => b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)).slice(0, 8); list.hidden = !hit.length; list.replaceChildren(...hit.map(x => h('button', { onclick: () => setPlace({ name: x, lat: places[x][0], lon: places[x][1] }) }, x))); } });
    placeBox.replaceChildren(find, list, h('button', { class: 'link', onclick: () => { own.hidden = !own.hidden; } }, "My town isn't listed"), own); if (open) find.focus();
  };
  const drawThread = () => {
    const s = r.sobriety, when = h('input', { type: 'date', max: today(), value: s?.start || today(), 'aria-label': 'Start date' });
    threadBox.replaceChildren(h('p', { class: 'soft' }, 'A blue thread that runs through your days from a date you choose. If there is a slip, it gets a mend in gold and goes on. It never starts over.'), h('div', { class: 'two' }, when, h('button', { class: 'btn', onclick: async () => { if (!when.value) return; if (await send({ sobriety: { start: when.value, show: true } })) { drawThread(); say(s ? 'The thread was moved.' : 'Your thread is on the quilt.'); } } }, s ? 'Change the date' : 'Start the thread')), ...(s ? [h('p', {}, h('button', { class: 'link', onclick: async () => { if (await send({ sobriety: { ...s, show: !s.show } })) drawThread(); } }, s.show ? 'Hide the thread for now' : 'Show the thread again'))] : []));
  };
  open('Settings', [
    h('h3', {}, 'Your place, for the weather'), placeBox, h('p', { class: 'soft' }, 'Only a rough map position and the date are sent to the weather service (open-meteo.com). Never your name or anything you write.'),
    h('h3', {}, 'Milestones'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: r.settings.milestones, onchange: e => send({ milestones: e.target.checked }) }), h('span', {}, 'Let me add milestones, like a birthday, a new job, a move or a loss')),
    h('h3', {}, 'Sobriety thread'), threadBox, h('h3', {}, 'Your words and squares'), h('p', { class: 'soft' }, 'Everything stays on this computer. A backup is kept for each day you make a change.'),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: 'api/export', download: '' }, 'Save a copy'), h('button', { class: 'btn', onclick: picture }, 'Save a picture')), h('p', { class: 'soft' }, h('br'), 'Copies go to your Downloads folder. The quilt itself is kept in ', r.file.replace(/\/year-quilt\.json$/, ''), '.'), err]);
  drawPlace(); drawThread();
}
function picture() {
  const f = document.createElement('canvas'), c = f.getContext('2d'); f.width = sheet.top.width; f.height = sheet.top.height; sheet.outline(c, S.q.count, 0); c.clip(); c.drawImage(sheet.top, 0, 0);
  f.toBlob(b => { const a = h('a', { href: URL.createObjectURL(b), download: `year-quilt-${S.year}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('The picture is in your Downloads folder.'); });
}

// ---------------------------------------------------------------- mouse and keys on the cloth
function hands() {
  const cv = $('cloth'), tip = $('tip'); let down = null, px = 0, py = 0, pt = 0;
  cv.addEventListener('pointerdown', e => { if (e.button || sewing) return; down = { x: e.clientX, y: e.clientY, moved: false, i: view.pointAt(e.clientX, e.clientY), day: view.dayAt(e.clientX, e.clientY, S.q.count) }; cv.setPointerCapture(e.pointerId); tip.hidden = true; });
  cv.addEventListener('pointermove', e => {
    const x = e.clientX, y = e.clientY, now = performance.now();
    if (down) {
      if (!down.moved && Math.hypot(x - down.x, y - down.y) > 6) { down.moved = true; if (down.i >= 0) { view.cloth.take(down.i); cv.classList.add('holding'); const g = view.cloth.grab, [wx, wy] = view.toWorld(down.x, down.y, g.z); down.ox = g.sx - wx; down.oy = g.sy - wy; } }
      if (down.moved && view.cloth.grab) { const [wx, wy] = view.toWorld(x, y, view.cloth.grab.sz); view.cloth.pull(wx + down.ox, wy + down.oy); kick(); }
    } else if (!sewing) {
      const n = view.dayAt(x, y, S.q.count), dt = (now - pt) / 1000; cv.classList.toggle('over', !!n); tip.hidden = !n;
      if (n) { tip.textContent = short(Q.dateOf(S.year, n)); tip.style.left = Math.min(innerWidth - 120, x + 14) + 'px'; tip.style.top = y + 18 + 'px'; }
      const v = Math.hypot(x - px, y - py) / Math.max(dt, .008); if (n && v > 900 && dt < .1 && !calm.matches) { const [wx, wy] = view.toWorld(x, y); view.cloth.push(wx, wy, 1.8, (x - px) * .02, (py - y) * .02, .7); kick(); }
    }
    px = x; py = y; pt = now;
  });
  const up = e => { if (!down) return; const d = down; down = null; cv.classList.remove('holding'); if (view.cloth.grab) { view.cloth.drop(); if (calm.matches) view.cloth.quiet = 6; kick(); } else if (!d.moved && e.type === 'pointerup') d.day ? openDay(d.day) : close(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  cv.addEventListener('keydown', e => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Enter' && S.sel) { e.preventDefault(); return openDay(S.sel); } if (!dir) return; e.preventDefault();
    const at = S.sel || (S.q.today >= 1 && S.q.today <= S.q.count ? S.q.today : 1), [x, y] = Q.CELLS[at - 1], n = S.sel ? Q.CELLS.findIndex(([a, b]) => a === x + dir[0] && b === y + dir[1]) + 1 : at;
    if (n >= 1 && n <= S.q.count) { mark(n); const [sx, sy] = view.toScreen(view.center(n)); tip.hidden = false; tip.textContent = short(Q.dateOf(S.year, n)); tip.style.left = sx + 20 + 'px'; tip.style.top = sy + 20 + 'px'; const t = $('toast'); t.textContent = `${long(Q.dateOf(S.year, n))}, ${S.q.days.has(n) ? 'sewn' : 'open'}`; }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('panel').hidden) close(); });
}

// ---------------------------------------------------------------- midnight, and the turn of the year
async function clock() {
  if (S.preview || document.hidden || sewing) return; let t; try { t = (await api('today')).today; } catch { return; }
  if (t === S.real.today) return; const was = S.real.today, watching = S.mode === 'real' && S.year === Q.yearOf(was); S.real.today = t; S.wx = null;
  if (watching && Q.yearOf(t) !== S.year && $('panel').hidden) { show('real', Q.yearOf(t)); say(`A new quilt begins. ${S.year - 1} is finished and kept; use the arrows by the year to look back.`, 9000); }
  else { repaint(); chrome(); } checkWeather();
}

async function start() {
  try { S.real = await api('state'); } catch { S.preview = true; S.real = { today: Q.iso(Date.now()), began: Q.iso(Date.now()), days: {}, settings: { milestones: true }, sobriety: null, file: '' }; }
  try { sheet = new Sheet(Math.min(devicePixelRatio || 1, 2) > 1.4 ? 128 : 104); view = new View($('cloth'), sheet); }
  catch (e) { console.error(e); $('hint').textContent = "This computer couldn't draw the moving quilt. Nothing is lost. Try closing other heavy programs and opening Year Quilt again."; $('todayBtn').hidden = $('yesterdayBtn').hidden = true; return; }
  view.onrestore = kick; const ask = new URLSearchParams(location.search).get('sample'), sy = /^\d{4}$/.test(ask) ? +ask : Q.yearOf(S.real.today) + (S.real.today.endsWith('12-31') ? 1 : 0);
  view.size(innerWidth, innerHeight, 1); S.year = Q.yearOf(S.real.today);
  const sample = () => { S.sample ||= sampleYear(sy); show('sample', sy); };
  S.preview || ask ? sample() : show('real', S.year);
  resize(); hands(); addEventListener('resize', resize);
  $('todayBtn').onclick = () => askDay(today()); $('yesterdayBtn').onclick = () => askDay(Q.addDays(today(), -1)); $('settingsBtn').onclick = settings;
  $('sampleBtn').onclick = sample; $('leaveSample').onclick = () => show('real', Q.yearOf(today())); $('yback').onclick = () => show('real', S.year - 1); $('ynext').onclick = () => show('real', S.year + 1);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; clock(); kick(); } });
  setInterval(clock, 60e3); setInterval(() => document.hidden || checkWeather(), 9e5); checkWeather();
  if (S.preview) $('banner').querySelector('span').textContent = 'This is only a preview. Open Year Quilt from the launcher for your own quilt.';
  if (S.real.notice) say(S.real.notice, 15000);
  window.yearQuilt = { S, view, perf, clock, get idle() { return !raf; } };
}
start();
