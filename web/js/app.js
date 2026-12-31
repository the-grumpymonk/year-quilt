// Puts it all together: the page around the quilt, the three ways to look at it, hands, keys and the clock.
import * as Q from './square.js';
import { Sheet } from './draw.js';
import { View } from './view.js';
import { Flat } from './flat.js';
import { sampleYear } from './sample.js';
import { openStore } from './store.js';
import { secretIn } from './box.js';
import { $, S, kit, h, MONTHS, long, short, calm, small, fingers, installed, move, perf, hooks, today, thisYear, family, repaint, kick, moveCam, home, room, edges, say, open, close, mark, sync, refresh } from './core.js';
import { openDay, askDay } from './day.js';
import { readingPage } from './reading.js';
import { more, colors, phoneHelp, joinPage } from './more.js';

const KEEP = 'year-quilt-view';

// ---------------------------------------------------------------- the things around the quilt
function chrome() {
  const sample = S.mode === 'sample', r = S.real, mine = !sample && thisYear(), has = mine && r.days[r.today], f = family(), phone = S.store?.kind === 'phone';
  $('banner').hidden = !sample; $('leaveSample').hidden = S.preview; $('sampleBtn').hidden = $('moreBtn').hidden = $('colorsBtn').hidden = sample; $('year').textContent = sample ? 'Sample' : S.year;
  const all = [...Object.keys(r.days), ...(f ? Object.keys(f.days()) : [])], now = Q.yearOf(r.today), first = Math.min(Q.yearOf(r.began), ...all.map(Q.yearOf));
  $('yback').hidden = $('ynext').hidden = sample || first === now; $('yback').disabled = S.year <= first; $('ynext').disabled = S.year >= now;
  $('whose').hidden = sample || !f; for (const b of $('whose').children) b.setAttribute('aria-pressed', String(b.dataset.who === S.who)); for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.view === S.view));
  $('todayBtn').hidden = !mine; $('todayBtn').textContent = has ? "Change today's square" : "Add today's square"; $('todayBtn').className = has ? 'plain' : 'main';
  $('readingBtn').hidden = !(mine && r.settings.readings);
  const y = Q.addDays(r.today, -1); $('yesterdayBtn').hidden = !(mine && y >= r.began && !r.days[y]); $('installBtn').hidden = !(phone && !sample && small.matches && !installed() && Object.keys(r.days).length < 2);
  const n = Q.dayNumber(r.today), end = n === Q.daysIn(S.year), tap = fingers.matches ? 'Tap' : 'Click'; let hint = '';
  if (sample) hint = `The year starts at the center and winds outward. The last ${Q.daysIn(S.year) - 361} days hang below the corner.`; else if (f?.s.family.closed) hint = 'The family invite was replaced. Ask for the new one, then open More, Family quilt.';
  else if (S.trouble && f?.waiting()) hint = `Offline. ${f.waiting() === 1 ? 'One square' : f.waiting() + ' squares'} will be shared later.`;
  else if (!mine) hint = `${S.who === 'family' ? 'The family' : 'Your'} ${S.year} quilt. ${tap} any square to open that day.`;
  else if (n === 1 && !has) hint = `Today is the center knot. The ${S.year} quilt starts here.`;
  else if (end && !has) hint = `Today is the last square of the ${S.year} quilt, down in the corner. Tomorrow a new quilt begins.`;
  else if (end) hint = `The ${S.year} quilt has its last square. Tomorrow a new one begins from the center.`;
  else if (!has && !S.q?.days.size) hint = 'Each day adds one square. The needle marks where today goes.';
  $('hint').textContent = hint; document.title = sample ? 'Year Quilt (sample)' : 'Year Quilt';
  const w = S.wx?.now; $('now').textContent = sample ? '' : `${small.matches ? short(r.today) : long(r.today)}${w ? `  ·  ${w.temp}° and ${Q.labelOf(Q.WEATHER, Q.weatherKind(w.code, w.wind)).toLowerCase()} now` : ''}`; edges();
}
async function checkWeather() { if (S.preview) return; try { const w = await S.store.weather(today()); S.wx = w.ok ? w : null; } catch { S.wx = null; } chrome(); }

