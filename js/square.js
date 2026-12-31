// The rules that turn a day's answers into a square. No drawing here, just data.
// Weather picks the fabrics, the feeling picks the block, what filled the day picks the prints.

export const FABRICS = {
  cream: '#f3ecd8', linen: '#e6d8bb', oatmeal: '#cdbb97', butter: '#f3dd96', marigold: '#e9b740',
  mustard: '#cf9a30', honey: '#c08a3e', clay: '#bd7f5c', rust: '#a8582f', brick: '#90402f',
  blush: '#ecc4bb', rose: '#cd8584', plum: '#765064', lilac: '#cbbcd0', frost: '#e2e9e6',
  ice: '#bfd5d7', sky: '#8fb4c2', denim: '#54758a', navy: '#34495e', teal: '#2f7f80',
  sea: '#62a59b', mint: '#bdd6bf', sage: '#a5b78e', fern: '#719b62', pine: '#3e6b55',
  olive: '#80854a', bark: '#6d4d3d', stone: '#a59c8a', slate: '#616d72', charcoal: '#363c41',
};
export const GOLD = '#e3b04a';

export const FEELINGS = [
  ['joyful', 'Joyful'], ['good', 'Good'], ['calm', 'Calm'], ['ordinary', 'Ordinary'],
  ['tired', 'Tired'], ['worried', 'Worried'], ['sad', 'Sad'], ['frustrated', 'Frustrated'],
];
export const FILLED = [
  ['work', 'Work', 'stripe'], ['family', 'Family', 'gingham'], ['friends', 'Friends', 'dots'],
  ['rest', 'Rest', 'plain'], ['outdoors', 'Outdoors', 'season'], ['making', 'Making something', 'crosses'],
  ['chores', 'Chores', 'windowpane'], ['travel', 'Getting around', 'chevron'],
  ['learning', 'Learning', 'pinstripe'], ['health', 'Health', 'diamonds'],
];
export const WEATHER = [
  ['clear', 'Clear'], ['partly', 'Some clouds'], ['cloudy', 'Cloudy'], ['fog', 'Fog'],
  ['rain', 'Rain'], ['storm', 'Storm'], ['snow', 'Snow'], ['wind', 'Windy'],
];
export const TEMPS = [
  ['freezing', 'Freezing'], ['cold', 'Cold'], ['mild', 'Mild'], ['warm', 'Warm'], ['hot', 'Hot'],
];
export const MILESTONES = [
  ['birthday', 'Birthday'], ['newjob', 'New job'], ['moving', 'Moving'],
  ['loss', 'Family loss'], ['sobriety', 'Sobriety'], ['custom', 'Something else'],
];
export const labelOf = (list, id) => (list.find(r => r[0] === id) || [])[1] || '';

// ---- dates and places in the quilt ----
export const parse = d => { const [y, m, n] = d.split('-').map(Number); return Date.UTC(y, m - 1, n); };
export const iso = t => new Date(t).toISOString().slice(0, 10);
export const addDays = (d, n) => iso(parse(d) + n * 864e5);
export const yearOf = d => +d.slice(0, 4);
export const daysIn = y => Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5);
export const dayNumber = d => Math.round((parse(d) - Date.UTC(yearOf(d), 0, 1)) / 864e5) + 1;
export const dateOf = (y, n) => iso(Date.UTC(y, 0, n));

export const CELLS = (() => {       // starts in the middle, winds outward, last days hang off the corner
  let x = 9, y = 9, d = 0, step = 1; const out = [[x, y]], dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  while (out.length < 366) {
    for (let k = 0; k < 2; k++, d++)
      for (let i = 0; i < step; i++) { x += dirs[d % 4][0]; y += dirs[d % 4][1]; out.push([x, y]); }
    step++;
  }
  return out.slice(0, 366);
})();

