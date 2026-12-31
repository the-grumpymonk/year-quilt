// What every screen shares: what we know, small helpers, the side panel, and the drawing loop.
import * as Q from './square.js';
import { drawSquare, drawFabric } from './draw.js';

export const $ = id => document.getElementById(id), MONTHS = 'January February March April May June July August September October November December'.split(' '), DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
export const long = d => { const t = new Date(Q.parse(d)); return `${DAYS[t.getUTCDay()]}, ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`; };
export const short = d => { const t = new Date(Q.parse(d)); return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`; };
export const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 700px), (max-height: 480px)'), fingers = matchMedia('(pointer: coarse)');
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** tiny helper: h('p', {class:'x', onclick}, ...children) */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'value' ? e.value = v : k === 'checked' ? e.checked = v : e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); return e;
}
export const chip = (label, on, act) => h('button', { type: 'button', 'aria-pressed': String(!!on), onclick: act }, label);
const dots = () => Math.min(devicePixelRatio || 1, 3);
export function square(sq, seed, px, cls, label) { const k = dots(), c = h('canvas', { class: cls, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) }); c.width = c.height = Math.round(px * k); if (sq) drawSquare(c.getContext('2d'), sq, px * k, seed); return c; }
export function fabric(name, print, px, season) { const k = dots(), c = h('canvas', { 'aria-hidden': 'true' }); c.width = c.height = Math.round(px * k); drawFabric(c.getContext('2d'), name, print, px * k, season); return c; }

// ---------------------------------------------------------------- what we know
// S.who: 'family' shows what everyone in the family sees, 'mine' only this phone's own squares, private things included.
export const S = { real: null, sample: null, mode: 'real', view: 'cloth', who: 'mine', year: 0, hide: 0, sel: 0, wx: null, preview: false, tryOn: null, store: null, trouble: '' };
export const kit = { view: null, sheet: null, flat: null };        // the hanging cloth, the painted quilt, the flat view
export const today = () => S.real.today;
export const palette = () => S.tryOn || S.real.settings.palette || Q.FIRST_PALETTE;
export const family = () => S.store?.kind === 'phone' && S.store.fam.on ? S.store.fam : null;
export const thisYear = () => S.mode === 'real' && S.year === Q.yearOf(today());
const own = e => [{ id: 'me', me: true, name: '', e }];

/** all the days being shown: date -> whose answers */
export function shown() {
  if (S.mode === 'sample') return Object.fromEntries([...S.sample.entries.values()].map(e => [e.date, S.sample.second ? [{ id: 'a', name: 'First person', e }, ...(S.sample.second.get(e.date) ? [{ id: 'b', name: 'Second person', e: S.sample.second.get(e.date) }] : [])] : own(e)]));
  if (S.who === 'family' && family()) return family().days();
  return Object.fromEntries(Object.entries(S.real.days).map(([d, e]) => [d, own(e)]));
}
export function threadsOf() {        // [{ id, start }]
  if (S.mode === 'sample') return [{ id: S.sample.second ? 'a' : 'me', start: S.sample.sobriety.start }];
  if (S.who === 'family' && family()) { const s = S.real.sobriety; return family().people().map(p => p.id === S.store.s.person.id ? { id: p.id, start: s?.share && s.show !== false ? s.start : null } : { id: p.id, start: p.thread?.start }).filter(t => t.start); }
  const s = S.real.sobriety; return s?.show ? [{ id: 'me', start: s.start }] : [];
}
export function model() {
  const y = S.year, count = Q.daysIn(y), pal = palette(), days = new Map(), all = shown(), r = S.real, now = Q.yearOf(r.today), sample = S.mode === 'sample';
  for (const [d, parts] of Object.entries(all)) if (Q.yearOf(d) === y) days.set(Q.dayNumber(d), Q.makeDay(d, parts, pal));
  const began = [r.began, ...Object.keys(all)].sort()[0], b = Q.yearOf(began), t = sample ? 999 : y < now ? 999 : y > now ? 0 : Q.dayNumber(r.today);
  const threads = threadsOf().filter(s => Q.yearOf(s.start) <= y && (sample || y <= now)).map(s => { const starts = Q.yearOf(s.start) === y; return { starts, from: starts ? Q.dayNumber(s.start) : 1, to: Math.min(t, count), mends: [...days].filter(([, d]) => d.parts.some(p => p.id === s.id && p.e.mend)).map(([n]) => n) }; });
  return { id: S.mode + y + S.who, year: y, count, palette: pal, today: t, began: sample ? 1 : y < b ? 999 : y > b ? 1 : Q.dayNumber(began), days, threads };
}
export function repaint() {
  S.q = model(); const top = kit.sheet.paint(S.q, S.hide);
  if (kit.view && S.view === 'cloth') { kit.view.wear(top); S.worn = true; } else S.worn = false;
  kit.flat.show(kit.sheet, S.q); hooks.listed?.(); kick();
}

// ---------------------------------------------------------------- frame loop: runs only while something moves
export const perf = { frames: 0, work: 0, times: [], running: false };
export const move = { raf: 0, cam: null, sewing: null }; let last = 0, dirty = true;
export function kick() { if (!kit.view || S.view !== 'cloth') return; dirty = true; if (!move.raf) { last = 0; move.raf = requestAnimationFrame(frame); } }
function frame(t) {
  move.raf = 0; const { view } = kit;
  // on a phone, cloth that is only swaying by itself is drawn half as often, to spare the battery
  if (last && fingers.matches && !view.cloth.grab && !move.cam && !move.sewing && t - last < 26) { move.raf = requestAnimationFrame(frame); return; }
  const passed = last ? Math.min(1, (t - last) / 1000) : 1 / 60, dt = Math.min(.05, passed); if (last) { perf.times.push(t - last); if (perf.times.length > 600) perf.times.shift(); } last = t;
  const a = performance.now(); let more = view.cloth.advance(dt, passed), cam = move.cam;
  if (cam) { cam.t = Math.min(1, cam.t + passed / cam.d); const e = cam.t < .5 ? 4 * cam.t ** 3 : 1 - (-2 * cam.t + 2) ** 3 / 2, to = cam.follow ? cam.follow() : cam.to, z = Math.exp(Math.log(cam.from.s) + (Math.log(to.s) - Math.log(cam.from.s)) * e), k = Math.abs(to.s - cam.from.s) < .01 ? e : (1 / cam.from.s - 1 / z) / (1 / cam.from.s - 1 / to.s); view.cam = { s: z, x: cam.from.x + (to.x - cam.from.x) * k, y: cam.from.y + (to.y - cam.from.y) * k }; if (cam.t >= 1) { const done = cam.done; if (!cam.hold) move.cam = null; else cam.done = null; done?.(); } more = true; }
  if (move.sewing) { move.sewing(passed); more = true; }
  dirty = false; view.render(); perf.frames++; perf.work = perf.work * .95 + (performance.now() - a) * .05;
  if ((more || dirty) && !move.raf) move.raf = requestAnimationFrame(frame); perf.running = !!move.raf;
}
export const moveCam = (to, d = .7, more = {}) => { const { view } = kit; if (!view) return more.done?.(); if (calm.matches || S.view !== 'cloth') { view.cam = more.follow ? more.follow() : to; move.cam = null; kick(); more.done?.(); return; } move.cam = { from: { ...view.cam }, to, d, t: 0, ...more }; kick(); };
/** the space the panels and buttons leave free */
export function room() {
  const open = !$('panel').hidden, side = open && !small.matches ? 420 : 0, b = $('banner'), top = (b.hidden ? $('head') : b).getBoundingClientRect().bottom, dock = $('dock').getBoundingClientRect();
  return { left: 0, top: top + 2, right: side, bottom: (side || !dock.height ? 14 : innerHeight - dock.top + 4) + (S.view === 'flat' && small.matches ? 56 : 0) };
}
/** lets the list and the zoom buttons sit exactly between the header and the buttons below */
export function edges() { const s = document.documentElement.style, r = room(); s.setProperty('--top', r.top + 'px'); s.setProperty('--foot', r.bottom - (S.view === 'flat' && small.matches ? 56 : 0) + 'px'); }
export const home = () => { const r = room(); return kit.view.whole(r.left, r.top, r.right, r.bottom); };

// ---------------------------------------------------------------- the panel and the little messages
export const hooks = {};            // filled in by app.js: chrome, openDay, listed
let toastTimer, back = null, watcher = null;
export function say(text, ms = 4200) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }
export function open(title, kids, { bar = [], from = null } = {}) {
  const p = $('panel'), was = p.hidden; if (was) back = document.activeElement; $('toast').classList.remove('on');
  $('pbody').replaceChildren(h('div', { class: 'bar' }, from && h('button', { onclick: from, 'aria-label': 'Back' }, '‹'), h('h2', { id: 'ptitle', tabindex: -1 }, title), ...bar, h('button', { onclick: () => close(), 'aria-label': 'Close' }, 'Close')), ...kids.flat(Infinity).filter(Boolean));
  p.hidden = false; p.scrollTop = 0; document.body.classList.add('open'); $('ptitle').focus({ preventScroll: true }); $('tip').hidden = true;
  if (was) { settle(); if ('CloseWatcher' in window) try { watcher = new CloseWatcher(); watcher.onclose = () => { watcher = null; close(); }; } catch { /* the Close button is always there */ } }      // lets a phone's back gesture close the panel
}
export function close(quick) {
  const p = $('panel'); if (p.hidden) return; p.hidden = true; watcher?.destroy(); watcher = null; document.body.classList.remove('open'); mark(0); if (S.tryOn) { S.tryOn = null; repaint(); }
  if (!quick) { settle(); (back?.isConnected && back.offsetParent ? back : S.view === 'flat' ? $('flat') : $('cloth')).focus?.(); }
}
function settle() { kit.flat.pad = { ...room() }; if (S.view === 'flat' && !small.matches) kit.flat.hold(); if (kit.view) moveCam(home()); }
export function mark(n) { S.sel = n; kit.flat.sel = n; if (kit.view) { if (n) { const [x, y] = Q.CELLS[n - 1]; kit.view.glow = [x + .5, y + .5, .5]; } else kit.view.glow = [0, 0, 0]; } kit.flat.draw(); kick(); }

/** asks the phone roughly where it is; only the rounded position is ever kept */
export const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(g => ok({ name: 'Where I was', lat: Math.round(g.coords.latitude * 10) / 10, lon: Math.round(g.coords.longitude * 10) / 10 }), () => no(new Error("The phone didn't share where it is. You can choose a town under More, Place.")), { enableHighAccuracy: false, timeout: 15000, maximumAge: 36e5 }) : no(new Error("This phone can't say where it is. You can choose a town under More, Place.")));

// ---------------------------------------------------------------- sharing with the family
export async function sync(loud) {
  const f = family(); if (!f) return; const before = S.trouble;
  try { const news = await f.sync(); S.trouble = ''; if (news || before) refresh(); }
  catch (e) { S.trouble = e.kind || 'offline'; if (loud || (S.trouble === 'closed' && before !== 'closed')) say(e.message, 7000); }
  hooks.chrome();
}
export async function refresh() { S.real = { ...S.real, ...await S.store.load() }; if (move.sewing) return; repaint(); hooks.chrome(); }