function show(mode, year) {
  const { view } = kit, wasCount = view?.cloth?.count; S.mode = mode; S.year = year; S.sel = 0; if (view) { view.glow = [0, 0, 0]; if (Q.daysIn(year) !== wasCount) { view.hang(Q.daysIn(year)); view.cloth.nap = fingers.matches ? 6 : 14; } }
  close(true); repaint(); chrome(); kit.flat.sel = 0; kit.flat.pad = room(); kit.flat.whole(); if (view) { moveCam(home(), .5); if (!calm.matches && S.view === 'cloth') view.cloth.gust(5); }
}
hooks.chrome = chrome; hooks.show = show; hooks.weather = checkWeather;

// ---------------------------------------------------------------- hanging, flat, or as a list
function look(v) {
  if (!kit.view && v === 'cloth') v = 'flat'; S.view = v; try { localStorage.setItem(KEEP, v); } catch { /* it just won't be remembered */ }
  $('cloth').hidden = v !== 'cloth'; $('flat').hidden = $('zoom').hidden = v !== 'flat'; $('list').hidden = v !== 'list'; chrome(); if (v === 'list') listed(true); if (v === 'flat') { kit.flat.pad = room(); kit.flat.whole(); }
  if (v === 'cloth') { if (!S.worn) { kit.view.wear(kit.sheet.top); S.worn = true; } kit.view.cam = home(); kick(); }
}
let listFor = '';
function listed(first) {            // every day as an ordinary button, with the newest month in view
  if (S.view !== 'list') return; const box = $('list'), q = S.q, r = S.real, sample = S.mode === 'sample', at = box.scrollTop, months = []; const last = sample ? q.count : Math.min(q.count, q.today), p = kit.sheet.px, key = q.id;
  for (let n = 1; n <= last; n++) {
    const date = Q.dateOf(q.year, n), m = +date.slice(5, 7) - 1, d = q.days.get(n); months[m] ||= h('ul', {}); const cv = h('canvas', { 'aria-hidden': 'true' }); cv.width = cv.height = 88; cv.getContext('2d').drawImage(kit.sheet.base, ...kit.sheet.at(n), p, p, 0, 0, 88, 88);
    const words = d ? d.parts.map(x => { const e = x.e, ev = Q.eventOf(e); return `${x.name ? x.name + ': ' : ''}${Q.labelOf(Q.FEELINGS, e.feeling)}${ev && ev !== 'mended' ? `, ${(Q.labelOf(Q.MILESTONES, ev) || Q.labelOf(Q.MARKS, ev)).toLowerCase()}` : ev ? ', a mend' : ''}`; }).join('. ') : 'Open';
    months[m].append(h('li', {}, h('button', { 'data-day': n, onclick: () => openDay(n) }, cv, h('span', {}, h('b', {}, long(date)), h('small', {}, words + (d ? `. ${Q.labelOf(Q.WEATHER, (d.weatherFrom || d.parts[0]).e.weather?.kind) || 'Weather not noted'}` : ''))))));
  }
  box.replaceChildren(...months.map((ul, m) => ul && h('section', {}, h('h2', {}, MONTHS[m]), ul)).filter(Boolean)); if (first || listFor !== key) box.scrollTop = sample ? 0 : box.scrollHeight; else box.scrollTop = at; listFor = key;
}
hooks.listed = listed;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), s = $('sewing'); s.width = innerWidth * d; s.height = innerHeight * d; chrome();
  if (kit.view) { kit.view.size(innerWidth, innerHeight, d); kit.view.cam = home(); move.cam = null; } kit.flat.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3), room()); kick();
}

