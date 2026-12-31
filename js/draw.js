// Paints squares, chalk marks and thread onto a flat canvas. The cloth then wears that canvas.
import { FABRICS, GOLD, SHAPES, CELLS, rng, borderShapes, lookOf } from './square.js';

const U = 64;                       // everything below is measured on a 64-unit square
const RED = '#cc2129', INDIGO = '#3b4fa0';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = h => { const [r, g, b] = hex(h); return (r * .3 + g * .59 + b * .11) / 255; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t))})`; };

function print(c, kind, fg, r, scale, season) {
  c.fillStyle = c.strokeStyle = fg; c.lineCap = 'round';
  const lines = (n, w, v) => { c.lineWidth = w; c.beginPath(); for (let i = -n / 2; i < U + n; i += n) v ? (c.moveTo(i, -2), c.lineTo(i, U + 2)) : (c.moveTo(-2, i), c.lineTo(U + 2, i)); c.stroke(); };
  const v = r() < .5;
  switch (kind) {
    case 'stripe': { const n = [6.4, 8, 10.7][scale]; lines(n, n * .42, v); break; }
    case 'pinstripe': lines([4, 5.3, 6.4][scale], 1, v); break;
    case 'gingham': { const n = [10.7, 12.8, 16][scale]; c.globalAlpha *= .5; for (let i = 0; i < U; i += n) { c.fillRect(i, 0, n / 2, U); c.fillRect(0, i, U, n / 2); } c.globalAlpha *= 2; break; }
    case 'windowpane': { const n = [10.7, 12.8, 16][scale]; lines(n, 1.3, true); lines(n, 1.3, false); break; }
    case 'dots': { const n = [8, 10, 13][scale], rad = n * .2; for (let b = 0; b * n * .87 < U + n; b++) for (let a = 0; a * n < U + n; a++) { c.beginPath(); c.arc((a + (b % 2) / 2) * n, b * n * .87, rad, 0, 7); c.fill(); } break; }
    case 'crosses': { const n = [9, 11, 13][scale]; c.lineWidth = 1.5; c.beginPath(); for (let b = 0; b * n < U + n; b++) for (let a = 0; a * n < U + n; a++) { const x = (a + (b % 2) / 2) * n, y = b * n, s = n * .22; c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); } c.stroke(); break; }
    case 'chevron': { const n = [8, 10.7, 12.8][scale]; c.lineWidth = n * .24; c.lineJoin = 'miter'; c.beginPath(); for (let y = -n; y < U + n * 2; y += n) for (let x = -n; x < U + n; x += n) { c.moveTo(x, y); c.lineTo(x + n / 2, y - n / 2); c.lineTo(x + n, y); } c.stroke(); break; }
    case 'diamonds': { const n = [9, 11, 14][scale], s = n * .27; for (let b = 0; b * n < U + n; b++) for (let a = 0; a * n < U + n; a++) { const x = (a + (b % 2) / 2) * n, y = b * n; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.fill(); } break; }
    case 'sprig': { const n = [9, 11, 13][scale]; c.lineWidth = 1.3; c.beginPath(); for (let b = 0; b * n < U + n; b++) for (let a = 0; a * n < U + n; a++) { const x = (a + r() * .7) * n, y = (b + r() * .7) * n, t = r() * 3.1, s = n * .2; c.moveTo(x - Math.cos(t) * s, y - Math.sin(t) * s); c.lineTo(x + Math.cos(t) * s, y + Math.sin(t) * s); } c.stroke(); break; }
    case 'season': {
      const n = [15, 17, 20][scale];
      for (let b = 0; b * n < U + n; b++) for (let a = 0; a * n < U + n; a++) {
        c.save(); c.translate((a + (b % 2) / 2) * n + 3, b * n + 5); c.rotate(r() * 1.2 - .6); c.scale(n / 21, n / 21); c.lineWidth = 1.8; c.beginPath();
        if (season === 'winter') for (let k = 0; k < 3; k++) { const t = k * Math.PI / 3; c.moveTo(-6 * Math.cos(t), -6 * Math.sin(t)); c.lineTo(6 * Math.cos(t), 6 * Math.sin(t)); }
        else if (season === 'spring') { for (let k = 0; k < 5; k++) { const t = k * Math.PI * .4; c.beginPath(); c.arc(3.9 * Math.cos(t), 3.9 * Math.sin(t), 2.7, 0, 7); c.fill(); } c.beginPath(); }
        else if (season === 'summer') { c.arc(0, 0, 3.6, 0, 7); c.fill(); c.beginPath(); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; c.moveTo(5.4 * Math.cos(t), 5.4 * Math.sin(t)); c.lineTo(8 * Math.cos(t), 8 * Math.sin(t)); } }
        else { c.moveTo(0, -8); c.bezierCurveTo(7, -3, 5, 5, 0, 7); c.bezierCurveTo(-5, 5, -7, -3, 0, -8); c.fill(); c.beginPath(); c.moveTo(0, 6); c.lineTo(0, 10); }
        c.stroke(); c.restore();
      }
    }
  }
}

// Woven look, made once and laid over every fabric.
let weave;
function weaveTile() {
  if (weave) return weave;
  const s = 128, r = rng('weave'); weave = document.createElement('canvas'); weave.width = weave.height = s;
  const c = weave.getContext('2d');
  for (let i = 0; i < s; i += 2) {
    c.fillStyle = `rgba(0,0,0,${.03 + r() * .1})`; c.fillRect(i, 0, 1, s);
    c.fillStyle = `rgba(255,255,255,${.03 + r() * .12})`; c.fillRect(0, i, s, 1);
  }
  return weave;
}

const path = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x * U, y * U) : c.moveTo(x * U, y * U)); c.closePath(); };
/** every piece of cloth in a square: { fabric, print, p: corners } */
function pieces(s) {
  const b = s.border, w = b ? b.width : 0, k = 1 - 2 * w;
  const spin = ([x, y]) => { for (let i = 0; i < (s.turn || 0); i++) [x, y] = [1 - y, x]; return [w + x * k, w + y * k]; };
  const inner = (SHAPES[s.block] || SHAPES.fourpatch)().map(o => ({ fabric: s.fabrics[o.f], print: s.prints[o.f], slot: o.f, p: o.p.map(spin) }));
  return b ? [...inner, ...borderShapes(b).map(o => ({ fabric: b.fabrics[o.f], print: 'plain', slot: 9, p: o.p }))] : inner;
}

function goldLine(c, pts, r, w = 2.1) {
  const run = () => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = w + 1.6; c.save(); c.translate(.8, 1); run(); c.stroke(); c.restore();
  c.strokeStyle = GOLD; c.lineWidth = w; run(); c.stroke();
  c.strokeStyle = 'rgba(255,240,190,.75)'; c.lineWidth = w * .3; c.save(); c.translate(-.4, -.4); run(); c.stroke(); c.restore();
  c.strokeStyle = GOLD; c.lineWidth = 1.2;       // little stitches holding it closed
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let d = 3; d < L - 1; d += 5.5) { const x = ax + (bx - ax) * d / L, y = ay + (by - ay) * d / L, s = 2.6 + r(); c.beginPath(); c.moveTo(x - nx * s, y - ny * s); c.lineTo(x + nx * s, y + ny * s); c.stroke(); }
  }
}

const CUT = [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]];      // two people's halves, joined corner to corner

/** Paint one square at 0,0 with side `size`. `seed` only affects tiny handmade wobbles. */
export function drawSquare(c, sq, size, seed = '') {
  c.save(); c.scale(size / U, size / U);
  c.beginPath(); c.rect(0, 0, U, U); c.clip();
  if (sq.halves) {
    sq.halves.forEach((s, i) => { c.save(); path(c, CUT[i]); c.clip(); cloth(c, s, seed); c.restore(); });
    c.lineCap = 'butt'; for (const [o, w, a] of [[0, 5, .1], [0, 2.2, .2], [0, .8, .4]]) { c.strokeStyle = `rgba(20,22,24,${a})`; c.lineWidth = w; c.beginPath(); c.moveTo(U + 2, -2 + o); c.lineTo(-2, U + 2 + o); c.stroke(); }
  } else cloth(c, sq, seed);
  finish(c); c.restore();
}
/** a single piece of plain or printed fabric, for the explanations */
export function drawFabric(c, fabric, print, size, season, scale = 1) {
  c.save(); c.scale(size / U, size / U); c.fillStyle = FABRICS[fabric]; c.fillRect(0, 0, U, U);
  if (print && print !== 'plain') print1(c, print, FABRICS[fabric], rng('swatch'), scale, season);
  c.restore();
}
const print1 = (c, kind, bg, r, scale, season) => print(c, kind, mix(bg, light(bg) > .5 ? '#4a4038' : '#fff8e6', light(bg) > .8 ? .15 : .2), r, scale, season);

function cloth(c, sq, seed) {
  const r = rng(`${seed}|${sq.block}|hand`);
  c.fillStyle = FABRICS[sq.fabrics[0]]; c.fillRect(0, 0, U, U);
  for (const o of pieces(sq)) {
    const bg = FABRICS[o.fabric];
    c.save(); path(c, o.p); c.fillStyle = bg; c.fill(); c.strokeStyle = bg; c.lineWidth = .4; c.stroke(); c.clip();
    // prints stay close to the color of their own cloth, so they add texture and not noise
    if (o.print && o.print !== 'plain') print1(c, o.print, bg, rng(`${seed}|${o.slot}|p`), sq.scale || 0, sq.season);
    path(c, o.p); c.lineJoin = 'round';          // cloth dives into each seam
    for (const [w, a] of [[5, .03], [2.6, .05], [1.1, .13]]) { c.strokeStyle = `rgba(20,22,24,${a})`; c.lineWidth = w; c.stroke(); }
    c.restore();
  }
  if (sq.mend) {
    const j = () => (r() - .5) * 5;
    const a = [[-1, 20 + j()], [13, 24 + j()], [23, 17 + j()], [37, 31 + j()], [48, 28 + j()], [65, 43 + j()]];
    goldLine(c, a, r, 2.6); goldLine(c, [a[3], [33 + j(), 45], [39 + j(), 65]], r, 2); goldLine(c, [a[2], [27 + j(), -1]], r, 1.7);
  }
}
/** puffiness and weave, over the whole square */
function finish(c) {
  const g = (x0, y0, x1, y1, a) => {
    const l = c.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, `rgba(14,18,20,${a})`); l.addColorStop(.35, `rgba(14,18,20,${a * .3})`); l.addColorStop(1, 'rgba(14,18,20,0)');
    c.fillStyle = l; c.fillRect(0, 0, U, U);
  };
  g(0, 0, 11, 0, .22); g(0, 0, 0, 11, .18); g(U, 0, U - 13, 0, .32); g(0, U, 0, U - 13, .36);
  const h = c.createRadialGradient(23, 22, 0, 23, 22, 30); h.addColorStop(0, 'rgba(255,255,240,.16)'); h.addColorStop(1, 'rgba(255,255,240,0)'); c.fillStyle = h; c.fillRect(0, 0, U, U);
  c.save(); c.scale(.5, .5); c.fillStyle = c.createPattern(weaveTile(), 'repeat'); c.fillRect(0, 0, U * 2, U * 2); c.restore();
}

/** small woven darn in gold, for a mend on the sobriety thread */
function darn(c, x, y, k, r) {
  c.save(); c.translate(x, y); c.rotate((r() - .5) * .3); c.scale(k, k); c.lineCap = 'butt'; c.lineWidth = 2;
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(-10, -9.4, 22, 22);
  for (let i = -4; i <= 4; i++) { c.strokeStyle = '#f7ecc9'; c.beginPath(); c.moveTo(i * 2.4, -11 - r() * 1.6); c.lineTo(i * 2.4, 11 + r() * 1.6); c.stroke(); }
  for (let i = -4; i <= 4; i++) { c.strokeStyle = GOLD; c.setLineDash([2.4, 2.4]); c.lineDashOffset = 2.4 * (i & 1); c.beginPath(); c.moveTo(-12, i * 2.4); c.lineTo(12, i * 2.4); c.stroke(); }
  c.restore();
}

export function knot(c, x, y, k) {
  c.save(); c.translate(x, y - 4 * k); c.scale(k, k); c.lineCap = 'round';
  for (const [o, col, w] of [[1.8, 'rgba(0,0,0,.4)', 5], [0, RED, 3.6]]) {
    c.save(); c.translate(o, o); c.fillStyle = c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, 4.5, 0, 7); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-6, -8, -14, -6, -17, -15); c.moveTo(0, 0); c.bezierCurveTo(4, -8, 9, -8, 10, -17); c.stroke(); c.restore();
  }
  c.fillStyle = 'rgba(255,140,128,.7)'; c.beginPath(); c.arc(-1.4, -1.6, 1.4, 0, 7); c.fill(); c.restore();
}

export function needle(c, x, y, ang, k) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(k, k);
  const body = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(1, -2.6, 9, -2.8, 14, -2); c.lineTo(62, -1.3); c.lineTo(80, 0); c.lineTo(62, 1.3); c.lineTo(14, 2); c.bezierCurveTo(9, 2.8, 1, 2.6, 0, 0); c.closePath(); };
  c.save(); c.translate(1.5, 3); c.fillStyle = 'rgba(0,0,0,.35)'; body(); c.fill(); c.restore();
  const g = c.createLinearGradient(0, -2.6, 0, 2.6); [[0, '#9e9e9b'], [.3, '#fafaf5'], [.5, '#dbdbd6'], [.75, '#6b6b6a'], [1, '#4c4c4b']].forEach(([t, v]) => g.addColorStop(t, v));
  c.fillStyle = g; body(); c.fill(); c.fillStyle = '#1a2a26'; c.beginPath(); c.ellipse(6.5, 0, 3.6, .9, 0, 0, 7); c.fill(); c.restore();
}

// ---------------------------------------------------------------- the whole flat quilt
export const MARGIN = .5;           // plain cloth around the squares, in squares
export const W = 20;
export const tabWidth = n => n - 361 + 1;       // the last days hang off the corner

// the plain cloth and the binding around each palette's squares
export const BACKING = { hearth: ['#48675a', '#2c4a40'], harbor: ['#44607a', '#2a4058'], orchard: ['#64704a', '#434d30'], dusk: ['#5c5478', '#3c3657'], prairie: ['#77604a', '#503e2e'], berry: ['#476a60', '#29463f'] };

export class Sheet {
  constructor(px) {
    this.px = px; this.base = document.createElement('canvas'); this.top = document.createElement('canvas');
    for (const k of [this.base, this.top]) { k.width = W * px; k.height = (W + 1) * px; }
    this.b = this.base.getContext('2d'); this.t = this.top.getContext('2d'); this.drawn = new Map();
  }
  at(n) { const [x, y] = CELLS[n - 1]; return [(x + MARGIN) * this.px, (y + MARGIN) * this.px]; }
  mid(n) { const [x, y] = this.at(n); return [x + this.px / 2, y + this.px / 2]; }
  outline(c, count, inset) {
    const p = this.px, w = W * p - inset, b = W * p - inset, tw = tabWidth(count) * p - inset, tb = (W + 1) * p - inset;
    c.beginPath(); [[inset, inset], [w, inset], [w, b], [tw, b], [tw, tb], [inset, tb]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
  }
  backing(c, count, [plain, binding]) {
    const p = this.px, r = rng('backing');
    c.fillStyle = plain; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    for (let i = 0; i < 26000; i++) { c.fillStyle = r() < .5 ? `rgba(190,200,185,${r() * .12})` : `rgba(10,20,22,${r() * .16})`; const s = 1 + r() * 3; c.fillRect(r() * c.canvas.width, r() * c.canvas.height, s * (r() < .5 ? 3 : 1), s); }
    c.save(); c.scale(p / 128, p / 128); c.globalAlpha = .7; c.fillStyle = c.createPattern(weaveTile(), 'repeat'); c.fillRect(0, 0, W * 128, (W + 1) * 128); c.restore();
    // binding: a strip folded over the raw edge
    c.lineJoin = 'round'; this.outline(c, count, 0); c.strokeStyle = binding; c.lineWidth = p * .36; c.stroke();
    this.outline(c, count, p * .19); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = p * .03; c.stroke();
    this.outline(c, count, p * .12); c.setLineDash([p * .1, p * .08]); c.strokeStyle = 'rgba(233,226,204,.55)'; c.lineWidth = p * .025; c.stroke(); c.setLineDash([]);
  }
  chalk(c, n, alpha, bright) {
    const [x, y] = this.at(n), p = this.px, r = rng('chalk' + n), i = p * .1, s = p * .8, j = () => (r() - .5) * p * .03;
    c.save(); c.strokeStyle = bright ? '#fff6dc' : '#eeeedc'; c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      c.globalAlpha = alpha * (.55 + r() * .45); c.lineWidth = p * (.012 + r() * .016); c.setLineDash([p * (.06 + r() * .09), p * (.015 + r() * .03)]); c.lineDashOffset = r() * p;
      c.beginPath(); c.moveTo(x + i + j(), y + i + j()); c.lineTo(x + i + s + j(), y + i + j()); c.lineTo(x + i + s + j(), y + i + s + j()); c.lineTo(x + i + j(), y + i + s + j()); c.closePath(); c.stroke();
    }
    c.restore();
  }
  /** q: {year, count, today (day number, 0 = whole year ahead, 999 = all past), began (day number), days: Map n -> entry, thread: {from,to}|null} */
  paint(q, hide = 0) {
    const key = q.count + '|' + q.id + '|' + q.palette;
    if (key !== this.key) { this.key = key; this.drawn.clear(); this.backing(this.b, q.count, BACKING[q.palette] || BACKING.hearth); this.clean = null; }
    if (!this.clean) { this.clean = document.createElement('canvas'); this.clean.width = this.base.width; this.clean.height = this.base.height; this.clean.getContext('2d').drawImage(this.base, 0, 0); }
    const p = this.px;
    for (let n = 1; n <= q.count; n++) {
      const e = n === hide ? null : q.days.get(n), [x, y] = this.at(n);
      const look = e ? lookOf(e.sq) : n === q.today ? 'today' : n > q.today ? 'ahead' : n < q.began ? 'before' : 'open';
      if (this.drawn.get(n) === look) continue;
      if (this.drawn.has(n)) this.b.drawImage(this.clean, x, y, p, p, x, y, p, p);
      this.drawn.set(n, look);
      if (e) { this.b.save(); this.b.translate(x, y); drawSquare(this.b, e.sq, p, e.date); this.b.restore(); }
      else this.chalk(this.b, n, { today: 1, ahead: .3, before: .2, open: .62 }[look], look === 'today');
    }
    const c = this.t; c.clearRect(0, 0, this.top.width, this.top.height); c.drawImage(this.base, 0, 0);
    this.threads(c, q, hide); return this.top;
  }
  /** the part of the quilt between two corners (in squares), drawn sharp at any size. `c` is already moved and scaled so one square is `px` wide. */
  sharp(c, q, x0, y0, x1, y1) {
    const p = this.px; for (let n = 1; n <= q.count; n++) { const e = q.days.get(n), [x, y] = CELLS[n - 1]; if (!e || x + 1.5 < x0 || y + 1.5 < y0 || x + .5 > x1 || y + .5 > y1) continue; c.save(); c.translate(...this.at(n)); drawSquare(c, e.sq, p, e.date); c.restore(); }
    this.threads(c, q, 0);
  }
  route(c, from, to, o = 0) {           // one line through the middle of each day, corners rounded
    const m = n => { const [x, y] = this.mid(n); return [x + o, y + o]; };
    c.beginPath(); c.moveTo(...m(from));
    for (let n = from + 1; n < to; n++) { const a = m(n), b = m(n + 1); c.bezierCurveTo(...a, ...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    if (to > from) c.lineTo(...m(to));
  }
  threads(c, q, hide) {
    const k = this.px / U, sewn = [...q.days.keys()].filter(n => n !== hide).sort((a, b) => a - b);
    c.lineJoin = 'round';
    const run = (from, to, o, col, w, dash, hi) => {
      c.setLineDash(dash.map(v => v * k)); c.lineCap = 'round';
      for (const [d, s, lw] of [[1.7 * k, 'rgba(0,0,0,.38)', w + 1], [0, col, w], [-.8 * k, hi, w * .28]]) { c.strokeStyle = s; c.lineWidth = lw * k; c.save(); c.translate(d, d); this.route(c, from, to, o * k); c.stroke(); c.restore(); }
      c.setLineDash([]);
    };
    (q.threads || []).forEach(({ from, to, starts, mends }, i) => {
      if (to < from) return; const o = i ? -13 : 13;
      c.globalAlpha = .8; run(from, to, o, INDIGO, 2.1, [7, 6.5], 'rgba(190,200,255,.6)'); c.globalAlpha = 1;
      if (starts) { const [x, y] = this.mid(from); c.fillStyle = INDIGO; c.beginPath(); c.arc(x + o * k, y + o * k, 4 * k, 0, 7); c.fill(); }
      for (const n of mends) if (n !== hide && n >= from && n <= to) { const [x, y] = this.mid(n); darn(c, x + o * k, y + o * k, k, rng('darn' + n)); }
    });
    if (sewn.length) {
      const first = sewn[0], last = sewn[sewn.length - 1], has = new Set(sewn);
      // Fine, faint stitches through sewn days so the cloth carries the color; long loose basting across days still in chalk.
      let a = first;
      while (a < last) {
        const both = has.has(a) && has.has(a + 1); let b = a + 1;
        while (b < last && (has.has(b) && has.has(b + 1)) === both) b++;
        c.globalAlpha = both ? .7 : .55;
        if (both) run(a, b, 0, RED, 2, [6, 14.3], 'rgba(255,133,120,.6)');
        else run(a, b, 0, RED, 2.4, [4, 17.3], 'rgba(255,133,120,.4)');
        c.globalAlpha = 1;
        a = b;
      }
      const [x, y] = this.mid(first);
      if (first === 1 || first === last) knot(c, x, y, k);
    }
    if (q.today >= 1 && q.today <= q.count && (!q.days.has(q.today) || q.today === hide) && !hide) {
      const [x, y] = this.at(q.today), p = this.px; c.fillStyle = 'rgba(255,246,220,.16)'; c.fillRect(x + p * .1, y + p * .1, p * .8, p * .8);
      // the needle waits in today's square, tied to the thread
      const nx = x + p * .42, ny = y + p * .66; c.lineCap = 'round';
      for (const [o, s, w] of [[1.6 * k, 'rgba(0,0,0,.35)', 4], [0, RED, 3]]) { c.strokeStyle = s; c.lineWidth = w * k; c.beginPath(); c.moveTo(nx + 6 * k + o, ny - 4 * k + o); c.bezierCurveTo(nx - p * .5 + o, ny + p * .1 + o, nx - p * .15 + o, ny + p * .36 + o, nx + p * .3 + o, ny + p * .12 + o); c.stroke(); }
      needle(c, nx, ny, -.66, k * 1.25);
    }
  }
}
