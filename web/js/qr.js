// Makes the square barcode for an invite, on the phone itself, so the invite is never sent to a website to be drawn.
// Byte text, medium error correction, sizes 1 to 10 (up to 213 characters).
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, [1, 16], [1, 28], [1, 44], [2, 32], [2, 43], [4, 27], [4, 31], [2, 38, 2], [3, 36, 2], [4, 43, 1]];
const ALIGN = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 285; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function check(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const next = Array(g.length + 1).fill(0); g.forEach((c, k) => { next[k] ^= c; next[k + 1] ^= mul(c, EXP[i]); }); g = next; }
  const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let k = 0; k <= n; k++) r[i + k] ^= mul(g[k], f); } return r.slice(data.length);
}
const bch = (v, g, n) => { let d = v << n; const top = x => 31 - Math.clz32(x); while (d && top(d) >= n) d ^= g << (top(d) - n); return (v << n) | d; };

/** text -> rows of true (dark) and false */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], room = v => { const [a, k, b = 0] = BLOCKS[v]; return a * k + b * (k + 1); };
  let v = 1; while (v <= 10 && room(v) < bytes.length + (v > 9 ? 3 : 2)) v++; if (v > 10) throw new Error('too long');
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }; put(4, 4); put(bytes.length, v > 9 ? 16 : 8); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, room(v) * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 236; data.length < room(v); p ^= 253) data.push(p);
  const [a, k, b = 0] = BLOCKS[v], parts = []; for (let i = 0, at = 0; i < a + b; i++) { const n = k + (i >= a ? 1 : 0); parts.push(data.slice(at, at + n)); at += n; }
  const sums = parts.map(p => check(p, EC[v])), out = []; for (let i = 0; i <= k; i++) for (const p of parts) if (i < p.length) out.push(p[i]); for (let i = 0; i < EC[v]; i++) for (const s of sums) out.push(s[i]);
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(null)), set = (y, x, d) => { if (y >= 0 && x >= 0 && y < n && x < n) m[y][x] = d; };
  for (const [Y, X] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const r = Math.max(Math.abs(y - 3), Math.abs(x - 3)); set(Y + y, X + x, r !== 2 && r < 4); }
  for (const y of ALIGN[v]) for (const x of ALIGN[v]) if (m[y][x] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) m[y + i][x + j] = Math.max(Math.abs(i), Math.abs(j)) !== 1;
  for (let i = 8; i < n - 8; i++) { m[6][i] = i % 2 === 0; m[i][6] = i % 2 === 0; }
  const format = mask => { const f = bch(mask, 0x537, 10) ^ 0x5412, bit = i => !!((f >> i) & 1); for (let i = 0; i < 15; i++) { set(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, bit(i)); set(8, i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i, bit(i)); } set(n - 8, 8, true); };
  format(0); if (v > 6) { const f = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const d = !!((f >> i) & 1), y = Math.floor(i / 3), x = n - 11 + i % 3; set(y, x, d); set(x, y, d); } }
  const free = m.map(r => r.map(c => c === null)), stream = out.flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => (b >> i) & 1)); let i = 0, up = true;
  for (let x = n - 1; x > 0; x -= 2, up = !up) { if (x === 6) x--; for (let s = 0; s < n; s++) { const y = up ? n - 1 - s : s; for (const c of [x, x - 1]) if (free[y][c]) m[y][c] = !!stream[i++]; } }
  const MASKS = [(y, x) => (y + x) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2, (y, x) => (y * x) % 2 + (y * x) % 3, (y, x) => ((y * x) % 2 + (y * x) % 3) % 2, (y, x) => ((y + x) % 2 + (y * x) % 3) % 2];
  const plain = m.map(r => [...r]), use = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) m[y][x] = free[y][x] ? plain[y][x] !== (MASKS[k](y, x) === 0) : m[y][x]; format(k); };
  const ugly = () => { let s = 0, dark = 0; for (let y = 0; y < n; y++) for (const at of [x => m[y][x], x => m[x][y]]) for (let x = 0, run = 0; x < n; x++) { run = x && at(x) === at(x - 1) ? run + 1 : 1; if (run === 5) s += 3; else if (run > 5) s++; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { use(k); const u = ugly(); if (u < low) { low = u; best = k; } } use(best); return m;
}