// ---------------------------------------------------------------- hands and keys on the cloth
function hands() {
  const cv = $('cloth'), tip = $('tip'), { view } = kit; let down = null, px = 0, py = 0, pt = 0;
  if (view) {
    cv.addEventListener('pointerdown', e => { if (e.button || move.sewing || down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, i: view.pointAt(e.clientX, e.clientY), day: view.dayAt(e.clientX, e.clientY, S.q.count) }; cv.setPointerCapture(e.pointerId); tip.hidden = true; });
    cv.addEventListener('pointermove', e => {
      const x = e.clientX, y = e.clientY, now = performance.now(); if (down && e.pointerId !== down.id) return;
      if (down) {
        if (!down.moved && Math.hypot(x - down.x, y - down.y) > (e.pointerType === 'touch' ? 11 : 6)) { down.moved = true; if (down.i >= 0) { view.cloth.take(down.i); cv.classList.add('holding'); const g = view.cloth.grab, [wx, wy] = view.toWorld(down.x, down.y, g.z); down.ox = g.sx - wx; down.oy = g.sy - wy; } }
        if (down.moved && view.cloth.grab) { const [wx, wy] = view.toWorld(x, y, view.cloth.grab.sz); view.cloth.pull(wx + down.ox, wy + down.oy); kick(); }
      } else if (!move.sewing && e.pointerType !== 'touch') {
        const n = view.dayAt(x, y, S.q.count), dt = (now - pt) / 1000; cv.classList.toggle('over', !!n); tip.hidden = !n;
        if (n) { tip.textContent = short(Q.dateOf(S.year, n)); tip.style.left = Math.min(innerWidth - 120, x + 14) + 'px'; tip.style.top = y + 18 + 'px'; }
        const v = Math.hypot(x - px, y - py) / Math.max(dt, .008); if (n && v > 900 && dt < .1 && !calm.matches) { const [wx, wy] = view.toWorld(x, y); view.cloth.push(wx, wy, 1.8, (x - px) * .02, (py - y) * .02, .7); kick(); }
      }
      px = x; py = y; pt = now;
    });
    const up = e => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; cv.classList.remove('holding'); if (view.cloth.grab) { view.cloth.drop(); if (calm.matches) view.cloth.quiet = 6; kick(); } else if (!d.moved && e.type === 'pointerup') d.day ? openDay(d.day) : close(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  }
  const keys = e => {
    if (S.view === 'flat' && ['+', '=', '-', '0'].includes(e.key)) { e.preventDefault(); return e.key === '0' ? kit.flat.whole() : kit.flat.zoom(e.key === '-' ? 1 / 1.4 : 1.4); }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if ((e.key === 'Enter' || e.key === ' ') && S.sel) { e.preventDefault(); return openDay(S.sel); } if (!dir) return; e.preventDefault();
    const at = S.sel || (S.q.today >= 1 && S.q.today <= S.q.count ? S.q.today : 1), [x, y] = Q.CELLS[at - 1], n = S.sel ? Q.CELLS.findIndex(([a, b]) => a === x + dir[0] && b === y + dir[1]) + 1 : at;
    if (n >= 1 && n <= S.q.count) { mark(n); if (S.view === 'flat') kit.flat.reveal(n); const [sx, sy] = S.view === 'flat' ? kit.flat.spot(n) : view.toScreen(view.center(n)), d = S.q.days.get(n); tip.hidden = false; tip.textContent = short(Q.dateOf(S.year, n)); tip.style.left = Math.min(innerWidth - 120, sx + 20) + 'px'; tip.style.top = sy + 20 + 'px'; $('spoken').textContent = `${long(Q.dateOf(S.year, n))}, ${d ? 'sewn. ' + d.parts.map(p => Q.labelOf(Q.FEELINGS, p.e.feeling)).join(' and ') : 'open'}`; }
  };
  cv.addEventListener('keydown', keys); $('flat').addEventListener('keydown', keys);
  for (const c of [cv, $('flat')]) c.addEventListener('blur', () => { tip.hidden = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('panel').hidden) close(); });
}

// ---------------------------------------------------------------- midnight, and the turn of the year
async function clock() {
  if (S.preview || document.hidden || move.sewing) return; let t; try { t = await S.store.today(); } catch { return; }
  if (t === S.real.today) return; const was = S.real.today, watching = S.mode === 'real' && S.year === Q.yearOf(was); S.real.today = t; S.wx = null;
  if (watching && Q.yearOf(t) !== S.year && $('panel').hidden) { show('real', Q.yearOf(t)); say(`A new quilt begins. ${S.year - 1} is finished and kept; use the arrows by the year to look back.`, 9000); }
  else { repaint(); chrome(); } checkWeather();
}
function invited() { const s = secretIn(location.hash); if (!s) return; history.replaceState(null, '', location.pathname + location.search); if (S.store?.kind === 'phone') joinPage('', s); }

