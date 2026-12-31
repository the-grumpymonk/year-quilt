// A made-up year, so the finished quilt can be seen. None of this is ever saved.
import { rng, daysIn, dateOf, tempBand, seasonOf } from './square.js';

const NOTES = {
  joyful: ['Laughed until it hurt.', 'The whole table sang, badly.', 'Best afternoon in a long while.', 'Danced in the kitchen.'],
  good: ['Fixed the squeaky door at last.', 'Good soup, good company.', 'Found the book I thought was gone.', 'Long talk on the porch.', 'The tomatoes came in.'],
  calm: ['Slow morning, second cup.', 'Watched the light move across the floor.', 'Read by the window.', 'Quiet drive home.'],
  ordinary: ['Laundry and leftovers.', 'A regular day.', 'Errands, then home.', 'Nothing much, and that was fine.'],
  tired: ['Early to bed.', 'Long week.', 'Ran on coffee.'], worried: ['Waiting on a phone call.', 'Mind kept wandering back to it.'],
  sad: ['Missed them today.', 'Cried a little, felt better.'], frustrated: ['The printer won.', 'Said it wrong, will try again tomorrow.'],
};
export function sampleYear(year, two) {
  const r = rng('sample year 7'), days = new Map(), count = daysIn(year), f = Object.keys(NOTES);
  const special = {
    41: ['birthday', 'A made-up friend turned 40', 'joyful'], 83: ['newjob', 'First day at the garden shop', 'good'], 152: ['moving', 'Keys to the blue house', 'joyful'],
    201: ['loss', 'A made-up grandfather', 'sad'], 236: ['birthday', 'Cake in the backyard', 'joyful'], 264: ['sobriety', 'Two hundred days', 'calm'], 300: ['custom', 'Finished the long trail', 'joyful'],
  };
  const marks = { 24: ['hard', 'worried'], 100: ['remember', 'joyful'], 131: ['hard', 'frustrated'], 189: ['remember', 'good'], 222: ['remember', 'calm'], 283: ['hard', 'sad'], 341: ['remember', 'joyful'], 359: ['remember', 'joyful'] };
  const start = 65, slip = 178; let drift = 0, mood = 1.5, last = '';
  for (let n = 1; n <= count; n++) {
    const date = dateOf(year, n), s = seasonOf(date); drift = drift * .72 + (r() - .5) * 17;
    const high = Math.round(65 - 27 * Math.cos((n - 18) / 365 * 2 * Math.PI) + drift), roll = r(), wet = { winter: .2, spring: .34, summer: .24, fall: .2 }[s];
    let kind = roll < wet ? (high < 35 ? 'snow' : high > 64 && r() < .45 ? 'storm' : 'rain') : roll < wet + .05 ? 'fog' : roll < wet + .13 ? 'wind' : roll < wet + .32 ? 'cloudy' : roll < wet + .52 ? 'partly' : 'clear';
    mood = Math.max(-1.6, Math.min(3, mood * .8 + .34 + (r() - .5) * 2.5)); if (n > 201 && n < 213) mood = Math.min(mood, .2);
    let feeling = mood > 2.35 ? 'joyful' : mood > 1.75 ? 'good' : mood > 1.05 ? 'calm' : mood > -.05 ? 'ordinary' : f[4 + Math.floor(r() * 4)];
    if (feeling === last && r() < .35) feeling = f[1 + Math.floor(r() * 3)]; last = feeling;
    const dow = new Date(date + 'T12:00Z').getUTCDay(), pool = dow === 0 || dow === 6 ? ['family', 'friends', 'rest', 'outdoors', 'making', 'chores'] : ['work', 'work', 'family', 'learning', 'chores', 'travel', 'health'];
    const filled = [...new Set([pool[Math.floor(r() * pool.length)], ...(r() < .4 ? [pool[Math.floor(r() * pool.length)]] : [])])].sort();
    const e = { date, feeling, filled, note: r() < .45 ? NOTES[feeling][Math.floor(r() * NOTES[feeling].length)] : '', milestone: null, mark: null, mend: n === slip, weather: { kind, temp: tempBand(high), high, low: high - 12 - Math.floor(r() * 12), source: 'history' } };
    if (special[n]) { const [k, label, feel] = special[n]; e.milestone = { kind: k, label }; e.feeling = feel; e.note = ''; }
    if (n === slip) { e.feeling = 'tired'; e.note = 'A hard night. Called someone in the morning.'; }
    if (marks[n]) [e.mark, e.feeling] = marks[n];
    days.set(n, e);
  }
  let second = null; if (two) { second = new Map(); for (const [n, e] of days) if (r() < .72) second.set(e.date, { ...e, feeling: f[Math.floor(r() ** 1.5 * 8)], filled: [Object.values(e.filled)[0] === 'work' ? 'family' : 'rest'], note: '', milestone: null, mend: false, mark: n % 61 === 0 ? 'remember' : null }); }
  return { year, entries: days, second, sobriety: { start: dateOf(year, start), show: true } };
}
