// Writes the list of files the phone keeps for offline use into web/sw.js, with a version made from their contents.
// Run after changing anything in web/:  node tools/stamp.mjs     (tests/pwa.mjs complains if it was forgotten)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const web = new URL('../web/', import.meta.url).pathname, files = readdirSync(web, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => (f.parentPath + '/' + f.name).replace(/\/+/g, '/').slice(web.length)).filter(f => !['sw.js', '_headers'].includes(f)).sort();
const sum = createHash('sha256'); for (const f of files) sum.update(f).update(readFileSync(web + f)); const id = sum.digest('hex').slice(0, 12), old = readFileSync(web + 'sw.js', 'utf8');
const now = old.replace(/const VERSION = .*;/, `const VERSION = '${id}';`).replace(/const FILES = .*;/, `const FILES = ${JSON.stringify(files.map(f => f === 'index.html' ? './' : f))};`);
if (process.argv[2] === '--check') { if (now !== old) { console.log('  FAILED the offline list is out of date: run node tools/stamp.mjs'); process.exit(1); } console.log('  ok  the offline list matches the app'); } else writeFileSync(web + 'sw.js', now);
