// Keeps one family's quilt the same on every phone. No screens here, so it can be tested on its own.
//
// Each person has one record per day, and only that person's phones write it, so two people never overwrite each other.
// Nothing is queued: the phone compares what it has with what the family has and sends the difference. That way a
// phone that was off for weeks, a lost reply or a restored backup all sort themselves out the same way.
import { FEELINGS, FILLED, WEATHER, TEMPS, MILESTONES, MARKS, PALETTES, daysIn } from './square.js';
import { openBox, newSecret, newId } from './box.js';

const has = (list, v) => list.some(r => r[0] === v), words = (v, n) => typeof v === 'string' ? v.split(/\s+/).join(' ').trim().slice(0, n) : '', num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
export const isDate = d => { const m = typeof d === 'string' && d.match(/^(\d{4})-(\d\d)-(\d\d)$/); if (!m) return false; const t = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === m[2] - 1 && t.getUTCDate() === +m[3] && !!daysIn(+m[1]); };
const flat = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);

/** Only what we know how to draw gets through, whether it came from another phone or a file. Null if it isn't a day. */
export function cleanEntry(e) {
  if (!e || typeof e !== 'object' || !has(FEELINGS, e.feeling)) return null;
  const o = { feeling: e.feeling, filled: Array.isArray(e.filled) ? [...new Set(e.filled.filter(x => has(FILLED, x)))].sort().slice(0, 3) : [] }, w = e.weather, m = e.milestone;
  if (w && has(WEATHER, w.kind) && has(TEMPS, w.temp)) { o.weather = { kind: w.kind, temp: w.temp, source: ['live', 'history'].includes(w.source) ? w.source : 'hand' }; for (const k of ['high', 'low']) if (num(w[k], -150, 150)) o.weather[k] = Math.round(w[k]); }
  if (words(e.note, 400)) o.note = words(e.note, 400);
  if (m && has(MILESTONES, m.kind)) o.milestone = { kind: m.kind, label: words(m.label, 80) };
  if (has(MARKS, e.mark)) o.mark = e.mark;
  if (e.mend === true) o.mend = true; else if (e.held === true) o.held = true;
  return o;
}
/** What the family may see of a day. Anything kept back is simply absent, exactly as if it was never written. */
export function forFamily(e) {
  if (!e || e.solo) return null;
  const s = e.share || {}, o = { feeling: e.feeling, filled: e.filled, weather: e.weather, mark: s.event === false ? null : e.mark }, sober = e.milestone?.kind === 'sobriety';
  if (s.note === true) o.note = e.note;
  if (sober ? s.sobriety === true : s.event !== false) o.milestone = e.milestone;
  if (s.sobriety === true) { o.mend = e.mend; o.held = e.held; }
  return cleanEntry(o);
}

/** What someone wrote about a daily reading. It has its own place, apart from the squares, so it can never change one. */
export function cleanReading(r) {
  if (!r || typeof r !== 'object') return null; const o = { ref: words(r.ref, 40), note: words(r.note, 600) }; if (r.read === true) o.read = true; if (r.share === true) o.share = true; return o;
}
/** What the family may see of it: nothing at all, unless the person chose to share those words. Whether it was read is never shared. */
export const thoughtForFamily = r => r?.share === true && words(r.note, 600) ? { ref: words(r.ref, 40), note: words(r.note, 600) } : null;

export class Trouble extends Error { constructor(kind, text) { super(text); this.kind = kind; } }
const SAY = {
  offline: "The family quilt can't be reached right now. Your squares are safe on this phone and will be shared later.",
  closed: 'This invite was replaced, so it no longer opens the family quilt. Ask for the new one.',
  unknown: "That invite doesn't match a family quilt here. Check that the whole link was copied.",
  full: 'This address already looks after as many family quilts as it is set up for.',
  wrong: "The family quilt didn't accept that. Nothing was changed.",
};
const trouble = k => new Trouble(k, SAY[k]);

/**
 * state: { days: {date: entry}, readings: {date: {ref, note, read, share, changed, pub}}, gone: {date: when}, settings: {palette, paletteAt}, sobriety, person: {id, name, joined, at}, family: {secret, seq, closed, next}, shared: {key: record} }
 * keep(what...): saves parts of the state: 'base', ['day', date], ['rec', key], 'all'
 */
