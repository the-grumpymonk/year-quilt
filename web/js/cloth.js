// The cloth itself: a net of points held together by threads that refuse to stretch.
// Units: one square of the quilt is 1. x goes right, y goes up, z comes toward you.
import { W, tabWidth } from './draw.js';

const STEP = 1 / 480, COLS = W * 2 + 1, ROWS = (W + 1) * 2 + 1, G = .5;
export const CLIPS = 7;             // clips on the rod

export class Cloth {
  constructor(count) {
    this.count = count; this.cols = COLS; this.rows = ROWS;
    const N = COLS * ROWS, tab = tabWidth(count) * 2;
    this.on = new Uint8Array(N); this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.o = new Float32Array(N * 3);
    this.w = new Float32Array(N); this.n = new Float32Array(N * 3);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.on[r * COLS + c] = r <= W * 2 || c <= tab ? 1 : 0;
    this.build(); this.reset(); this.grab = null; this.time = 0; this.quiet = 0; this.still = 0; this.awake = true; this.acc = 0; this.breeze = 0; this.nap = 14;         // seconds left alone before it is simply still
  }
  build() {
    const links = [], tris = [], id = (r, c) => r * COLS + c, ok = (r, c) => r >= 0 && c >= 0 && r < ROWS && c < COLS && this.on[id(r, c)];
    const add = (r, c, r2, c2, k) => { if (ok(r, c) && ok(r2, c2)) links.push([id(r, c), id(r2, c2), Math.hypot(r - r2, c - c2) * G, k]); };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!ok(r, c)) continue;
      add(r, c, r, c + 1, 1); add(r, c, r + 1, c, 1); add(r, c, r + 1, c + 1, .3); add(r, c + 1, r + 1, c, .3);
      add(r, c, r, c + 3, .045); add(r, c, r + 3, c, .045);          // keeps a quilt from creasing like silk
      if (ok(r + 1, c) && ok(r, c + 1) && ok(r + 1, c + 1)) tris.push(id(r, c), id(r + 1, c), id(r, c + 1), id(r, c + 1), id(r + 1, c), id(r + 1, c + 1));
    }
    this.la = Uint16Array.from(links, l => l[0]); this.lb = Uint16Array.from(links, l => l[1]); this.ll = Float32Array.from(links, l => l[2]); this.lk = Float32Array.from(links, l => l[3]);
    this.tris = Uint16Array.from(tris);
    const uv = new Float32Array(COLS * ROWS * 2);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { uv[(r * COLS + c) * 2] = c / (COLS - 1); uv[(r * COLS + c) * 2 + 1] = r / (ROWS - 1); }
    this.uv = uv;
  }
  reset() {
    const gather = .972;                                              // clips sit a little close, so soft folds form
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c, x = (c * G - W / 2) * gather, u = c / (COLS - 1) * (CLIPS - 1), fold = Math.sin(u * Math.PI) ** 2;
      this.p[i * 3] = x; this.p[i * 3 + 1] = -r * G; this.p[i * 3 + 2] = fold * .55 * (.75 + .25 * Math.sin(u * 2.1 + 1)) * (1 - .3 * r / ROWS);
      this.w[i] = this.on[i] ? 1 : 0;
    }
    for (let k = 0; k < CLIPS; k++) for (const d of [0, 1]) {
      const c = Math.min(COLS - 1, Math.max(0, Math.round(k / (CLIPS - 1) * (COLS - 1)) + (k === CLIPS - 1 ? -d : d)));
      this.w[c] = 0; this.p[c * 3 + 2] = 0;
    }
    this.v.fill(0);
  }
  wake() { this.awake = true; this.still = 0; this.quiet = 0; }
  settle(seconds) { for (let i = 0, n = seconds / STEP; i < n; i++) this.step(5); this.v.fill(0); this.rest = this.p.slice(); }
  gust(power) { this.breeze = power; this.wake(); }
  push(x, y, r, fx, fy, fz) {                                          // a puff of air at a spot
    const { p, v, w } = this;
    for (let i = 0; i < w.length; i++) if (w[i]) { const dx = p[i * 3] - x, dy = p[i * 3 + 1] - y, d = (dx * dx + dy * dy) / (r * r); if (d < 4) { const k = Math.exp(-d * 1.5); v[i * 3] += fx * k; v[i * 3 + 1] += fy * k; v[i * 3 + 2] += fz * k; } }
    this.wake();
  }
  take(i) { const { p } = this; this.grab = { i, w: this.w[i], x: p[i * 3], y: p[i * 3 + 1], z: p[i * 3 + 2], sx: p[i * 3], sy: p[i * 3 + 1], sz: p[i * 3 + 2] }; this.w[i] = 0; this.wake(); }
  pull(x, y) {
    const g = this.grab; if (!g) return;
    let dx = x - g.sx, dy = y - g.sy; const d = Math.hypot(dx, dy), most = 7.5, k = d > .01 ? most * Math.tanh(d / most) / d : 1;   // it gives, but only so far
    dx *= k; dy *= k; g.x = g.sx + dx; g.y = g.sy + dy; g.z = g.sz + Math.min(3.4, Math.hypot(dx, dy) * .55); this.wake();
  }
  drop() { const g = this.grab; if (!g) return; this.w[g.i] = g.w; this.grab = null; this.wake(); }
  step(damp) {
    const { p, o, v, w, la, lb, ll, lk, grab } = this, dt = STEP, N = w.length, keep = Math.exp(-damp * dt), keepZ = Math.exp(-(damp + .5) * dt), t = this.time += dt, b = this.breeze, home = this.rest && !grab ? Math.min(6, Math.max(0, this.quiet - .8) * 2.5) * dt : 0, h = this.rest;
    if (grab) {
      const i = grab.i * 3, e = 1 - Math.exp(-14 * dt), m = 40 * dt;   // follow the hand, but never teleport
      const to = [grab.x, grab.y, grab.z]; for (let a = 0; a < 3; a++) p[i + a] += Math.max(-m, Math.min(m, (to[a] - p[i + a]) * e));
    }
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      if (!w[i]) { o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; continue; }
      v[j] *= keep; v[j + 1] = v[j + 1] * keep - 22 * dt; v[j + 2] *= keepZ;
      if (b > .001) { const x = p[j], y = p[j + 1]; v[j + 2] += b * dt * (Math.sin(t * 1.9 - x * .33 + y * .12) + .55 * Math.sin(t * 3.1 - x * .7 - y * .35)) * (.25 - y * .05); v[j] += b * dt * .3 * Math.sin(t * 1.3 + y * .1); }
      if (home) { v[j] += (h[j] - p[j]) * home; v[j + 1] += (h[j + 1] - p[j + 1]) * home; v[j + 2] += (h[j + 2] - p[j + 2]) * home; }   // the folds remember how they hung
      o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2];
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (p[j + 2] < -.75) p[j + 2] = -.75;                           // the wall
    }
    for (let q = 0, M = la.length; q < M; q++) {
      const k = q, a = la[k], c = lb[k], s = w[a] + w[c]; if (!s) continue;
      const i = a * 3, j = c * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const f = (d - ll[k]) / d * lk[k] / s, A = f * w[a], C = f * w[c];
      p[i] += dx * A; p[i + 1] += dy * A; p[i + 2] += dz * A; p[j] -= dx * C; p[j + 1] -= dy * C; p[j + 2] -= dz * C;
    }
    for (let j = 0, i = 0; i < N; i++, j += 3) if (w[i]) { v[j] = (p[j] - o[j]) / dt; v[j + 1] = (p[j + 1] - o[j + 1]) / dt; v[j + 2] = (p[j + 2] - o[j + 2]) / dt; }
  }
  /** move on by `dt` seconds. Returns false once the cloth has come to rest. */
  advance(dt, passed = dt) {              // `passed` is real time, so a slow phone doesn't sway for longer than a fast one
    if (!this.awake) return false;
    this.acc = Math.min(this.acc + dt, 1 / 20);
    this.quiet = this.grab ? 0 : this.quiet + passed; this.breeze *= Math.exp(-dt * .55);
    const damp = .9 + Math.min(7, Math.max(0, this.quiet - 2) * .9);  // the longer it's left alone, the calmer it gets
    while (this.acc >= STEP) { this.step(damp); this.acc -= STEP; }
    let sum = 0; const v = this.v; for (let j = 0; j < v.length; j++) sum += v[j] * v[j];
    this.motion = Math.sqrt(sum / this.w.length); this.still = this.motion < .05 && !this.grab ? this.still + dt : 0;
    if (this.still > .4 || (this.quiet > this.nap && !this.grab)) { this.awake = false; v.fill(0); }
    return this.awake;
  }
  normals() {
    const { p, n, on } = this;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c; if (!on[i]) continue;
      const L = c > 0 && on[i - 1] ? i - 1 : i, R = c < COLS - 1 && on[i + 1] ? i + 1 : i, T = r > 0 && on[i - COLS] ? i - COLS : i, B = r < ROWS - 1 && on[i + COLS] ? i + COLS : i;
      const ax = p[R * 3] - p[L * 3], ay = p[R * 3 + 1] - p[L * 3 + 1], az = p[R * 3 + 2] - p[L * 3 + 2], bx = p[T * 3] - p[B * 3], by = p[T * 3 + 1] - p[B * 3 + 1], bz = p[T * 3 + 2] - p[B * 3 + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l;
    }
    return n;
  }
  /** where the four corners of a flat-quilt spot (in squares from the top left) are right now */
  spot(x, y) {
    const c = Math.min(COLS - 2, Math.floor(x / G)), r = Math.min(ROWS - 2, Math.floor(y / G)), u = x / G - c, v = y / G - r, i = r * COLS + c, p = this.p, out = [];
    for (let a = 0; a < 3; a++) out.push((p[i * 3 + a] * (1 - u) + p[(i + 1) * 3 + a] * u) * (1 - v) + (p[(i + COLS) * 3 + a] * (1 - u) + p[(i + COLS + 1) * 3 + a] * u) * v);
    return out;
  }
}