// ---- a small steady random source, so the same answers always make the same square ----
export function rng(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const tone = f => { const h = FABRICS[f]; return [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) / 255; };
const pick = (r, a) => a[Math.floor(r() * a.length)];

export function weatherKind(code, windMph = 0) {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (windMph >= 28) return 'wind';
  return code <= 1 ? 'clear' : code === 2 ? 'partly' : 'cloudy';
}
export const tempBand = f => f <= 34 ? 'freezing' : f <= 52 ? 'cold' : f <= 71 ? 'mild' : f <= 87 ? 'warm' : 'hot';
export const seasonOf = d => ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'][+d.slice(5, 7) - 1];

// [backgrounds, mains, accents]
const BY_TEMP = {
  freezing: [['frost', 'cream', 'ice'], ['ice', 'sky', 'lilac', 'frost'], ['denim', 'slate', 'navy', 'pine']],
  cold: [['cream', 'frost', 'linen'], ['sky', 'lilac', 'sage', 'ice'], ['denim', 'pine', 'plum', 'slate']],
  mild: [['cream', 'blush', 'mint'], ['sage', 'blush', 'mint', 'sea'], ['fern', 'rose', 'pine', 'sea']],
  warm: [['cream', 'butter', 'linen'], ['fern', 'sea', 'butter', 'marigold'], ['teal', 'pine', 'marigold', 'rose']],
  hot: [['butter', 'cream', 'linen'], ['marigold', 'mustard', 'sea', 'butter'], ['teal', 'rust', 'honey', 'teal']],
};
const FALL = {
  cold: [['linen', 'cream', 'oatmeal'], ['clay', 'olive', 'stone', 'honey'], ['bark', 'brick', 'rust', 'olive']],
  mild: [['cream', 'linen', 'butter'], ['honey', 'olive', 'mustard', 'clay'], ['rust', 'bark', 'pine', 'brick']],
  warm: [['cream', 'butter', 'linen'], ['mustard', 'marigold', 'olive', 'honey'], ['teal', 'rust', 'fern', 'pine']],
};
function palette(w, season) {
  const band = w?.temp || { winter: 'cold', spring: 'mild', summer: 'warm', fall: 'mild' }[season];
  const [g, m, a] = (season === 'fall' && FALL[band]) || BY_TEMP[band];
  switch (w?.kind) {
    case 'clear': return [g, m, a];
    case 'partly': return [[g[0], g[2], 'ice'], [m[0], m[1], 'sky'], a];
    case 'cloudy': return [['linen', 'oatmeal', g[0]], ['stone', m[0], m[1]], ['slate', a[0], a[1]]];
    case 'fog': return [['oatmeal', 'frost', 'linen'], ['stone', 'lilac', 'frost'], ['stone', 'sage', 'slate']];
    case 'rain': return [['ice', 'mint', g[0]], ['denim', 'sky', 'sea'], ['navy', 'teal', 'denim', a[0]]];
    case 'storm': return [['slate', 'sky', 'lilac'], ['navy', 'plum', 'denim'], ['marigold', 'butter', 'ice']];
    case 'snow': return [['frost', 'cream', 'frost'], ['ice', 'frost', 'sky'], ['pine', 'denim', 'brick', 'slate']];
    case 'wind': return [[g[0], 'oatmeal', g[1]], ['sea', m[0], 'sage'], [a[0], 'clay', a[1]]];
    default: return [['linen', 'cream'], ['oatmeal', m[0]], ['stone', a[0]]];   // weather not known
  }
}

const BLOCKS = {
  joyful: ['star', 'star', 'ohiostar'], good: ['pinwheel', 'friendship'], calm: ['diamond', 'stillwater'],
  ordinary: ['wholecloth', 'fourpatch', 'wholecloth'], tired: ['logcabin', 'lowhills'],
  worried: ['geese', 'zigzag'], sad: ['halflight', 'halflight', 'smallwindow'], frustrated: ['hourglass', 'brokendishes'],
};
const SPECIAL = {
  birthday: { block: 'candles', extra: ['rose', 'teal', 'marigold', 'rust'] },
  newjob: { block: 'risingpath', extra: ['teal', 'marigold', 'pine'] },
  moving: { block: 'house', extra: ['brick', 'teal', 'butter'] },
  loss: { block: 'mended', only: ['charcoal', 'slate'] },
  sobriety: { block: 'lantern', extra: ['navy', 'butter', 'denim'] },
  custom: { block: 'keepsake', extra: ['plum', 'butter', 'rose'] },
};

/** answers -> the square, as plain data that a real quilter could follow later */
export function makeSquare(e) {
  const season = seasonOf(e.date), w = e.weather || null;
  const c = rng(`${e.date}|${w?.kind || ''}|${w?.temp || ''}|cloth`), [G, M, A] = palette(w, season);
  const ground = pick(c, G);
  // keep enough contrast for the pattern to show; fog is allowed to stay soft
  const apart = (list, from, d) => { const far = list.filter(x => from.every(y => x !== y && Math.abs(tone(x) - tone(y)) >= d)); return far.length ? far : list.filter(x => !from.includes(x)); };
  const soft = w?.kind === 'fog' ? .06 : .13;
  const main = pick(c, apart(M, [ground], soft)), accent = pick(c, apart(A, [ground, main], soft));
  const b = rng(`${e.date}|${e.feeling}|block`);
  const kinds = (e.filled || []).map(id => (FILLED.find(f => f[0] === id) || [])[2]).filter(Boolean).sort();
  const p = rng(`${e.date}|${kinds.join()}|print`);
  const sp = SPECIAL[e.milestone?.kind];
  const sq = { block: pick(b, BLOCKS[e.feeling] || BLOCKS.ordinary), turn: Math.floor(b() * 4), fabrics: [ground, main, accent], season };
  if (sp) {
    sq.block = sp.block; sq.turn = 0;
    const light = ['cream', 'linen', 'butter', 'frost', 'ice', 'mint', 'blush'];
    const base = light.includes(ground) ? ground : 'cream';
    sq.fabrics = sp.only || [base, ...sp.extra.map(x => x === base ? 'cream' : x)];
  }
  // First print goes on the main fabric, the next on the background, the third on the accent.
  const slots = [1, 0, 2], prints = sq.fabrics.map(() => 'plain');
  if (!sp) kinds.slice(0, 3).forEach((k, i) => { prints[slots[i]] = k; });
  else if (!sp.only && kinds.length) prints[0] = kinds[0];
  sq.prints = prints;
  sq.scale = [0, 1, 2][Math.floor(p() * 3)];
  if (e.mend) sq.mend = true;
  return sq;
}

// ---- block shapes: only squares, triangles and strips, on a 0..1 square ----
const R = (x, y, w, h, f) => ({ f, p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const T = (f, ...p) => ({ f, p });
// two triangles in a square: `up` means the seam climbs left to right
const H = (x, y, s, up, a, b) => up
  ? [T(a, [x, y], [x + s, y], [x, y + s]), T(b, [x + s, y], [x + s, y + s], [x, y + s])]
  : [T(a, [x, y], [x + s, y], [x + s, y + s]), T(b, [x, y], [x + s, y + s], [x, y + s])];
const q = 1 / 4, t = 1 / 3;

export const SHAPES = {
  wholecloth: () => [R(0, 0, 1, 1, 1)],
  fourpatch: () => [R(0, 0, .5, .5, 1), R(.5, 0, .5, .5, 0), R(0, .5, .5, .5, 0), R(.5, .5, .5, .5, 1)],
  star: () => [
    ...[[0, 0], [.75, 0], [0, .75], [.75, .75]].map(([x, y]) => R(x, y, q, q, 0)), R(q, q, .5, .5, 1),
    T(2, [q, 0], [.5, q], [q, q]), T(0, [q, 0], [.75, 0], [.5, q]), T(2, [.75, 0], [.75, q], [.5, q]),
    T(2, [q, 1], [q, .75], [.5, .75]), T(0, [q, 1], [.5, .75], [.75, 1]), T(2, [.75, 1], [.5, .75], [.75, .75]),
    T(2, [0, q], [q, q], [q, .5]), T(0, [0, q], [q, .5], [0, .75]), T(2, [0, .75], [q, .5], [q, .75]),
    T(2, [1, q], [.75, .5], [.75, q]), T(0, [1, q], [1, .75], [.75, .5]), T(2, [1, .75], [.75, .75], [.75, .5]),
  ],
  ohiostar: () => {
    const o = [[0, 0], [2, 0], [0, 2], [2, 2]].map(([x, y]) => R(x * t, y * t, t, t, 0)); o.push(R(t, t, t, t, 1));
    for (const [x, y, v] of [[1, 0, 1], [1, 2, 1], [0, 1, 0], [2, 1, 0]]) {
      const X = x * t, Y = y * t, m = [X + t / 2, Y + t / 2], c = [[X, Y], [X + t, Y], [X + t, Y + t], [X, Y + t]];
      for (let i = 0; i < 4; i++) o.push(T((i % 2 === 0) === !!v ? 0 : 2, c[i], c[(i + 1) % 4], m));
    }
    return o;
  },
  pinwheel: () => [...H(0, 0, .5, 0, 1, 0), ...H(.5, 0, .5, 1, 0, 1).reverse(), ...H(0, .5, .5, 1, 1, 0), ...H(.5, .5, .5, 0, 0, 1)],
  friendship: () => [
    R(0, 0, t, t, 0), R(2 * t, 0, t, t, 0), R(0, 2 * t, t, t, 0), R(2 * t, 2 * t, t, t, 0), R(t, t, t, t, 1),
    ...H(t, 0, t, 0, 0, 1), ...H(2 * t, t, t, 1, 1, 0), ...H(t, 2 * t, t, 0, 1, 0), ...H(0, t, t, 1, 0, 1)],
  diamond: () => [T(1, [.5, 0], [1, .5], [.5, 1], [0, .5]), T(0, [0, 0], [.5, 0], [0, .5]), T(0, [.5, 0], [1, 0], [1, .5]),
    T(0, [1, .5], [1, 1], [.5, 1]), T(0, [0, .5], [.5, 1], [0, 1])],
  stillwater: () => [R(0, 0, 1, t, 0), R(0, t, 1, t, 1), R(0, 2 * t, 1, t, 0)],
  logcabin: () => [R(0, 0, .4, .4, 2), R(.4, 0, .3, .4, 0), R(0, .4, .7, .3, 1), R(.7, 0, .3, .7, 0), R(0, .7, 1, .3, 1)],
  lowhills: () => [R(0, 0, 1, .56, 0), R(0, .56, 1, .16, 2), R(0, .72, 1, .28, 1)],
  geese: () => [0, 1, 2].flatMap(i => [T(1, [0, (i + 1) * t], [.5, i * t], [1, (i + 1) * t]), T(0, [0, i * t], [.5, i * t], [0, (i + 1) * t]), T(0, [.5, i * t], [1, i * t], [1, (i + 1) * t])]),
  zigzag: () => [...H(0, 0, .5, 1, 0, 1), ...H(.5, 0, .5, 0, 0, 1), ...H(0, .5, .5, 1, 1, 2), ...H(.5, .5, .5, 0, 1, 2)],
  halflight: () => H(0, 0, 1, 1, 0, 2),
  smallwindow: () => [R(0, 0, 1, .32, 2), R(0, .68, 1, .32, 2), R(0, .32, .32, .36, 2), R(.68, .32, .32, .36, 2), R(.32, .32, .36, .36, 0)],
  hourglass: () => [T(0, [0, 0], [1, 0], [.5, .5]), T(2, [1, 0], [1, 1], [.5, .5]), T(0, [1, 1], [0, 1], [.5, .5]), T(2, [0, 1], [0, 0], [.5, .5])],
  brokendishes: () => [...H(0, 0, .5, 1, 0, 2), ...H(.5, 0, .5, 0, 1, 2), ...H(0, .5, .5, 0, 2, 1), ...H(.5, .5, .5, 1, 2, 0)],
  candles: () => {
    const o = [R(0, 0, 1, .16, 0), R(0, .78, 1, .22, 4)], xs = [[.16, 1], [.43, 2], [.7, 1]]; let at = 0;
    for (const [x, f] of xs) {
      o.push(R(at, .16, x - at, .62, 0), R(x, .42, .14, .36, f), T(3, [x + .07, .18], [x + .14, .42], [x, .42]),
        T(0, [x, .16], [x + .07, .18], [x, .42]), T(0, [x + .14, .16], [x + .14, .42], [x + .07, .18])); at = x + .14;
    }
    o.push(R(at, .16, 1 - at, .62, 0)); return o;
  },
  risingpath: () => [0, 1, 2].flatMap(i => {
    const f = [2, 1, 3][i], y = i * t;
    return [T(f, [0, y + t], [.5, y], [1, y + t]), T(0, [0, y], [.5, y], [0, y + t]), T(0, [.5, y], [1, y], [1, y + t])];
  }),
  house: () => [R(0, 0, 1, .14, 0), T(0, [0, .14], [.5, .14], [0, .5]), T(0, [.5, .14], [1, .14], [1, .5]), T(2, [.5, .14], [1, .5], [0, .5]),
    R(0, .5, .12, .5, 0), R(.88, .5, .12, .5, 0), R(.12, .5, .76, .5, 1), R(.24, .62, .18, .18, 3), R(.56, .62, .2, .38, 2)],
  mended: () => [R(0, 0, 1, 1, 0)],
  lantern: () => [R(0, 0, 1, 1, 1), T(3, [.5, .06], [.94, .5], [.5, .94], [.06, .5]), T(2, [.5, .24], [.76, .5], [.5, .76], [.24, .5])],
  keepsake: () => [R(0, 0, 1, 1, 1), R(.14, .14, .72, .72, 0), T(3, [.5, .14], [.86, .5], [.5, .86], [.14, .5]), R(.35, .35, .3, .3, 2)],
};