async function start() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); hooks.install = e; });
  const ask = new URLSearchParams(location.search);
  try { S.store = await openStore(); if (S.store) S.real = await S.store.load(); } catch (e) { if (S.store?.kind !== 'computer') { $('hint').textContent = e.message; for (const b of ['todayBtn', 'yesterdayBtn', 'installBtn']) $(b).hidden = true; return; } S.store = null; }
  if (!S.store) { S.preview = true; const t = Q.iso(Date.now()); S.real = { today: t, began: t, days: {}, settings: { milestones: true }, sobriety: null, file: '' }; }
  kit.sheet = new Sheet(small.matches ? 96 : Math.min(devicePixelRatio || 1, 2) > 1.4 ? 128 : 104); kit.flat = new Flat($('flat'), openDay);
  try { kit.view = new View($('cloth'), kit.sheet); kit.view.onrestore = kick; kit.view.size(innerWidth, innerHeight, 1); } catch (e) { console.warn('No moving cloth here:', e.message); $('views').querySelector('[data-view=cloth]').hidden = true; }
  kit.flat.size(innerWidth, innerHeight, 1, { top: 0, bottom: 0, left: 0, right: 0 }); S.year = Q.yearOf(S.real.today); if (family()) S.who = 'family';
  const wanted = ask.get('sample'), sy = /^\d{4}$/.test(wanted) ? +wanted : Q.yearOf(S.real.today) + (S.real.today.endsWith('12-31') ? 1 : 0), sample = hooks.sample = () => { S.sample ||= sampleYear(sy, ask.has('two')); show('sample', sy); };
  let first = 'cloth'; try { first = localStorage.getItem(KEEP) || first; } catch { /* fine */ } S.view = kit.view ? first : 'flat';
  S.preview || wanted ? sample() : show('real', S.year); resize(); look(S.view); hands(); addEventListener('resize', resize); small.addEventListener('change', resize);
  $('todayBtn').onclick = () => askDay(today()); $('yesterdayBtn').onclick = () => askDay(Q.addDays(today(), -1)); $('readingBtn').onclick = () => readingPage(today()); $('moreBtn').onclick = more; $('colorsBtn').onclick = colors; $('installBtn').onclick = phoneHelp;
  $('sampleBtn').onclick = sample; $('leaveSample').onclick = () => show('real', Q.yearOf(today())); $('yback').onclick = () => show('real', S.year - 1); $('ynext').onclick = () => show('real', S.year + 1);
  $('views').onclick = e => { const v = e.target.dataset.view; if (v) { close(true); look(v); } }; $('whose').onclick = e => { const w = e.target.dataset.who; if (w && w !== S.who) { S.who = w; close(true); repaint(); chrome(); } };
  $('zin').onclick = () => kit.flat.zoom(1.6); $('zout').onclick = () => kit.flat.zoom(1 / 1.6); $('zall').onclick = () => kit.flat.whole();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { clock(); kick(); sync(); } });
  setInterval(clock, 60e3); setInterval(() => document.hidden || checkWeather(), 9e5); setInterval(() => document.hidden || sync(), 60e3); addEventListener('online', () => { sync(); checkWeather(); }); addEventListener('offline', () => { if (family()) sync(); }); addEventListener('hashchange', invited);
  if (S.preview) $('banner').querySelector('span').textContent = 'This is only a preview. Open Year Quilt from the launcher for your own quilt.';
  if (S.real.notice) say(S.real.notice, 15000);
  if (S.store?.kind === 'phone') { S.store.changed = () => refresh(); navigator.serviceWorker?.register('sw.js').catch(e => console.warn('No offline copy:', e.message)); }
  window.yearQuilt = { S, kit, view: kit.view, perf, move, clock, sync, family, get idle() { return !move.raf; } }; checkWeather(); invited(); sync();
}
start();
