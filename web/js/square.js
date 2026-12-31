// The rules that turn a day's answers into a square. No drawing here, just data.
//   temperature -> shade        weather -> pattern        an event -> a border
//   feeling -> accent color     what filled the day -> small prints
// makeSquare() also writes down WHY as it goes, so the explanation can never drift from the square.

export const FABRICS = {
  // shared by every palette
  'old gold': '#d8a33a', indigo: '#3d4f93',
  // Hearth
  cream: '#f2e9d5', 'fresh linen': '#fdf8ea', walnut: '#433a38',
  'dusty blue': '#8fabb8', 'sea glass': '#a6c0bb', sage: '#b4c29f', wheat: '#e0c68c', apricot: '#dfab80',
  marigold: '#e39a2d', fern: '#6f9a5c', teal: '#3f8587', oatmeal: '#c9b58f', stone: '#9a9284', plum: '#7d5b72', denim: '#506f8a', brick: '#a9553d',
  // Harbor
  sailcloth: '#eef0ea', foam: '#fbfcf8', midnight: '#26384a',
  'deep water': '#7f9db8', 'harbor blue': '#97b4c9', 'morning tide': '#aecbd2', 'beach glass': '#bdd3c4', 'warm sand': '#dccfa6',
  'buoy yellow': '#e5b33f', kelp: '#5f9178', lagoon: '#2f8594', driftwood: '#c2b49a', pebble: '#8f979b', mussel: '#6a5f86', cobalt: '#3f649b', coral: '#c96f58',
  // Orchard
  buttermilk: '#f4ecd6', blossom: '#fefaf0', bark: '#4a3b33',
  'wet leaf': '#93b0a2', 'young apple': '#aec497', pear: '#c9d093', honey: '#e5c67f', peach: '#e6ad8c',
  tangerine: '#e28a3c', 'apple green': '#7ba04a', juniper: '#417d6b', straw: '#cfbc84', mushroom: '#a3937f', damson: '#7a4f6c', slate: '#5b7482', cherry: '#ad4545',
  // Dusk
  'pale rose': '#f1e6e1', moonlight: '#fdf7f3', nightfall: '#39334c',
  'evening blue': '#969dc2', lavender: '#b0a7cc', mauve: '#c8adc4', 'dusty pink': '#ddb1af', 'last light': '#e8bd94',
  amber: '#e2983f', moss: '#80976b', 'peacock blue': '#417e95', biscuit: '#ccb3a0', smoke: '#938c9a', aubergine: '#6d4678', twilight: '#4f5d98', garnet: '#a34a5e',
  // Prairie
  oat: '#f0e6cf', 'bleached cotton': '#fcf7e8', saddle: '#46352a',
  'rain cloud': '#a0aaa4', 'dry sage': '#b7b699', 'tall grass': '#cfc08f', goldenrod: '#dfb473', clay: '#d29c74',
  sunflower: '#e2a32c', 'prairie green': '#7e8f4e', 'creek blue': '#4b8285', burlap: '#c5ad82', flint: '#95897a', thistle: '#86617a', 'work denim': '#55708a', rust: '#a7522f',
  // Berry
  snow: '#f1f1ec', 'new snow': '#fdfdfb', evergreen: '#273f3a',
  'winter sky': '#95a8b9', 'pale frost': '#b0c1c7', birch: '#cdcbbf', 'rose hip': '#dcb5ae', 'red currant': '#d1929a',
  clementine: '#e0963c', holly: '#4f8261', spruce: '#2f7472', parchment: '#cbbd9f', ash: '#949997', blackberry: '#6c466b', 'ice blue': '#4d7599', cranberry: '#a83a4c',
};
export const GOLD = '#e3b04a';

