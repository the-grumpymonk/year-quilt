// One day: why its square looks the way it does, the questions, and sewing it in.
import * as Q from './square.js';
import { needle, drawSquare, BACKING } from './draw.js';
import { forFamily } from './family.js';
import { readingPage } from './reading.js';
import { $, S, kit, h, long, short, chip, square, fabric, open, close, mark, say, repaint, kick, moveCam, home, move, calm, today, palette, family, hooks, sync, threadsOf, locate } from './core.js';

const me = () => S.store?.s?.person?.id, mineOf = date => S.mode === 'real' ? S.real.days[date] : null;
const called = p => p.me ? `${p.name} (you)` : p.name;
export function weatherWords(w) {
  if (!w) return 'Not noted'; const t = Q.labelOf(Q.TEMPS, w.temp).toLowerCase(), k = Q.labelOf(Q.WEATHER, w.kind);
  return w.high === undefined ? `${k} and ${t}` : `${k}, high of ${w.high}°${w.low === undefined ? '' : `, low of ${w.low}°`}`;
}

export function openDay(n) {
  if (!n) return; const date = Q.dateOf(S.year, n), d = S.q.days.get(n);
  if (d) return showDay(n, d);
  if (S.mode === 'sample') return; mark(n);
  if (date > today()) { say(`${long(date)} hasn't come yet.`); setTimeout(() => S.sel === n && $('panel').hidden && mark(0), 1600); return; }
  if (mineOf(date)) return showDay(n, Q.makeDay(date, [{ id: 'me', me: true, name: '', e: mineOf(date) }], palette()), true);
  askDay(date);
}
const step = (n, d) => { for (let k = n + d; k >= 1 && k <= S.q.count; k += d) if (S.q.days.has(k)) return k; return 0; };

// ---------------------------------------------------------------- "Why it looks like this". Every line comes from the rules that drew the square.
function swatch(line, sq, date) {
  const s = line.swatch; if (s.fabric) return fabric(s.fabric, s.print, 38, sq.season);
  const g = sq.fabrics[0]; return square(s.block ? { ...sq, border: null, mend: false, prints: ['plain', 'plain', 'plain'] } : { ...sq, block: 'fourpatch', fabrics: [g, g, g], prints: ['plain', 'plain', 'plain'], border: s.border, mend: false }, date, 38);
}
const lines = (list, sq, date) => h('ul', { class: 'why' }, list.map(l => h('li', { 'data-of': l.of }, swatch(l, sq, date), h('span', {}, h('b', {}, l.label), ': ' + l.does + '.'))));
export function reasons(day) {
  const { sq, date, parts } = day; if (!sq.halves) return [family() && S.who === 'family' && S.mode === 'real' && h('p', { class: 'soft' }, `From ${parts[0].me ? 'your' : parts[0].name + "'s"} answers.`), lines(sq.why, sq, date)];
  const same = l => ['temp', 'weather'].includes(l.of) && sq.halves.every(x => x.why.some(k => k.of === l.of && k.label === l.label && k.does === l.does)), [a] = sq.halves, both = a.why.filter(same);
  return [h('p', { class: 'soft' }, `Two people answered, so this square is two halves joined corner to corner. The weather${parts[0].e.weather && parts[1].e.weather && JSON.stringify(parts[0].e.weather) !== JSON.stringify(parts[1].e.weather) ? `, from ${parts[0].me ? 'your' : parts[0].name + "'s"} answers,` : ''} is shared by both.`),
    h('h4', {}, 'Both halves'), lines(both, a, date),
    ...sq.halves.flatMap((s, i) => [h('h4', {}, `${called(parts[i])}, ${i ? 'lower right' : 'upper left'}`), lines(s.why.filter(l => !same(l)), s, date)])];
}
const inWords = day => day.sq.halves ? `Square for ${long(day.date)}, in two halves. ` + day.sq.halves.map((s, i) => `${day.parts[i].name}: ${s.why.map(l => l.does).join('; ')}`).join('. ') : `Square for ${long(day.date)}: ${day.sq.why.map(l => l.does).join('; ')}`;