export class Family {
  constructor(state, keep, { fetch: f = (...a) => fetch(...a), now = () => Date.now(), base = '' } = {}) { this.s = state; state.readings ||= {}; this.keep = keep; this.fetch = f; this.now = now; this.base = base; this.names = new Map(); }
  get on() { return !!this.s.family; }
  /** later than anything seen so far, even if a clock is wrong */
  time() { let t = this.now(); for (const r of Object.values(this.s.shared)) if (r.c >= t) t = r.c + 1; return t; }
  async box() { const k = this.s.family.secret; if (this.boxFor !== k) { this.b = await openBox(k); this.boxFor = k; this.names.clear(); } return this.b; }
  async nameOf(key) { let n = this.names.get(key); if (!n) this.names.set(key, n = await (await this.box()).name(key)); return n; }

  async ask(action, data, box) {
    box ||= await this.box(); let r;
    try { r = await this.fetch(`${this.base}sync/v1/f/${box.family}/${action}`, { method: data === undefined ? 'GET' : 'POST', cache: 'no-store', headers: { Authorization: 'Bearer ' + box.token, ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: data === undefined ? undefined : JSON.stringify(data) }); }
    catch { throw trouble('offline'); }
    const j = await r.json().catch(() => null);
    if (r.ok && j) return j;
    if (r.status === 409) return { changed: true };
    throw trouble({ 404: 'unknown', 403: 'unknown', 410: 'closed', 507: 'full' }[r.status] || (r.status >= 500 || r.status === 429 || !j ? 'offline' : 'wrong'));
  }

  // ---- records: { t: 'day', p: person, d: date, c: when, e } | { t: 'thought', p, d, c, e: { ref, note } } | { t: 'person', p, n: name, j: joined, c, left, thread } | { t: 'quilt', c, palette }
  keyOf(r) { return r.t === 'day' || r.t === 'thought' ? `${r.t}|${r.p}|${r.d}` : r.t === 'person' ? `person|${r.p}` : 'quilt'; }
  tidy(r) {
    if (!r || typeof r !== 'object' || !Number.isSafeInteger(r.c)) return null; const p = /^[0-9a-f]{16}$/.test(r.p);
    if (r.t === 'day' && p && isDate(r.d)) { const e = r.e === null ? null : cleanEntry(r.e); return e || r.e === null ? { t: 'day', p: r.p, d: r.d, c: r.c, e } : null; }
    if (r.t === 'thought' && p && isDate(r.d)) { const e = r.e === null ? null : thoughtForFamily({ ...r.e, share: true }); return e || r.e === null ? { t: 'thought', p: r.p, d: r.d, c: r.c, e } : null; }
    if (r.t === 'person' && p && Number.isSafeInteger(r.j)) return { t: 'person', p: r.p, n: words(r.n, 30) || 'Someone', j: r.j, c: r.c, ...(r.left ? { left: true } : {}), ...(r.thread && isDate(r.thread.start) ? { thread: { start: r.thread.start } } : {}) };
    return r.t === 'quilt' && PALETTES[r.palette] ? { t: 'quilt', c: r.c, palette: r.palette } : null;
  }
  async take(rec) {                     // a record from the shelf -> what this phone knows
    let r = null; const box = await this.box(); try { r = this.tidy(await box.open(rec.id, rec.body)); } catch { /* damaged or not ours */ }
    if (!r) return null; const key = this.keyOf(r); if (await this.nameOf(key) !== rec.id) return null;
    const old = this.s.shared[key]; if (old && !old.rev && old.c > r.c) old.on = rec.rev; else this.s.shared[key] = { ...r, rev: rec.rev };      // rev 0: known here, not on the shelf yet
    this.keep(['rec', key]); return key;
  }
  mine(date) { return `day|${this.s.person.id}|${date}`; }
  stamp(e) { return e.pub ?? e.changed; }

  /** Another phone of the same person was newer: bring that here, keeping anything private that only this phone has. */
  settle() {
    const { s } = this, me = s.person; let moved = false;
    const q = s.shared.quilt; if (q && q.c > (s.settings.paletteAt || 0)) { s.settings.palette = q.palette; s.settings.paletteAt = q.c; moved = true; }
    const who = s.shared['person|' + me.id]; if (who && who.c > me.at) { me.name = who.n; me.joined = who.j; me.at = who.c; moved = true; }
    if (moved) this.keep('base');
    for (const r of Object.values(s.shared)) {
      if (r.t === 'thought' && r.p === me.id) { this.settleThought(r); continue; }
      if (r.t !== 'day' || r.p !== me.id) continue; const e = s.days[r.d];
      if (!e) { if (r.e && !(s.gone[r.d] >= r.c)) { const { note, ...rest } = r.e; s.days[r.d] = { date: r.d, note: note || '', milestone: null, mark: null, mend: false, weather: null, ...rest, share: { ...(note ? { note: true } : {}), ...(rest.mend || rest.held || rest.milestone?.kind === 'sobriety' ? { sobriety: true } : {}) }, sewn: r.c, changed: r.c, pub: r.c }; delete s.gone[r.d]; this.keep(['day', r.d], 'base'); } continue; }
      const now = forFamily(e); if (r.c <= this.stamp(e) || flat(now) === flat(r.e)) continue;
      if (!r.e) { e.solo = true; e.pub = r.c; } else {
        const keepBack = {}; for (const k of ['note', 'milestone', 'mark', 'mend', 'held']) if (e[k] && !now?.[k] && !r.e[k]) keepBack[k] = e[k];
        const { solo, ...old } = e; s.days[r.d] = { ...old, note: '', milestone: null, mark: null, mend: false, held: undefined, ...r.e, ...keepBack, share: { ...e.share, ...(r.e.note ? { note: true } : {}) }, pub: r.c, changed: Math.max(e.changed, r.c) };
      }
      this.keep(['day', r.d]);
    }
  }
  settleThought(r) {
    const { s } = this, e = s.readings[r.d], now = thoughtForFamily(e); if (e ? r.c <= (e.pub || 0) || flat(now) === flat(r.e) : !r.e) return;
    if (!r.e) { e.share = false; e.pub = r.c; }
    else if (e?.note && !now && e.note !== r.e.note) return;          // different private words on this phone are never written over
    else s.readings[r.d] = { ...e, ...r.e, share: true, changed: Math.max(e?.changed || 0, r.c), pub: r.c };
    this.keep('base');
  }
  /** everything the family should have that it doesn't have yet */
  wants() {
    const { s } = this, me = s.person, out = [], add = r => out.push({ key: this.keyOf(r), r });
    for (const [key, r] of Object.entries(s.shared)) if (!r.rev) { const { rev, on, ...rest } = r; out.push({ key, r: rest }); }         // a new shelf, or one that lost things
    const known = k => s.shared[k]?.rev ? s.shared[k] : null;
    for (const [d, e] of Object.entries(s.days)) { const now = forFamily(e), k = known(this.mine(d)); if (k ? flat(k.e) !== flat(now) && (k.c < this.stamp(e) || (k.c === this.stamp(e) && flat(now) > flat(k.e))) : now) add({ t: 'day', p: me.id, d, c: this.stamp(e), e: now }); }
    for (const [d, r] of Object.entries(s.readings)) { const now = thoughtForFamily(r), k = known(`thought|${me.id}|${d}`), c = r.pub || r.changed; if (k ? flat(k.e) !== flat(now) && (k.c < c || (k.c === c && flat(now) > flat(k.e))) && (now || r.pub) : now) add({ t: 'thought', p: me.id, d, c, e: now }); }
    for (const [d, c] of Object.entries(s.gone)) { const k = known(this.mine(d)); if (k?.e && k.c < c) add({ t: 'day', p: me.id, d, c, e: null }); }
    const p = this.tidy({ t: 'person', p: me.id, n: me.name, j: me.joined, c: me.at, left: me.left, thread: s.sobriety?.share && s.sobriety.show !== false ? { start: s.sobriety.start } : null }), kp = known('person|' + me.id);
    if (!kp || kp.c < p.c) add(p);
    const kq = known('quilt'); if (s.settings.paletteAt && (!kq || kq.c < s.settings.paletteAt)) add({ t: 'quilt', c: s.settings.paletteAt, palette: s.settings.palette });
    return [...new Map(out.map(o => [o.key, o])).values()];
  }
  async pull() {
    const f = this.s.family; let j, news = 0;
    do {
      j = await this.ask('pull?since=' + f.seq);
      if (j.seq < f.seq) { for (const r of Object.values(this.s.shared)) r.rev = 0; f.seq = 0; this.keep('all'); j = { more: true }; continue; }      // the shelf was put back from an older copy
      for (const r of j.records) { if (await this.take(r)) news++; f.seq = Math.max(f.seq, r.rev); }
      if (!j.more) f.seq = Math.max(f.seq, j.seq); this.keep('base');
    } while (j.more);
    return news;
  }
  /** one full round: fetch, compare, send. Returns true if anything on this phone changed. */
  sync() { return this.queued ||= this.alone(() => { this.queued = null; return this.round(); }); }
  /** one thing at a time, in order */
  alone(work) { const p = (this.tail || Promise.resolve()).then(work, work); this.tail = p.catch(() => {}); return p; }
  async round() {
    const f = this.s.family; if (!f || f.closed) return false; let news = 0;
    try {
      for (let go = 0; go < 6; go++) {
        try { news += await this.pull(); }
        catch (e) { if (e.kind !== 'unknown') throw e; await this.ask('create', {}); for (const r of Object.values(this.s.shared)) r.rev = 0; f.seq = 0; this.keep('all'); }      // the shelf vanished: put everything back
        this.settle(); const list = this.wants(); if (!list.length) break; let clash = false;
        for (let i = 0; i < list.length; i += 50) {
          const part = list.slice(i, i + 50), items = []; for (const { key, r } of part) { const id = await this.nameOf(key); items.push({ id, base: this.s.shared[key]?.on || this.s.shared[key]?.rev || 0, body: await (await this.box()).seal(id, r) }); }
          const { results } = await this.ask('push', { items });
          for (const [k, x] of results.entries()) { const { key, r } = part[k]; if (x.rev) this.s.shared[key] = { ...r, rev: x.rev }; else { clash = true; news++; const mine = this.s.shared[key]; if (x.conflict) await this.take(x.conflict); else if (mine) { mine.rev = 0; delete mine.on; } } this.keep(['rec', key]); }
        }
        if (!clash) { this.settle(); break; }
      }
      f.last = this.now(); this.keep('base'); return news > 0;
    } catch (e) {
      if (e.kind === 'closed') { if (f.next) { await this.moveIn(f.next); return true; } f.closed = true; this.keep('base'); }
      throw e;
    }
  }

  // ---- starting, joining, leaving, replacing
  enter(secret, name, id, bring) {
    const t = this.time(), old = this.s.person; this.s.shared = {}; this.s.family = { secret, seq: 0 };
    this.s.person = { id: id || old?.id || newId(), name: words(name, 30) || 'Me', joined: !id && old?.joined || t, at: t };
    for (const e of Object.values(this.s.days)) if (!bring) e.solo ||= 'earlier'; else if (e.solo === 'earlier') delete e.solo;      // `true` means the person chose to keep that day back
    if (!bring) for (const r of Object.values(this.s.readings)) if (r.share) { r.share = false; r.pub = t; }
    this.keep('all');
  }
  start(name, bring) { return this.alone(() => this.#start(name, bring)); }
  async #start(name, bring) {
    const secret = newSecret(), box = await openBox(secret); await this.ask('create', {}, box);
    this.enter(secret, name, null, bring); this.s.settings.paletteAt ||= this.time(); this.keep('base'); await this.round();
  }
  /** look at a family quilt before joining: who is in it */
  async peek(secret) {
    const probe = new Family({ days: {}, gone: {}, settings: {}, person: { id: newId(), name: '', joined: 0, at: 0 }, family: { secret, seq: 0 }, shared: {} }, () => {}, { fetch: this.fetch, now: this.now, base: this.base });
    await probe.pull(); return probe.people().filter(p => !p.left);
  }
  join(secret, name, id, bring) { return this.alone(() => this.#join(secret, name, id, bring)); }
  async #join(secret, name, id, bring) {
    const known = await this.peek(secret), old = this.s.person;
    const back = id || (old && known.some(p => p.id === old.id) ? old.id : null); if (!back && known.length >= 2) throw new Trouble('two', 'This quilt already has two people. If one of them is you, choose your name.');
    this.enter(secret, name || known.find(p => p.id === back)?.name, back, bring);
    if (!back) this.s.person.joined = Math.max(this.s.person.joined, ...known.map(p => p.joined + 1)); else { const k = known.find(p => p.id === back); this.s.person.joined = k.joined; if (!this.s.sobriety && k.thread) this.s.sobriety = { start: k.thread.start, show: true, share: true }; this.keep('base'); }
    await this.round();
  }
  leave(takeOut) { return this.alone(() => this.#leave(takeOut)); }
  async #leave(takeOut) {
    const f = this.s.family; if (!f.closed) {
      await this.round(); const t = this.time(); this.s.person.left = true; this.s.person.at = t;
      if (takeOut) for (const r of Object.values(this.s.shared)) if ((r.t === 'day' || r.t === 'thought') && r.p === this.s.person.id && r.e) { r.c = t; r.e = null; r.push = true; }
      const items = []; for (const [key, r] of Object.entries(this.s.shared)) if (r.push) { const { push, rev, ...rest } = r, id = await this.nameOf(key); items.push({ id, base: rev, body: await (await this.box()).seal(id, rest) }); }
      for (let i = 0; i < items.length; i += 50) await this.ask('push', { items: items.slice(i, i + 50) });
      const key = 'person|' + this.s.person.id, id = await this.nameOf(key), { n, j, p } = this.s.shared[key]; await this.ask('push', { items: [{ id, base: this.s.shared[key].rev, body: await (await this.box()).seal(id, { t: 'person', p, n, j, c: t, left: true }) }] });
    }
    const t = this.time(); this.s.family = null; this.s.shared = {}; delete this.s.person.left; if (takeOut) { for (const e of Object.values(this.s.days)) e.pub = t; for (const r of Object.values(this.s.readings)) if (r.share) r.pub = t; } this.keep('all');
  }
  /** Makes a new invite. Everything moves to a new shelf under a new lock, then the old shelf is emptied. */
  replace() { return this.alone(() => this.#replace()); }
  async #replace() {
    await this.round(); const f = this.s.family; f.next ||= newSecret(); this.keep('base');
    for (let go = 0; go < 5; go++) {
      const copy = { ...this.s, family: { secret: f.next, seq: 0 }, shared: Object.fromEntries(Object.entries(this.s.shared).map(([k, r]) => [k, { ...r, rev: 0 }])) };
      const there = new Family(copy, () => {}, { fetch: this.fetch, now: this.now, base: this.base }); await this.ask('create', {}, await there.box()); await there.round();
      if (!(await this.ask('close', { seq: f.seq })).changed) { this.s.family = { secret: f.next, seq: copy.family.seq, last: this.now() }; this.s.shared = copy.shared; this.keep('all'); return; }
      await this.round();               // someone saved a square meanwhile: fetch it and go round again
    }
    throw trouble('offline');
  }
  async moveIn(secret) { this.s.family = { secret, seq: 0 }; this.s.shared = {}; this.keep('all'); await this.round(); }

  // ---- for the screens
  people() {
    const list = Object.values(this.s.shared).filter(r => r.t === 'person').map(r => ({ id: r.p, name: r.n, joined: r.j, left: !!r.left, thread: r.thread || null })), me = this.s.person;
    const own = list.find(p => p.id === me.id); if (own) own.name = me.name; else if (me.name) list.push({ id: me.id, name: me.name, joined: me.joined, left: false, thread: null });
    return list.sort((a, b) => a.left - b.left || a.joined - b.joined || (a.id < b.id ? -1 : 1));
  }
  /** date -> parts, exactly what every phone in the family shows, plus this phone's own squares still waiting to go */
  days() {
    const me = this.s.person, order = this.people(), out = {}, add = (d, id, e) => { if (e) (out[d] ||= []).push({ id, name: order.find(p => p.id === id)?.name || 'Someone', me: id === me.id, e: { milestone: null, mark: null, weather: null, ...e, date: d } }); };
    for (const r of Object.values(this.s.shared)) if (r.t === 'day' && r.p !== me.id) add(r.d, r.p, r.e);
    for (const [d, e] of Object.entries(this.s.days)) add(d, me.id, forFamily(e));
    const at = id => { const i = order.findIndex(p => p.id === id); return i < 0 ? 99 : i; }; for (const parts of Object.values(out)) parts.sort((a, b) => at(a.id) - at(b.id));
    return out;
  }
  /** what the others chose to share about one day's reading */
  thoughts(date) { const me = this.s.person, order = this.people(); return Object.values(this.s.shared).filter(r => r.t === 'thought' && r.d === date && r.e && r.p !== me.id).map(r => ({ name: order.find(p => p.id === r.p)?.name || 'Someone', ...r.e })); }
  waiting() { try { return this.wants().filter(w => w.r.t === 'day').length; } catch { return 0; } }
}