const FEEL = ['joyful', 'good', 'calm', 'ordinary', 'tired', 'worried', 'sad', 'frustrated'];
const pal = (name, says, ground, light, dark, shades, accents) => ({ name, says, ground, light, dark, shades, accents: Object.fromEntries(FEEL.map((f, i) => [f, accents[i]])) });
/** shades run from the coldest days to the hottest */
export const PALETTES = {
  hearth: pal('Hearth', 'Dusty blue through sage and wheat to apricot, on cream', 'cream', 'fresh linen', 'walnut', ['dusty blue', 'sea glass', 'sage', 'wheat', 'apricot'], ['marigold', 'fern', 'teal', 'oatmeal', 'stone', 'plum', 'denim', 'brick']),
  harbor: pal('Harbor', 'Deep water through beach glass to warm sand, on sailcloth', 'sailcloth', 'foam', 'midnight', ['deep water', 'harbor blue', 'morning tide', 'beach glass', 'warm sand'], ['buoy yellow', 'kelp', 'lagoon', 'driftwood', 'pebble', 'mussel', 'cobalt', 'coral']),
  orchard: pal('Orchard', 'Leaf and apple greens through honey to peach, on buttermilk', 'buttermilk', 'blossom', 'bark', ['wet leaf', 'young apple', 'pear', 'honey', 'peach'], ['tangerine', 'apple green', 'juniper', 'straw', 'mushroom', 'damson', 'slate', 'cherry']),
  dusk: pal('Dusk', 'Evening blue through mauve and rose to the last light, on pale rose', 'pale rose', 'moonlight', 'nightfall', ['evening blue', 'lavender', 'mauve', 'dusty pink', 'last light'], ['amber', 'moss', 'peacock blue', 'biscuit', 'smoke', 'aubergine', 'twilight', 'garnet']),
  prairie: pal('Prairie', 'Rain cloud through tall grass to clay, on oat', 'oat', 'bleached cotton', 'saddle', ['rain cloud', 'dry sage', 'tall grass', 'goldenrod', 'clay'], ['sunflower', 'prairie green', 'creek blue', 'burlap', 'flint', 'thistle', 'work denim', 'rust']),
  berry: pal('Winter Berry', 'Winter sky through birch to red currant, on snow', 'snow', 'new snow', 'evergreen', ['winter sky', 'pale frost', 'birch', 'rose hip', 'red currant'], ['clementine', 'holly', 'spruce', 'parchment', 'ash', 'blackberry', 'ice blue', 'cranberry']),
};
export const FIRST_PALETTE = 'hearth';
export const paletteOf = id => PALETTES[id] || PALETTES[FIRST_PALETTE];
// Every shade also comes in a deep version, kept for days that stand out.
for (const p of Object.values(PALETTES)) for (const s of p.shades) {
  const v = [1, 3, 5].map(i => parseInt(FABRICS[s].slice(i, i + 2), 16)), gray = v[0] * .3 + v[1] * .59 + v[2] * .11;
  FABRICS['deep ' + s] = '#' + v.map(x => Math.round(Math.max(0, Math.min(255, (gray + (x - gray) * 1.75) * .72))).toString(16).padStart(2, '0')).join('');
}

export const FEELINGS = [
  ['joyful', 'Joyful'], ['good', 'Good'], ['calm', 'Calm'], ['ordinary', 'Ordinary'],
  ['tired', 'Tired'], ['worried', 'Worried'], ['sad', 'Sad'], ['frustrated', 'Frustrated'],
];
export const FILLED = [     // [id, label, print, how the print is described]
  ['work', 'Work', 'stripe', 'small stripes'], ['family', 'Family', 'gingham', 'small gingham checks'], ['friends', 'Friends', 'dots', 'small dots'],
  ['rest', 'Rest', 'sprig', 'tiny scattered stitches'], ['outdoors', 'Outdoors', 'season', ''], ['making', 'Making something', 'crosses', 'small crosses'],
  ['chores', 'Chores', 'windowpane', 'thin windowpane lines'], ['travel', 'Getting around', 'chevron', 'small chevrons'],
  ['learning', 'Learning', 'pinstripe', 'pinstripes'], ['health', 'Health', 'diamonds', 'small diamonds'],
];
const SEASON_PRINT = { winter: 'small snowflakes', spring: 'small blossoms', summer: 'small suns', fall: 'small leaves' };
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
export const MARKS = [['remember', 'A day to remember'], ['hard', 'A hard day']];
export const labelOf = (list, id) => (list.find(r => r[0] === id) || [])[1] || '';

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

// ---- weather -> pattern ----
const PATTERN = {
  clear: ['star', 'an eight-pointed star'], partly: ['diamond', 'a diamond set in a square'], cloudy: ['strips', 'broad, even strips, like a bank of cloud'],
  fog: ['window', 'a soft window in a wide frame'], rain: ['slant', 'slanted strips'], storm: ['zigzag', 'a zigzag'],
  snow: ['snowball', 'a snowball, with its corners cut'], wind: ['pinwheel', 'a turning pinwheel'],
};
const NO_WEATHER = ['fourpatch', 'a plain four-patch'];