function showDay(n, day, onlyMine) {
  mark(n); const { date, parts } = day, b = step(n, -1), f = step(n, 1), row = (a, v) => v && [h('dt', {}, a), h('dd', {}, v)], sample = S.mode === 'sample', fam = !sample && S.who === 'family' && family(), mine = mineOf(date), threads = threadsOf();
  const said = parts.flatMap(p => { const m = p.e.milestone, loss = m?.kind === 'loss', who = parts.length > 1 || fam ? called(p) : ''; return [p.e.note && h('blockquote', { class: loss ? 'quiet' : null }, p.e.note, who && h('cite', {}, who)), m?.label && h('p', { class: 'said' }, h('span', { class: 'soft' }, loss ? 'Remembering ' : Q.labelOf(Q.MILESTONES, m.kind) + ': '), m.label)]; });
  const thread = parts.map(p => { const t = threads.find(x => x.id === p.id); if (!t || date < t.start) return null; const on = Math.round((Q.parse(date) - Q.parse(t.start)) / 864e5) + 1; return row(parts.length > 1 ? `${p.name}'s thread` : 'Thread', `Day ${on} on the sobriety thread.${p.e.mend ? ' Mended here in gold, and it goes on.' : ''}`); });
  const w = (day.weatherFrom || parts[0]).e.weather;
  // things only this phone knows, shown only here
  const seen = fam && !onlyMine ? forFamily(mine) : null, kept = fam && mine && !onlyMine ? [mine.note && !seen?.note && `Your line: ${mine.note}`, mine.milestone && !seen?.milestone && [Q.labelOf(Q.MILESTONES, mine.milestone.kind), mine.milestone.label].filter(Boolean).join(': '), mine.mark && !seen?.mark && Q.labelOf(Q.MARKS, mine.mark), mine.mend && !seen?.mend && 'A mend in your thread', mine.held && !seen?.held && 'Your thread held'].filter(Boolean) : [];
  open(long(date), [
    sample && h('p', { class: 'soft' }, 'A made-up day from the sample year.'), onlyMine && h('p', { class: 'soft' }, 'You kept this day just for yourself. In the family quilt it looks like any other open day.'),
    square(day.sq, date, 250, 'big', inWords(day)), h('h3', {}, 'Why it looks like this'), reasons(day), h('div', { class: 'words' }, said), h('dl', {}, row('Weather', weatherWords(w)), thread),
    kept.length ? h('div', { class: 'box kept' }, h('p', {}, h('b', {}, 'Only on this phone')), kept.map(k => h('p', {}, k)), h('p', { class: 'soft' }, 'Nobody else can see this, and the family square gives no sign of it.')) : null,
    !sample && date <= today() && (S.real.settings.readings || family()?.thoughts(date).length > 0) && h('p', {}, h('button', { type: 'button', class: 'link', onclick: () => readingPage(date, () => openDay(n)) }, 'The reading for this day')),
    S.mode === 'real' && h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => askDay(date) }, !mine ? 'Add my half' : fam && parts.length > 1 ? 'Change my half' : 'Change this square'), mine && h('button', { class: 'link', onclick: ev => unpick(ev.target, date) }, fam && parts.length > 1 ? 'Take my half out' : 'Take it out')),
  ], { bar: [h('button', { disabled: !b, 'aria-label': 'Square before', onclick: () => openDay(b) }, '‹'), h('button', { disabled: !f, 'aria-label': 'Next square', onclick: () => openDay(f) }, '›')] });
}
async function unpick(btn, date) {
  if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Yes, take it out'; return; }
  try { await S.store.unpick(date); delete S.real.days[date]; close(); repaint(); hooks.chrome(); say('It is out. Its place is still marked in chalk.'); sync(); } catch (e) { say(e.message, 8000); }
}

