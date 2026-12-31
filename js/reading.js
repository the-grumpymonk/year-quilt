// The daily reading: a few verses, and in the evening the same verses with a question. It never touches a square.
import * as Q from './square.js';
import { readingOn } from './readings.js';
import { S, h, long, short, chip, open, say, today, family, sync } from './core.js';

const EVENING = 17, kept = date => S.real.readings?.[date];

export function readingPage(date, from = null) {
  const isToday = date === today(), v = readingOn(date, kept(date)?.ref), fam = family(), here = S.store?.kind === 'phone' ? 'phone' : 'computer', began = [S.real.began, ...Object.keys(S.real.days), ...Object.keys(S.real.readings || {})].sort()[0];
  const err = h('p', { class: 'error', role: 'alert' }), tap = h('div', { class: 'chips' }), tonight = h('div'), go = d => () => readingPage(Q.addDays(date, d), from);
  const keep = async change => { const { reading } = await S.store.saveReading(date, change), all = { ...S.real.readings }; if (reading) all[date] = reading; else delete all[date]; S.real.readings = all; };
  const drawTap = focus => { const on = !!kept(date)?.read, b = chip('I read it', on, async () => { try { await keep({ read: !on, ref: v.ref }); err.textContent = ''; } catch (e) { err.textContent = e.message; } drawTap(true); }); tap.replaceChildren(b); if (focus) b.focus(); };
  function evening() {
    const r = kept(date), d = { note: r?.note || '', share: !!r?.share }, who = h('div'), done = h('p', { class: 'soft', role: 'status' }), others = fam?.thoughts(date) || [];
    const drawWho = () => { const i = [...who.querySelectorAll('button')].indexOf(document.activeElement), pick = x => () => { d.share = x; done.textContent = ''; drawWho(); }; who.replaceChildren(...(fam && d.note.trim() ? [h('div', { class: 'who', role: 'group', 'aria-label': 'Who can see what you wrote' }, h('span', {}, 'Who can see this?'), chip('Just me', !d.share, pick(false)), chip('Family', d.share, pick(true)))] : [])); if (i >= 0) who.querySelectorAll('button')[i]?.focus(); };
    const says = () => { const k = kept(date); done.textContent = !k?.note ? '' : fam && k.share ? 'Saved, and shared with your family quilt.' : `Saved, just for you, on this ${here}.`; };
    const box = h('textarea', { id: 'thought', maxlength: 600, 'aria-label': v.ask, placeholder: 'Write something, if you like', value: d.note, oninput: e => { d.note = e.target.value; done.textContent = ''; if (!!d.note.trim() !== !!who.firstChild) drawWho(); } });
    const save = h('button', { type: 'button', class: 'btn', onclick: async () => {
      save.disabled = true; err.textContent = ''; try { await keep({ note: d.note, ref: v.ref, share: !!(d.share && d.note.trim() && fam) }); if (kept(date)?.note) says(); else say('Nothing is written for this day.'); sync(); } catch (e) { err.textContent = e.message; } save.disabled = false;
    } }, 'Save');
    tonight.replaceChildren(h('div', { class: 'tonight' }, h('h3', {}, v.ask + ' ', h('small', {}, 'optional')), box, who, h('div', { class: 'row' }, save), done, others.map(o => h('blockquote', {}, o.note, h('cite', { class: 'soft' }, ' ' + o.name))))); drawWho(); says();
  }
  open(isToday ? "Today's reading" : `Reading for ${short(date)}`, [h('p', { class: 'soft' }, isToday ? long(date) : `${long(date)}, ${date.slice(0, 4)}`), h('blockquote', { class: 'verse' }, v.words, h('cite', {}, v.ref)),
    h('div', { class: 'row' }, tap, h('a', { class: 'btn', href: v.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open in the Bible app')), tonight, err, h('p', { class: 'soft' }, 'World English Bible, public domain.')],
  { from, bar: [h('button', { disabled: date <= began, 'aria-label': 'Day before', onclick: go(-1) }, '‹'), h('button', { disabled: isToday, 'aria-label': 'Next day', onclick: go(1) }, '›')] });
  drawTap(); if (!isToday || new Date().getHours() >= EVENING || kept(date)?.note) evening(); else tonight.replaceChildren(h('p', {}, h('button', { type: 'button', class: 'link', onclick: evening }, "See this evening's question now")));
}