const an = name => (/^[aeiou]/.test(name) ? 'an ' : 'a ') + name;

// ---- an event -> a border. Each kind is pieced its own way. ----
// `cloth` names the part of the palette each strip or piece comes from.
export const BORDER = {
  birthday: { width: .14, cloth: ['joyful', 'light'], says: ([a, b]) => `a striped border of ${a} and ${b}, like candles` },
  newjob: { width: .14, cloth: ['=old gold', 'dark'], says: ([a, b]) => `${an(a)} border with ${b} corners` },
  moving: { width: .15, cloth: ['dark', 'light', 'joyful'], says: ([a, b]) => `a border of little ${a} rooftops on ${b}` },
  loss: { width: .17, cloth: ['dark'], says: ([a]) => `a wide, quiet border of ${a}` },
  sobriety: { width: .15, cloth: ['=indigo', 'light'], says: ([a, b]) => `${an(a)} border with a strip of ${b} inside, like lamplight` },
  custom: { width: 1 / 7, cloth: ['worried', 'light'], says: ([a, b]) => `a checkerboard border of ${a} and ${b}` },
  remember: { width: .13, cloth: ['frustrated', '=old gold'], says: ([a, b]) => `${an(a)} border with ${b} corners` },
  hard: { width: .11, cloth: ['dark'], says: ([a]) => `a plain border of ${a}` },
  mended: { width: .11, cloth: ['calm', 'dark'], says: ([a, b]) => `${an(a)} border with ${b} corners` },
};
const QUIET = new Set(['loss', 'hard', 'mended']);         // these sit on a dark background; the rest on a bright one

export const eventOf = e => e.milestone?.kind || e.mark || (e.mend ? 'mended' : null);
export const standsOut = e => !!eventOf(e);
const NTH = ['the coolest', 'the second coolest', 'the middle one', 'the second warmest', 'the warmest'];

/** answers + palette -> the square, as plain data that a real quilter could follow later */
export function makeSquare(e, paletteId = FIRST_PALETTE) {
  const P = paletteOf(paletteId), w = e.weather || null, season = seasonOf(e.date), why = [], r = rng(`${e.date}|turn`);
  const event = eventOf(e), quiet = e.mark ? e.mark === 'hard' : QUIET.has(event);

  const band = w ? TEMPS.findIndex(t => t[0] === w.temp) : 2, shade = (event && !quiet ? 'deep ' : '') + P.shades[band];
  why.push({ of: 'temp', label: !w ? 'Temperature not noted' : w.high === undefined ? labelOf(TEMPS, w.temp) : `High of ${w.high} degrees`, does: `${shade}, ${NTH[band]} of this palette's five shades`, swatch: { fabric: shade } });

  const [block, words] = PATTERN[w?.kind] || NO_WEATHER, turn = Math.floor(r() * 4), scale = Math.floor(r() * 3);
  why.push({ of: 'weather', label: w ? labelOf(WEATHER, w.kind) : 'Weather not noted', does: words, swatch: { block } });

  const accent = P.accents[e.feeling] || P.accents.ordinary;
  why.push({ of: 'feeling', label: `Felt ${labelOf(FEELINGS, e.feeling).toLowerCase()}`, does: `${accent} for the accent`, swatch: { fabric: accent } });

  const ground = !event ? P.ground : quiet ? P.dark : P.light, fabrics = [ground, shade, accent], prints = ['plain', 'plain', 'plain'];
  // First print goes on the shade, the next on the background, the third on the accent.
  (e.filled || []).map(id => FILLED.find(f => f[0] === id)).filter(Boolean).slice(0, 3).forEach(([, label, print, says], i) => {
    const slot = [1, 0, 2][i]; prints[slot] = print;
    why.push({ of: 'filled', label, does: `${says || SEASON_PRINT[season]} printed on the ${fabrics[slot]}`, swatch: { fabric: fabrics[slot], print } });
  });

  const sq = { palette: PALETTES[paletteId] ? paletteId : FIRST_PALETTE, block, turn, scale, season, fabrics, prints, why };
  if (event) {
    const b = BORDER[event], cloth = b.cloth.map(c => c[0] === '=' ? c.slice(1) : P[c] || P.accents[c]);
    sq.border = { kind: event, width: b.width, fabrics: cloth };
    const label = e.milestone ? labelOf(MILESTONES, event) : e.mark ? labelOf(MARKS, event) : 'A mend in the thread';
    why.push({ of: 'event', label, does: b.says(cloth), swatch: { border: sq.border } });
    if (event === 'loss' || e.mend) { sq.mend = true; why.push({ of: 'mend', label: event === 'loss' ? 'Remembering' : event === 'mended' ? 'It goes on' : 'A mend in the thread', does: 'gold stitching that holds the square together', swatch: { fabric: 'old gold' } }); }
    if (e.milestone && e.mark) why.push({ of: 'mark', label: labelOf(MARKS, e.mark), does: quiet ? 'the dark background' : 'the bright background and deep shade', swatch: { fabric: ground } });
    else why.push({ of: 'ground', label: quiet ? 'Set apart, quietly' : 'Because it stands out', does: quiet ? `${an(ground)} background instead of the everyday ${P.ground}` : `a brighter background, ${ground}, and the deep version of the shade`, swatch: { fabric: ground } });
  } else why.push({ of: 'ground', label: 'An everyday square', does: `${ground} behind it, like every other everyday square`, swatch: { fabric: ground } });
  return sq;
}

