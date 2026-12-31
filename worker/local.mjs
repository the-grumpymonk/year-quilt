// Runs the phone app and the family shelf on this computer, for testing before anything is online.
//   YQ_SYNC_DATA=<throwaway folder> YQ_SYNC_PORT=48100 node worker/local.mjs
// Same sync.js as the real thing; only the storage underneath is a small stand-in (SQLite files).
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { route, FamilyLogic, RegistryLogic } from './sync.js';

const WEB = new URL('../web', import.meta.url).pathname, DATA = process.env.YQ_SYNC_DATA, PORT = Number(process.env.YQ_SYNC_PORT || 48100);
if (!DATA) { console.error('Set YQ_SYNC_DATA to a throwaway folder first.'); process.exit(1); }
mkdirSync(DATA, { recursive: true });

function storage(file) {
  const db = new DatabaseSync(file); db.exec('PRAGMA journal_mode = WAL');
  return {
    sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows, one: () => { if (rows.length !== 1) throw new Error('expected one row'); return rows[0]; } }; } },
    transactionSync: fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}
const objects = Logic => { const all = new Map(); return { idFromName: n => n, get: n => { if (!all.has(n)) all.set(n, new Logic(storage(join(DATA, `${Logic.name}-${n}.sqlite`)))); return all.get(n); } }; };

// the same headers Cloudflare will add, read from the same file
const rules = []; for (const line of readFileSync(join(WEB, '_headers'), 'utf8').split('\n')) { if (!line.trim() || line.startsWith('#')) continue; if (/^\S/.test(line)) rules.push([line.trim(), []]); else { const i = line.indexOf(':'); rules.at(-1)[1].push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); } }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const ASSETS = { fetch: async request => {
  const path = decodeURIComponent(new URL(request.url).pathname), file = normalize(join(WEB, path === '/' ? 'index.html' : path));
  try { if (!file.startsWith(WEB + '/') || file.endsWith('_headers') || !statSync(file).isFile()) throw 0; } catch { return new Response('Not found', { status: 404 }); }
  const h = new Headers({ 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=0, must-revalidate' });
  for (const [where, list] of rules) if (where === path || (where.endsWith('*') && path.startsWith(where.slice(0, -1)))) for (const [k, v] of list) h.set(k, v);
  return new Response(readFileSync(file), { headers: h });
} };
const env = { ASSETS, FAMILY: objects(FamilyLogic), REGISTRY: objects(RegistryLogic), FAMILY_LIMIT: process.env.YQ_FAMILY_LIMIT || '10' };

createServer(async (q, r) => {
  try {
    const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > 2e6) { r.writeHead(413).end(); return; } parts.push(c); }
    const res = await route(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, body: parts.length ? Buffer.concat(parts) : undefined }), env);
    r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer()));
  } catch (e) { console.error(e); r.writeHead(500).end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`Test copy of the family quilt on http://127.0.0.1:${PORT}`));
