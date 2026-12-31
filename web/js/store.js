// Where the entries live. On Ric's computer: the small private server. On a phone: inside the phone, plus the family shelf.
import { seasonOf, addDays, parse, iso, weatherKind, FIRST_PALETTE, PALETTES } from './square.js';
import { Family, cleanEntry, cleanReading, forFamily, thoughtForFamily, isDate } from './family.js';

export async function openStore() {
  const here = ['127.0.0.1', 'localhost'].includes(location.hostname), says = async (path, name) => { try { const r = await fetch(path, { cache: 'no-store' }); return r.ok && (await r.json()).app === name; } catch { return false; } };
  if (here && await says('api/ping', 'year-quilt')) return new Computer();
  if (here && !navigator.serviceWorker?.controller && !await says('sync/v1/ping', 'year-quilt-sync')) return null;      // opened some other way: only a preview
  return Phone.open();
}

// ---------------------------------------------------------------- this computer
class Computer {
  kind = 'computer';
  async api(path, body) {
    let r;
    try { r = await fetch('api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Year-Quilt': '1' }, body: JSON.stringify(body) }); }
    catch { throw new Error("The quilt isn't answering, so nothing was saved. Your answers are still here. Open Year Quilt from the launcher again, then come back and press the button."); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error(j?.error || 'Something went wrong. Nothing was changed.');
    return j;
  }
  load() { return this.api('state'); }
  async today() { return (await this.api('today')).today; }
  async saveDay(date, d) { return this.api('day/' + date, d); }
  saveReading(date, r) { return this.api('reading/' + date, r); }
  unpick(date) { return this.api('unpick/' + date, {}); }
  settings(b) { return this.api('settings', b); }
  weather(date) { return this.api('weather?date=' + date); }
}

// ---------------------------------------------------------------- a phone (or any browser at the web address)
const openDb = () => new Promise((ok, no) => { const q = indexedDB.open('year-quilt', 1); q.onupgradeneeded = () => q.result.createObjectStore('kept'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); });
const localDay = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const BASE = ['began', 'settings', 'sobriety', 'gone', 'person', 'family', 'readings'];

