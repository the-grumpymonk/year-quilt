// The shared shelf for family quilts. It keeps scrambled records and hands them back; it cannot read them.
// The same code runs at Cloudflare (index.js) and on this computer for testing (local.mjs).
//
//   POST /sync/v1/f/<family>/create               start a family shelf
//   GET  /sync/v1/f/<family>/pull?since=<number>  everything newer than a number
//   POST /sync/v1/f/<family>/push                 { items: [{ id, base, body }] }; `base` is the revision the phone last saw
//   POST /sync/v1/f/<family>/close                { seq } ; used when an invite is replaced
//
// Every request needs "Authorization: Bearer <family token>". Only a hash of the token is kept here.

const LIMIT = { body: 12000, items: 50, request: 700_000, records: 20_000, page: 200 };
const HEX32 = /^[0-9a-f]{32}$/, TOKEN = /^Bearer ([A-Za-z0-9_-]{43})$/, BODY = /^[A-Za-z0-9_-]+$/;
const reply = (code, data) => new Response(JSON.stringify(data), { status: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
class No extends Error { constructor(code, why, more) { super(why); this.code = code; this.more = more; } }
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function readJson(request) {
  const text = await request.text(); if (text.length > LIMIT.request) throw new No(413, 'too big');
  try { const v = JSON.parse(text || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch { /* falls through */ }
  throw new No(400, 'unreadable');
}

/** First stop for every request. */
export async function route(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/sync/v1/ping') return reply(200, { app: 'year-quilt-sync', v: 1 });
  const m = url.pathname.match(/^\/sync\/v1\/f\/([^/]+)\/(create|pull|push|close)$/);
  if (!m) return url.pathname.startsWith('/sync/') ? reply(404, { error: 'nothing here' }) : env.ASSETS.fetch(request);
  const [, family, action] = m, origin = request.headers.get('Origin');
  if (origin !== null && origin !== url.origin) return reply(403, { error: 'not from here' });
  if (request.method !== (action === 'pull' ? 'GET' : 'POST')) return reply(405, { error: 'wrong method' });
  if (!HEX32.test(family)) return reply(400, { error: 'bad family' });
  if (!TOKEN.test(request.headers.get('Authorization') || '')) return reply(401, { error: 'no token' });
  if (Number(request.headers.get('Content-Length') || 0) > LIMIT.request) return reply(413, { error: 'too big' });
  const shelf = env.FAMILY.get(env.FAMILY.idFromName(family)), list = env.REGISTRY.get(env.REGISTRY.idFromName('all'));
  const tell = what => list.fetch(new Request(`${url.origin}/${what}/${family}?most=${Number(env.FAMILY_LIMIT) || 10}`, { method: 'POST' }));
  if (action === 'create') { const r = await tell('claim'); if (!r.ok) return r; }
  const r = await shelf.fetch(request);
  if (action === 'close' ? r.ok : action === 'create' && r.status === 410) await tell('release');
  return r;
}

/** Counts how many families this address looks after, so strangers can't fill it up. */
export class RegistryLogic {
  constructor(storage) { this.storage = storage; this.sql = storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS family (id TEXT PRIMARY KEY)'); }
  async fetch(request) {
    const url = new URL(request.url), [, what, id] = url.pathname.split('/');
    if (what === 'release') { this.sql.exec('DELETE FROM family WHERE id = ?', id); return reply(200, { ok: true }); }
    return this.storage.transactionSync(() => {
      if (this.sql.exec('SELECT id FROM family WHERE id = ?', id).toArray().length) return reply(200, { ok: true });
      if (this.sql.exec('SELECT COUNT(*) AS n FROM family').one().n >= Number(url.searchParams.get('most'))) return reply(507, { error: 'full' });
      this.sql.exec('INSERT INTO family (id) VALUES (?)', id); return reply(200, { ok: true });
    });
  }
}

/** One family's shelf. */
export class FamilyLogic {
  constructor(storage) { this.storage = storage; this.sql = storage.sql; }
  meta() { try { return Object.fromEntries(this.sql.exec('SELECT k, v FROM meta').toArray().map(r => [r.k, r.v])); } catch { return null; } }      // no table: nobody started this one
  async fetch(request) {
    try {
      const url = new URL(request.url), action = url.pathname.split('/').pop(), token = await hash(request.headers.get('Authorization').match(TOKEN)[1]);
      const body = action === 'pull' ? null : await readJson(request);
      // From here on nothing waits, so two phones can never get tangled up in each other.
      return this.storage.transactionSync(() => {
        const meta = this.meta();
        if (action === 'create') return this.create(meta, token);
        if (!meta) throw new No(404, 'unknown');
        if (meta.token !== token) throw new No(403, 'wrong token');
        if (meta.closed) throw new No(410, 'closed');
        if (action === 'pull') return this.pull(Number(meta.seq), Number(url.searchParams.get('since') || 0));
        return action === 'push' ? this.push(Number(meta.seq), body) : this.close(Number(meta.seq), body);
      });
    } catch (e) { if (e instanceof No) return reply(e.code, { error: e.message, ...e.more }); throw e; }
  }
  create(meta, token) {
    if (meta) { if (meta.token !== token) throw new No(403, 'wrong token'); if (meta.closed) throw new No(410, 'closed'); return reply(200, { seq: Number(meta.seq) }); }
    this.sql.exec('CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)'); this.sql.exec('CREATE TABLE rec (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, body TEXT NOT NULL)'); this.sql.exec('CREATE INDEX rec_rev ON rec (rev)');
    this.sql.exec("INSERT INTO meta (k, v) VALUES ('token', ?), ('seq', '0')", token); return reply(201, { seq: 0 });
  }
  pull(seq, since) {
    if (!Number.isSafeInteger(since) || since < 0) throw new No(400, 'bad number');
    const records = this.sql.exec('SELECT id, rev, body FROM rec WHERE rev > ? ORDER BY rev LIMIT ?', since, LIMIT.page).toArray().map(r => ({ id: r.id, rev: r.rev, body: r.body }));
    return reply(200, { seq, records, more: records.length === LIMIT.page });
  }
  push(seq, { items }) {
    if (!Array.isArray(items) || !items.length || items.length > LIMIT.items) throw new No(400, 'bad list');
    for (const i of items) if (!i || !HEX32.test(i.id) || !Number.isSafeInteger(i.base) || i.base < 0 || typeof i.body !== 'string' || i.body.length > LIMIT.body || i.body.length < 40 || !BODY.test(i.body)) throw new No(400, 'bad record');
    let count = this.sql.exec('SELECT COUNT(*) AS n FROM rec').one().n; const results = [];
    for (const { id, base, body } of items) {
      const [now] = this.sql.exec('SELECT id, rev, body FROM rec WHERE id = ?', id).toArray();
      // Someone saved this one since the phone last looked: change nothing and show the phone what is here.
      if ((now?.rev || 0) !== base) { results.push({ id, conflict: now ? { id, rev: now.rev, body: now.body } : null }); continue; }
      if (!now && ++count > LIMIT.records) throw new No(507, 'full');
      this.sql.exec('INSERT INTO rec (id, rev, body) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, body = excluded.body', id, ++seq, body);
      results.push({ id, rev: seq });
    }
    this.sql.exec("UPDATE meta SET v = ? WHERE k = 'seq'", String(seq)); return reply(200, { seq, results });
  }
  close(seq, body) {
    if (body.seq !== seq) throw new No(409, 'changed', { seq });
    this.sql.exec('DELETE FROM rec'); this.sql.exec("INSERT INTO meta (k, v) VALUES ('closed', '1')"); return reply(200, { ok: true });
  }
}