// ---------------------------------------------------------------- the questions
export function askDay(date) {
  const old = S.real.days[date], isToday = date === today(), set = S.real.settings, thread = S.real.sobriety, fam = family(), shared = fam && S.who === 'family';
  const d = old ? structuredClone(old) : { date, feeling: null, filled: [], note: '', milestone: null, mark: null, weather: null, mend: false }; d.share = { ...d.share }; delete d.square;
  const others = fam ? (fam.days()[date] || []).filter(p => !p.me) : [], theirs = others.find(p => p.e.weather)?.e.weather; if (!d.weather && theirs) d.weather = structuredClone(theirs);
  let byHand = false, loading = false, note = '', asked = false, noplace = false; mark(Q.dayNumber(date));
  const group = (cls, label) => h('div', { class: cls, role: 'group', 'aria-label': label });
  const pv = h('canvas', { role: 'img', 'aria-label': 'Preview of the square' }), pw = h('div', { class: 'pw' }), wx = h('div'), feel = group('feel', 'How did it feel?'), fill = group('chips', 'What filled the day?'), ms = h('div'), th = h('div'), nw = h('div'), sl = h('div'), err = h('p', { class: 'error', role: 'alert' });
  const words = h('textarea', { maxlength: 400, id: 'words', placeholder: isToday ? 'One line about today, if you like' : 'One line about the day, if you like', value: d.note, oninput: e => { d.note = e.target.value; drawNw(); } });
  const go = h('button', { type: 'button', class: 'go', onclick: save }, old ? 'Save and re-sew' : 'Sew it in');
  /** the day as it will look on the quilt being shown */
  const compose = () => { const seen = shared ? forFamily(d) : d; if (!seen) return Q.makeDay(date, [{ id: 'me', me: true, e: d }], palette()); if (!shared) return Q.makeDay(date, [{ id: 'me', me: true, e: d }], palette()); const at = p => fam.people().findIndex(x => x.id === p.id); return Q.makeDay(date, [...others, { id: me(), me: true, name: S.store.s.person.name, e: { ...seen, date } }].sort((a, b) => at(a) - at(b)), palette()); };
  const refresh = () => {
    const k = Math.min(devicePixelRatio || 1, 3), z = 132 * k; pv.width = pv.height = z; const c = pv.getContext('2d');
    if (d.feeling) {
      const day = compose(), i = day.sq.halves ? day.parts.findIndex(p => p.me) : 0, sq = day.sq.halves ? day.sq.halves[i] : day.sq; drawSquare(c, day.sq, z, date);
      pw.replaceChildren(...sq.why.filter(l => ['temp', 'weather', 'feeling', 'event'].includes(l.of)).map(l => h('p', {}, h('b', {}, l.label), ': ' + (l.of === 'temp' ? l.does.split(',')[0] : l.does)))); if (day.sq.halves) pw.append(h('p', {}, `Your half is the ${i ? 'lower right' : 'upper left'}.`));
    } else { const [a] = BACKING[palette()]; c.fillStyle = a; c.fillRect(0, 0, z, z); c.strokeStyle = 'rgba(243,240,222,.8)'; c.lineWidth = 1.6 * k; c.setLineDash([9 * k, 5 * k]); c.strokeRect(13 * k, 13 * k, z - 26 * k, z - 26 * k); pw.replaceChildren(h('p', {}, 'Pick how it felt and the square appears here.')); }
    go.disabled = !d.feeling;
  };
  const redo = (box, fn) => { const i = [...box.querySelectorAll('button')].indexOf(document.activeElement); fn(); if (i >= 0) box.querySelectorAll('button')[i]?.focus(); };
  /** who may see this: only offered when there is a family quilt */
  const who = (box, draw, key, what, usual) => { if (!fam || d.solo === true) return null; const on = d.share[key] ?? usual, pick = v => () => { d.share[key] = v; redo(box, draw); refresh(); }; return h('div', { class: 'who', role: 'group', 'aria-label': `Who can see ${what}` }, h('span', {}, `Who can see ${what}?`), chip('Just me', !on, pick(false)), chip('Family', on, pick(true))); };
  const fill1 = (box, ...kids) => box.replaceChildren(...kids.flat().filter(Boolean));
  const drawFeel = () => fill1(feel, Q.FEELINGS.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(d.feeling === id), onclick: () => { d.feeling = id; redo(feel, drawFeel); refresh(); } }, fabric(Q.paletteOf(palette()).accents[id], 'plain', 40), label)));
  const drawFill = () => fill1(fill, Q.FILLED.map(([id, label]) => { const on = d.filled.includes(id), b = chip(label, on, () => { d.filled = on ? d.filled.filter(x => x !== id) : [...d.filled, id].sort(); redo(fill, drawFill); refresh(); }); b.disabled = !on && d.filled.length >= 3; return b; }));
  const drawWx = () => {
    const w = d.weather, hand = (key, v) => () => { byHand = true; const { kind, temp } = w || { kind: 'partly', temp: { winter: 'cold', spring: 'mild', summer: 'warm', fall: 'mild' }[Q.seasonOf(date)] }; d.weather = { kind, temp, source: 'hand', [key]: v }; redo(wx, drawWx); refresh(); };
    fill1(wx, loading ? h('p', { class: 'soft' }, 'Looking up the weather…') : w && !byHand ? h('p', {}, weatherWords(w) + '.  ', h('button', { type: 'button', class: 'link', onclick: () => { byHand = true; drawWx(); } }, 'Change'), isToday && old && w.source !== 'hand' ? ['  ', h('button', { type: 'button', class: 'link', onclick: () => look() }, 'Check again')] : null) : null,
      !loading && note ? h('p', { class: 'soft' }, note) : null,
      !loading && !w && noplace && S.store.kind === 'phone' ? h('p', {}, h('button', { type: 'button', class: 'link', onclick: async () => { try { S.real.settings = (await S.store.settings({ place: await locate() })).settings; noplace = false; hooks.weather(); look(); } catch (e) { note = e.message; noplace = false; drawWx(); } } }, 'Use where I am now')) : null,
      !loading && (byHand || !w) ? h('div', { class: 'box' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Sky' }, Q.WEATHER.map(([id, l]) => chip(l, w?.kind === id, hand('kind', id)))), h('div', { class: 'chips', role: 'group', 'aria-label': 'How warm' }, Q.TEMPS.map(([id, l]) => chip(l, w?.temp === id, hand('temp', id)))), asked ? null : h('p', {}, h('button', { type: 'button', class: 'link', onclick: () => look() }, 'Look it up for me'))) : null);
  };
  async function look() {
    loading = true; asked = true; note = ''; drawWx(); let w = null; try { w = await S.store.weather(date); } catch { /* same as offline */ } loading = false;
    if (w?.ok) { byHand = false; d.weather = { kind: Q.weatherKind(w.code, w.wind), temp: Q.tempBand(w.high), high: w.high, low: w.low, source: w.source }; }
    else { noplace = !!w?.noplace; note = noplace ? 'No place is set yet, so pick the weather yourself. You can choose a place under More.' : "The weather couldn't be reached. Pick it yourself:"; asked = false; if (!d.weather) byHand = true; }
    if (wx.isConnected) { drawWx(); refresh(); }
  }
  const HELP = { birthday: 'Whose birthday?', newjob: 'What is the job?', moving: 'Where to?', loss: "Who you're remembering, if you'd like to say", custom: 'What was it?', sobriety: thread ? 'What are you marking? (optional)' : 'A few words, if you like' };
  const drawMs = () => {
    const m = d.milestone, border = k => Q.BORDER[k], P = Q.paletteOf(palette()), says = k => { const b = border(k); return b.says(b.cloth.map(c => c[0] === '=' ? c.slice(1) : P[c] || P.accents[c])); }, sober = m?.kind === 'sobriety';
    fill1(ms, h('h3', {}, 'Does this day stand out? ', h('small', {}, 'optional')), h('div', { class: 'chips', role: 'group', 'aria-label': 'Does this day stand out?' }, Q.MARKS.map(([id, l]) => chip(l, d.mark === id, () => { d.mark = d.mark === id ? null : id; redo(ms, drawMs); refresh(); }))),
      set.milestones || m ? [h('p', { class: 'soft lead' }, 'Or was it one of these?'), h('div', { class: 'chips', role: 'group', 'aria-label': 'Milestone' }, Q.MILESTONES.map(([id, l]) => chip(l, m?.kind === id, () => { d.milestone = m?.kind === id ? null : { kind: id, label: m?.label || '' }; redo(ms, drawMs); refresh(); })))] : null,
      m ? h('div', { class: 'box' }, h('p', {}, `It gets ${says(m.kind)}${m.kind === 'loss' ? ', held together with gold' : ''}.${sober && !thread ? ` This also starts a blue thread on ${short(date)} that runs through every day after it. It never starts over.` : ''}`), h('input', { type: 'text', maxlength: 80, 'aria-label': HELP[m.kind], placeholder: HELP[m.kind], value: m.label, oninput: e => { m.label = e.target.value; } })) : null,
      m || d.mark ? sober ? [who(ms, drawMs, 'sobriety', 'this'), d.mark && who(ms, drawMs, 'event', 'the mark')] : who(ms, drawMs, 'event', 'this', true) : null);
  };
  const drawTh = () => {
    if (!thread?.show || date < thread.start) return th.replaceChildren();
    fill1(th, h('h3', {}, 'Your sobriety thread ', h('small', {}, 'optional')), h('div', { class: 'chips' }, chip('It held', d.held, () => { d.held = !d.held; d.mend = false; redo(th, drawTh); refresh(); }), chip('It needs a mend', d.mend, () => { d.mend = !d.mend; d.held = false; redo(th, drawTh); refresh(); })), d.mend ? h('div', { class: 'box' }, h('p', {}, 'It will be mended in gold right here, and the thread goes on from this day. Nothing starts over.')) : null, d.mend || d.held ? who(th, drawTh, 'sobriety', 'this') : null);
  };
  const drawNw = () => { const show = !!(fam && d.note.trim() && d.solo !== true); if (show !== !!nw.firstChild || nw.contains(document.activeElement)) fill1(nw, show ? who(nw, drawNw, 'note', 'this line') : null); };
  const drawSl = () => fam && fill1(sl, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!d.solo, onchange: e => { d.solo = e.target.checked || undefined; if (d.solo) d.solo = true; nw.replaceChildren(); drawNw(); drawMs(); drawTh(); refresh(); } }), h('span', {}, 'Keep this whole day just for me')), d.solo ? h('p', { class: 'soft' }, 'It stays on this phone. In the family quilt the day looks open.') : null);
  async function save() {
    if (!d.feeling) return; go.disabled = true; err.textContent = '';
    try {
      const r = await S.store.saveDay(date, d), box = pv.getBoundingClientRect(), n = Q.dayNumber(date), starts = !S.real.sobriety && r.sobriety; S.real.sobriety = r.sobriety; S.real.days[date] = r.day; if (Q.yearOf(date) !== S.year) hooks.show('real', Q.yearOf(date)); S.wasNew = false;
      const kind = r.day.milestone?.kind; close(true);
      sew(n, box, () => { hooks.chrome(); say(kind === 'loss' ? 'This day is kept.' : r.day.mend ? 'Mended in gold. The thread goes on.' : starts ? 'Your thread starts here.' : fam && r.day.solo ? 'Kept, just for you.' : old ? 'Sewn back in.' : `${short(date)} is sewn in.`); sync(); });
    } catch (e) { err.textContent = e.message; go.disabled = false; err.scrollIntoView({ block: 'nearest' }); }
  }
  open(old ? `Change ${short(date)}` : isToday ? "Today's square" : `Fill in ${short(date)}`, [
    h('p', { class: 'soft' }, isToday ? long(date) : `${long(date)}, ${date.slice(0, 4)}`), h('div', { class: 'preview' }, pv, pw),
    h('h3', {}, isToday ? 'How did today feel?' : 'How did the day feel?'), feel, h('h3', {}, 'What filled it? ', h('small', {}, 'up to three')), fill,
    h('h3', {}, 'Weather'), wx, h('h3', {}, h('label', { for: 'words' }, 'A line to remember it by '), h('small', {}, 'optional')), words, nw, ms, th, sl, err, h('div', { class: 'foot' }, go)]);
  drawFeel(); drawFill(); drawWx(); drawMs(); drawTh(); drawNw(); drawSl(); refresh(); if (!old && !d.weather) look();
}