export class Phone {
  kind = 'phone'; wx = new Map(); dirty = new Set();
  static async open() {
    const p = new Phone(); try { p.db = await openDb(); } catch { throw new Error("This browser won't let the quilt keep anything. If it is in private mode, open the link in a normal window."); }
    await p.read(); p.fam = new Family(p.s, (...w) => p.keep(...w)); if ('BroadcastChannel' in window) { p.others = new BroadcastChannel('year-quilt'); p.others.onmessage = async () => { await p.read(); p.changed?.(); }; }
    return p;
  }
  async read() {
    const all = await new Promise((ok, no) => { const out = {}, q = this.db.transaction('kept').objectStore('kept').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return ok(out); out[c.key] = c.value; c.continue(); }; q.onerror = () => no(q.error); });
    const s = this.s ||= {}; Object.assign(s, { began: localDay(), settings: {}, sobriety: null, gone: {}, person: null, family: null, readings: {} }, all.base || {}, { days: {}, shared: {} });
    s.settings = { place: null, milestones: true, palette: FIRST_PALETTE, ...s.settings }; this.isNew = !all.base;
    for (const [k, v] of Object.entries(all)) if (k.startsWith('day:')) s.days[k.slice(4)] = v; else if (k.startsWith('rec:')) s.shared[k.slice(4)] = v;
  }
  keep(...what) { for (const w of what) this.dirty.add(Array.isArray(w) ? w.join(':').replace(/^day:/, 'day:') : w); return this.saving ||= Promise.resolve().then(() => this.write()); }
  write() {
    this.saving = null; const { s } = this, list = [...this.dirty]; this.dirty.clear();
    return new Promise((ok, no) => {
      const t = this.db.transaction('kept', 'readwrite', { durability: 'strict' }), o = t.objectStore('kept'), day = d => s.days[d] ? o.put(s.days[d], 'day:' + d) : o.delete('day:' + d), rec = k => s.shared[k] ? o.put(s.shared[k], 'rec:' + k) : o.delete('rec:' + k);
      if (list.includes('all')) { o.clear(); Object.keys(s.days).forEach(day); Object.keys(s.shared).forEach(rec); }
      if (list.includes('all') || list.includes('base') || this.isNew) { o.put(Object.fromEntries(BASE.map(k => [k, s[k]])), 'base'); this.isNew = false; }
      for (const w of list) if (w.startsWith('day:')) day(w.slice(4)); else if (w.startsWith('rec:')) rec(w.slice(4));
      t.oncomplete = () => { this.others?.postMessage(1); ok(); }; t.onabort = t.onerror = () => no(new Error("The phone couldn't save that. Its storage may be full. Your answers are still here."));
    });
  }
  state() { const { s } = this; return { today: localDay(), began: s.began, settings: s.settings, sobriety: s.sobriety, days: s.days, readings: s.readings }; }
  async load() { return this.state(); }
  async today() { return localDay(); }
  async saveDay(date, d) {
    const { s } = this, old = s.days[date], gone = s.gone[date], sober = s.sobriety, e = cleanEntry(d); if (!e || date > localDay()) throw new Error("That day couldn't be saved.");
    const at = this.fam.time(), day = { date, milestone: null, mark: null, mend: false, weather: null, ...e, note: e.note || '', share: { ...d.share }, ...(d.solo ? { solo: d.solo } : {}), sewn: old?.sewn || at, changed: at };
    day.pub = old && JSON.stringify(forFamily(old)) === JSON.stringify(forFamily(day)) ? this.fam.stamp(old) : at;
    s.days[date] = day; delete s.gone[date]; if (e.milestone?.kind === 'sobriety' && !s.sobriety) s.sobriety = { start: date, show: true };
    try { await this.keep(['day', date], 'base'); } catch (x) { if (old) s.days[date] = old; else delete s.days[date]; if (gone) s.gone[date] = gone; s.sobriety = sober; throw x; }
    navigator.storage?.persist?.().catch(() => {}); return { day, sobriety: s.sobriety };
  }
  /** changes only what is given: { read } or { ref, note, share } */
  async saveReading(date, change) {
    const { s } = this, old = s.readings[date]; if (!isDate(date) || date > localDay()) throw new Error("That day hasn't come yet.");
    const at = this.fam.time(), r = { ...cleanReading({ ...old, ...change }), changed: at }, same = JSON.stringify(thoughtForFamily(old)) === JSON.stringify(thoughtForFamily(r)); if (!same) r.pub = at; else if (old?.pub) r.pub = old.pub;
    if (r.note || r.read || r.pub) s.readings[date] = r; else delete s.readings[date];
    try { await this.keep('base'); } catch (x) { if (old) s.readings[date] = old; else delete s.readings[date]; throw x; }
    navigator.storage?.persist?.().catch(() => {}); return { reading: s.readings[date] || null };
  }
  async unpick(date) { const { s } = this; if (s.days[date]) { delete s.days[date]; s.gone[date] = this.fam.time(); await this.keep(['day', date], 'base'); } }
  async settings(b) {
    const { s } = this; if ('place' in b) { const p = b.place; s.settings.place = p && { name: String(p.name || 'My place').slice(0, 60), lat: Math.round(p.lat * 10) / 10, lon: Math.round(p.lon * 10) / 10 }; this.wx.clear(); }
    if ('milestones' in b) s.settings.milestones = !!b.milestones; if ('readings' in b) s.settings.readings = b.readings === true; if ('palette' in b && PALETTES[b.palette]) { s.settings.palette = b.palette; s.settings.paletteAt = this.fam.time(); }
    if ('sobriety' in b) { if (b.sobriety && (!isDate(b.sobriety.start) || b.sobriety.start > localDay())) throw new Error('Please pick a start date that is today or earlier.'); s.sobriety = b.sobriety; if (s.person) s.person.at = this.fam.time(); }
    if (b.name && s.person) { s.person.name = b.name.trim().slice(0, 30); s.person.at = this.fam.time(); }
    await this.keep('base'); return { settings: s.settings, sobriety: s.sobriety };
  }

  /** straight from open-meteo.com: only a position rounded to 0.1 degree and the date are sent */
  async weather(date) {
    const p = this.s.settings.place, today = localDay(); if (!p) return { ok: false, noplace: true }; if (!navigator.onLine) return { ok: false };
    const kept = this.wx.get(date); if (kept && Date.now() - kept.at < (date === today ? 6e5 : 864e5)) return kept.w;
    const q = new URLSearchParams({ latitude: p.lat.toFixed(1), longitude: p.lon.toFixed(1), start_date: date, end_date: date, daily: 'weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', timezone: 'auto' });
    if (date === today) q.set('current', 'temperature_2m,weather_code,wind_speed_10m,is_day');
    const recent = 'https://api.open-meteo.com/v1/forecast', past = 'https://archive-api.open-meteo.com/v1/archive', age = (parse(today) - parse(date)) / 864e5;
    for (const site of age <= 0 ? [recent] : age < 85 ? [recent, past] : [past]) try {
      const r = await fetch(`${site}?${q}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) }), j = await r.json(), v = k => j.daily[k][0]; if (!r.ok || v('weather_code') === null || v('temperature_2m_max') === null) continue;
      const w = { ok: true, code: v('weather_code'), high: Math.round(v('temperature_2m_max')), low: Math.round(v('temperature_2m_min')), wind: Math.round(v('wind_speed_10m_max') || 0), source: date === today ? 'live' : 'history' }, c = j.current;
      if (c && date === today) w.now = { temp: Math.round(c.temperature_2m), code: c.weather_code, wind: Math.round(c.wind_speed_10m), day: !!c.is_day };
      this.wx.set(date, { at: Date.now(), w }); return w;
    } catch { /* try the next one */ }
    return { ok: false };
  }

  // ---- copies
  backup() { const { s } = this; return { app: 'year-quilt', version: 2, saved: new Date().toISOString(), ...Object.fromEntries(BASE.map(k => [k, s[k]])), days: s.days, shared: s.shared }; }
  /** what a chosen file holds, before anything is changed */
  look(text) {
    let j; try { j = JSON.parse(text); } catch { throw new Error("That file isn't a Year Quilt copy."); }
    const v2 = j?.app === 'year-quilt' && j.version === 2; if (!j || typeof j.days !== 'object' || !j.days || !(v2 || (j.version === 1 && j.settings))) throw new Error("That file isn't a Year Quilt copy.");
    const days = {}; for (const [d, raw] of Object.entries(j.days)) {
      const e = isDate(d) && cleanEntry(raw); if (!e) continue; const at = v2 ? raw.changed : Date.parse(raw.changed) || 1; if (!Number.isSafeInteger(at)) continue;
      const share = {}; if (v2) for (const k of ['note', 'event', 'sobriety']) if (typeof raw.share?.[k] === 'boolean') share[k] = raw.share[k];
      days[d] = { date: d, milestone: null, mark: null, mend: false, weather: null, ...e, note: e.note || '', share, sewn: at, changed: at, pub: v2 && Number.isSafeInteger(raw.pub) ? raw.pub : at, ...(v2 && raw.solo ? { solo: raw.solo === true ? true : 'earlier' } : {}) };
    }
    const readings = {}; for (const [d, raw] of Object.entries(j.readings && typeof j.readings === 'object' ? j.readings : {})) {
      const r = isDate(d) && cleanReading(raw), at = v2 ? raw?.changed : Date.parse(raw?.changed) || 1; if (!r || !Number.isSafeInteger(at) || !(r.note || r.read)) continue; if (!v2) delete r.share;
      if (!(this.s.readings[d]?.changed >= at)) readings[d] = { ...r, changed: at, ...(v2 && Number.isSafeInteger(raw.pub) ? { pub: raw.pub } : {}) };
    }
    const { s } = this, fresh = Object.keys(days).filter(d => !(s.days[d]?.changed >= days[d].changed)), family = v2 && /^[A-Za-z0-9_-]{43}$/.test(j.family?.secret) && /^[0-9a-f]{16}$/.test(j.person?.id) && !s.family;
    return { v2, days, count: Object.keys(days).length, fresh, readings, family: !!family, raw: j };
  }
  async bringBack({ v2, days, fresh, readings = {}, family, raw }, share = true) {
    const { s } = this; for (const d of fresh) { s.days[d] = days[d]; delete s.gone[d]; if (s.family && !v2 && !share) s.days[d].solo = 'earlier'; }
    for (const [d, r] of Object.entries(readings)) { const was = s.readings[d]; if (s.family && raw.family?.secret !== s.family.secret) { r.share = false; if (was?.pub) r.pub = this.fam.time(); } s.readings[d] = r; }      // words shared with one family are not passed on to another
    if (raw.settings?.readings === true && s.settings.readings === undefined) s.settings.readings = true;
    if (isDate(raw.began) && raw.began < s.began) s.began = raw.began;
    if (!s.sobriety && isDate(raw.sobriety?.start)) s.sobriety = { start: raw.sobriety.start, show: raw.sobriety.show !== false, ...(v2 && raw.sobriety.share === true ? { share: true } : {}) };
    if (!s.settings.place && Number.isFinite(raw.settings?.place?.lat) && Number.isFinite(raw.settings.place.lon)) s.settings.place = { name: String(raw.settings.place.name || 'My place').slice(0, 60), lat: Math.round(raw.settings.place.lat * 10) / 10, lon: Math.round(raw.settings.place.lon * 10) / 10 };
    if (!s.settings.paletteAt && PALETTES[raw.settings?.palette]) { s.settings.palette = raw.settings.palette; if (Number.isSafeInteger(raw.settings.paletteAt)) s.settings.paletteAt = raw.settings.paletteAt; }
    if (family) {
      const p = raw.person; s.person = { id: p.id, name: String(p.name || 'Me').slice(0, 30), joined: Number.isSafeInteger(p.joined) ? p.joined : this.fam.time(), at: Number.isSafeInteger(p.at) ? p.at : 1 }; s.family = { secret: raw.family.secret, seq: 0, ...(raw.family.closed ? { closed: true } : {}) };
      s.shared = {}; for (const r of Object.values(raw.shared || {})) { const t = this.fam.tidy(r); if (t) s.shared[this.fam.keyOf(t)] = { ...t, rev: Number.isSafeInteger(r.rev) ? r.rev : 0 }; }
    }
    await this.keep('all');
  }
}
