// The list of daily readings, and which day gets which.
import assert from 'node:assert/strict';
import { READINGS, readingOn } from '../web/js/readings.js';
const ok = m => console.log('  ok  ' + m), n = READINGS.length, day = i => new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10);
try {
  assert.equal(n, 104); assert.equal(new Set(READINGS.map(r => r[0])).size, n); assert.equal(new Set(READINGS.map(r => r[2])).size, n); assert.equal(new Set(READINGS.map(r => r[3])).size, n);
  for (const [ref, code, words, ask] of READINGS) { const m = code.match(/^[0-9A-Z]{3}\.\d+\.(\d+)(?:-(\d+))?$/); assert.ok(m, code); assert.ok(!m[2] || (m[2] - m[1] > 0 && m[2] - m[1] < 4), ref); assert.ok(ref.endsWith(code.split('.').slice(1).join(':')), ref); assert.ok(words.length > 20 && !/\s{2}|¶|</.test(words), ref); assert.ok(/\?$/.test(ask) && ask.length <= 70 && !/\b(should|must|why don|fail)/i.test(ask), ask); }
  ok(`${n} readings, none twice, each 1 to 4 verses with one short question`);
  for (const from of [0, 31, 500, 1191]) assert.equal(new Set(Array.from({ length: n }, (_, i) => readingOn(day(from + i)).ref)).size, n); assert.equal(readingOn(day(31)).ref, READINGS[0][0]); assert.deepEqual(readingOn(day(40)), readingOn(day(40))); assert.equal(readingOn(day(5)).ref, readingOn(day(5 + n)).ref); ok('the same date always gives the same reading, and none repeats until all are used, across years too');
  const at = r => READINGS.findIndex(x => x[0] === r); for (const [a, b] of [['Mark 12:30-31', 'Matthew 22:37-39'], ['Luke 6:31', 'Matthew 7:12']]) assert.ok(Math.abs(at(a) - at(b)) > 7, a + ' and ' + b); let runs = 0; READINGS.forEach((r, i) => { if (i && r[1].slice(0, 3) === READINGS[i - 1][1].slice(0, 3)) runs++; }); assert.ok(runs < 4, runs + ' neighbors from one book'); ok('well mixed, and passages that say the same thing are more than a week apart');
  assert.equal(readingOn('2027-05-05', 'Psalm 23:1-3').ref, 'Psalm 23:1-3'); assert.equal(readingOn('2027-01-01').link, 'https://www.bible.com/bible/206/PSA.23.1-3'); ok('written words stay with their own reading; the Bible app link has the right shape');
} catch (e) { console.log('  FAILED ' + e.stack); process.exitCode = 1; }
