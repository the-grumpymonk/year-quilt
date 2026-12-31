// The quilt laid flat: drag to move, pinch or use the buttons to zoom, tap a square to open it.
import { CELLS } from './square.js';
import { MARGIN, W } from './draw.js';

export class Flat {
  constructor(canvas, onTap) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.onTap = onTap; this.at = null; this.sel = 0; this.touch = new Map(); this.pad = { top: 0, bottom: 0, left: 0, right: 0 };
    canvas.addEventListener('pointerdown', e => { if (e.button) return; canvas.setPointerCapture(e.pointerId); this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size === 1) this.tap = { x: e.clientX, y: e.clientY }; else this.tap = null; this.span = this.pinch(); });
    canvas.addEventListener('pointermove', e => {
      const old = this.touch.get(e.pointerId); if (!old) return; this.touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.touch.size > 1) { const p = this.pinch(); if (this.span) { this.move(p.x - this.span.x, p.y - this.span.y); this.zoom(p.d / this.span.d, p.x, p.y); } this.span = p; return; }
      if (this.tap && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 9) return; if (this.tap) { this.tap = null; this.move(e.clientX - old[0], e.clientY - old[1]); return; } this.move(e.clientX - old[0], e.clientY - old[1]);
    });
    const up = e => { if (!this.touch.delete(e.pointerId)) return; this.span = this.pinch(); if (e.type === 'pointerup' && this.tap) { const n = this.dayAt(this.tap.x, this.tap.y); if (n) this.onTap(n); } this.tap = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); }, { passive: false });
  }
  pinch() { const p = [...this.touch.values()]; if (p.length < 2) return null; const [[a, b], [c, d]] = p; return { x: (a + c) / 2, y: (b + d) / 2, d: Math.max(20, Math.hypot(a - c, b - d)) }; }
  size(w, h, k, pad) { this.w = w; this.h = h; this.k = k; this.pad = pad; this.cv.width = Math.round(w * k); this.cv.height = Math.round(h * k); this.at ? this.hold() : this.whole(); }
  show(sheet, q) { this.sheet = sheet; this.q = q; this.draw(); }
  fit() { return Math.min((this.w - this.pad.left - this.pad.right - 12) / W, (this.h - this.pad.top - this.pad.bottom - 8) / (W + 1)); }      // size of one square when it all fits
  whole() { const s = this.fit(); this.at = { s, x: this.pad.left + (this.w - this.pad.left - this.pad.right - W * s) / 2, y: this.pad.top + (this.h - this.pad.top - this.pad.bottom - (W + 1) * s) / 2 }; this.draw(); }
  hold() {                               // never lose the quilt off the edge
    const a = this.at, f = this.fit(); a.s = Math.max(f, Math.min(130, a.s)); const fitIn = (v, size, lo, hi) => size <= hi - lo ? lo + (hi - lo - size) / 2 : Math.min(lo, Math.max(hi - size, v));
    a.x = fitIn(a.x, W * a.s, this.pad.left + 6, this.w - this.pad.right - 6); a.y = fitIn(a.y, (W + 1) * a.s, this.pad.top + 4, this.h - this.pad.bottom - 4); this.draw();
  }
  move(dx, dy) { this.at.x += dx; this.at.y += dy; this.hold(); }
  zoom(f, x = this.w / 2, y = this.h / 2) { const a = this.at, s = Math.max(this.fit(), Math.min(130, a.s * f)), k = s / a.s; a.x = x - (x - a.x) * k; a.y = y - (y - a.y) * k; a.s = s; this.hold(); }
  dayAt(x, y) { const X = Math.floor((x - this.at.x) / this.at.s - MARGIN), Y = Math.floor((y - this.at.y) / this.at.s - MARGIN), n = CELLS.findIndex(([a, b]) => a === X && b === Y) + 1; return n <= (this.q?.count || 0) ? n : 0; }
  spot(n) { const [x, y] = CELLS[n - 1], { s } = this.at; return [this.at.x + (x + MARGIN + .5) * s, this.at.y + (y + MARGIN + .5) * s]; }
  reveal(n) { if (this.at.s < 40) this.zoom(56 / this.at.s); const [x, y] = this.spot(n), midX = (this.pad.left + this.w - this.pad.right) / 2, midY = (this.pad.top + this.h - this.pad.bottom) / 2; this.at.x += midX - x; this.at.y += midY - y; this.hold(); }
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(false); }); clearTimeout(this.later); this.later = setTimeout(() => this.paint(true), 160); }
  paint(sharp) {
    const { c, k, at, sheet, q } = this; if (!sheet || !at || this.cv.hidden) return; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, this.w, this.h); c.save(); c.translate(at.x, at.y); c.scale(at.s / sheet.px, at.s / sheet.px);
    c.save(); sheet.outline(c, q.count, 0); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14 * k; c.shadowOffsetY = 5 * k; c.fillStyle = '#333'; c.fill(); c.restore(); c.save(); sheet.outline(c, q.count, 0); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(sheet.top, 0, 0);
    if (sharp && at.s * k > sheet.px * 1.15) sheet.sharp(c, q, -at.x / at.s, -at.y / at.s, (this.w - at.x) / at.s, (this.h - at.y) / at.s);
    c.restore(); if (this.sel) { const [x, y] = sheet.at(this.sel), p = sheet.px, w = Math.max(p * .05, 2.5 * p / at.s); c.strokeStyle = 'rgba(20,20,20,.6)'; c.lineWidth = w * 1.9; c.strokeRect(x, y, p, p); c.strokeStyle = '#ffe9a8'; c.lineWidth = w; c.strokeRect(x, y, p, p); }
    c.restore();
  }
}