// ---------------------------------------------------------------- sewing a square in
function sew(n, from, done) {
  const { view } = kit, cv = $('sewing'), c = cv.getContext('2d'), k = cv.width / innerWidth; S.hide = 0;
  const finish = () => { move.sewing = null; move.cam = null; S.hide = 0; document.body.classList.remove('busy'); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); repaint(); if (view) { const [x, y] = view.center(n); if (!calm.matches) view.cloth.push(x, y, 2.6, 0, 0, 4.5); moveCam(home(), 1.1); } done(); };
  const skip = ev => { ev.preventDefault(); ev.stopPropagation(); finish(); };
  if (calm.matches || S.view !== 'cloth' || !view) return finish();
  document.body.classList.add('busy'); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
  S.hide = n; repaint(); const day = S.q.days.get(n); if (!day) return finish();       // a day kept back doesn't show in the family quilt
  const big = Math.min(innerWidth, innerHeight) * .34, img = square(day.sq, day.date, Math.min(big, 420)), gold = (day.sq.halves || [day.sq]).some(s => s.mend), col = gold ? Q.GOLD : '#cc2129';
  const goal = () => { const [x, y] = view.center(n); return { s: big, x, y }; };
  moveCam(null, 1.25, { follow: goal, hold: true }); let t = 0, landed = false; const IN = 1.3, SEW = 2.5, per = 6, total = per * 4;
  move.sewing = dt => {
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