/** One day of the quilt. `parts` is one or two people's answers: [{ id, name, me, e }], always in the same order on every phone. */
export function makeDay(date, parts, paletteId) {
  const day = { date, parts };
  if (parts.length < 2) { day.sq = makeSquare(parts[0].e, paletteId); return day; }
  // Both halves are cut from the same day's weather. The first person who noted it decides.
  const from = parts.find(p => p.e.weather) || parts[0], weather = from.e.weather || null, two = parts.slice(0, 2);
  day.weatherFrom = from; day.sq = { halves: two.map(p => makeSquare({ ...p.e, weather }, paletteId)) };
  return day;
}
/** everything that decides how a day is drawn, as text, so it is only repainted when it changes */
export const lookOf = sq => JSON.stringify(sq.halves ? sq.halves.map(lookOf) : [sq.fabrics, sq.block, sq.turn, sq.scale, sq.prints, sq.border, sq.mend]);

// ---- block shapes: only squares, triangles and strips, on a 0..1 square ----
// 0 is the background, 1 the shade (most of the cloth), 2 the accent (a small piece)
const R = (x, y, w, h, f) => ({ f, p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const T = (f, ...p) => ({ f, p });
const H = (x, y, s, up, a, b) => up          // two triangles in a square: `up` means the seam climbs left to right
  ? [T(a, [x, y], [x + s, y], [x, y + s]), T(b, [x + s, y], [x + s, y + s], [x, y + s])]
  : [T(a, [x, y], [x + s, y], [x + s, y + s]), T(b, [x, y], [x + s, y + s], [x, y + s])];
const q = 1 / 4;

export const SHAPES = {
  fourpatch: () => [R(0, 0, .5, .5, 1), R(.5, 0, .5, .5, 0), R(0, .5, .5, .5, 0), R(.5, .5, .5, .5, 1), R(.38, .38, .24, .24, 2)],
  star: () => [
    ...[[0, 0], [.75, 0], [0, .75], [.75, .75]].map(([x, y]) => R(x, y, q, q, 0)), R(q, q, .5, .5, 1), T(2, [.5, .3], [.7, .5], [.5, .7], [.3, .5]),
    T(1, [q, 0], [.5, q], [q, q]), T(0, [q, 0], [.75, 0], [.5, q]), T(1, [.75, 0], [.75, q], [.5, q]),
    T(1, [q, 1], [q, .75], [.5, .75]), T(0, [q, 1], [.5, .75], [.75, 1]), T(1, [.75, 1], [.5, .75], [.75, .75]),
    T(1, [0, q], [q, q], [q, .5]), T(0, [0, q], [q, .5], [0, .75]), T(1, [0, .75], [q, .5], [q, .75]),
    T(1, [1, q], [.75, .5], [.75, q]), T(0, [1, q], [1, .75], [.75, .5]), T(1, [1, .75], [.75, .75], [.75, .5]),
  ],
  diamond: () => [T(0, [0, 0], [.5, 0], [0, .5]), T(0, [.5, 0], [1, 0], [1, .5]), T(0, [1, .5], [1, 1], [.5, 1]), T(0, [0, .5], [.5, 1], [0, 1]),
    T(1, [.5, 0], [1, .5], [.5, 1], [0, .5]), R(.36, .36, .28, .28, 2)],
  strips: () => [R(0, 0, 1, .26, 1), R(0, .26, 1, .16, 0), R(0, .42, 1, .13, 2), R(0, .55, 1, .16, 0), R(0, .71, 1, .29, 1)],
  window: () => [R(0, 0, 1, .27, 1), R(0, .73, 1, .27, 1), R(0, .27, .27, .46, 1), R(.73, .27, .27, .46, 1), R(.27, .27, .46, .3, 0), R(.27, .57, .46, .16, 2)],
  slant: () => [T(1, [0, 0], [.42, 0], [0, .42]), T(0, [.42, 0], [.72, 0], [0, .72], [0, .42]), T(1, [.72, 0], [.92, 0], [0, .92], [0, .72]), T(2, [.92, 0], [1, 0], [1, .12], [.12, 1], [0, 1], [0, .92]),
    T(1, [1, .12], [1, .34], [.34, 1], [.12, 1]), T(0, [1, .34], [1, .62], [.62, 1], [.34, 1]), T(1, [1, .62], [1, 1], [.62, 1])],
  zigzag: () => {
    const band = (y, h, f) => [[0, 0], [q, 1], [.5, 0], [.75, 1]].map(([x, d]) => { const a = y + (d ? 0 : .2), b = y + (d ? .2 : 0); return T(f, [x, a], [x + q, b], [x + q, b + h], [x, a + h]); });
    return [R(0, 0, 1, 1, 0), ...band(-.08, .24, 1), ...band(.3, .12, 2), ...band(.56, .3, 1)];
  },
  snowball: () => [R(0, 0, 1, 1, 1), T(0, [0, 0], [.3, 0], [0, .3]), T(0, [.7, 0], [1, 0], [1, .3]), T(0, [1, .7], [1, 1], [.7, 1]), T(0, [0, .7], [.3, 1], [0, 1]), R(.37, .37, .26, .26, 2)],
  pinwheel: () => [...H(0, 0, .5, 0, 1, 0), ...H(.5, 0, .5, 1, 0, 1).reverse(), ...H(0, .5, .5, 1, 1, 0), ...H(.5, .5, .5, 0, 0, 1), T(2, [.5, .36], [.64, .5], [.5, .64], [.36, .5])],
};

/** border pieces around the edge, `w` wide */
export function borderShapes({ kind, width: w }) {
  const i = 1 - w, turns = p => [0, 1, 2, 3].map(k => p.map(([x, y]) => { for (let n = 0; n < k; n++) [x, y] = [1 - y, x]; return [x, y]; }));
  const around = (f, p) => turns(p).map(p => ({ f, p })), sides = f => around(f, [[w, 0], [i, 0], [i, w], [w, w]]), corners = f => around(f, [[0, 0], [w, 0], [w, w], [0, w]]);
  switch (kind) {
    case 'birthday': { const n = 9, s = (1 - 2 * w) / n; return [...corners(0), ...Array.from({ length: n }, (_, k) => around((k + 1) % 2, [[w + k * s, 0], [w + (k + 1) * s, 0], [w + (k + 1) * s, w], [w + k * s, w]])).flat()]; }
    case 'moving': { const n = 4, s = (1 - 2 * w) / n; return [...corners(2), ...sides(1), ...Array.from({ length: n }, (_, k) => around(0, [[w + (k + .5) * s, 0], [w + (k + 1) * s, w], [w + k * s, w]])).flat()]; }
    case 'custom': { const o = []; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (!x || !y || x === 6 || y === 6) o.push(R(x * w, y * w, w, w, (x + y) % 2)); return o; }
    case 'sobriety': { const a = w * .66; return [...around(0, [[0, 0], [1 - a, 0], [1 - a, a], [0, a]]), ...around(1, [[a, a], [1 - w, a], [1 - w, w], [a, w]])]; }
    case 'newjob': case 'remember': case 'mended': return [...sides(0), ...corners(1)];
    default: return [...sides(0), ...corners(0)];
  }
}
