// Everything behind "More": colors, the family quilt, putting it on a phone, place, thread, copies.
import * as Q from './square.js';
import { Sheet, drawSquare } from './draw.js';
import { sampleYear } from './sample.js';
import { secretIn } from './box.js';
import { readingPage } from './reading.js';
import { qr } from './qr.js';
import { $, S, kit, h, chip, fabric, open, close, say, repaint, today, palette, family, hooks, sync, refresh, installed, isApple, small, locate } from './core.js';

const phone = () => S.store?.kind === 'phone', soft = (...t) => h('p', { class: 'soft' }, ...t), button = (label, act, cls = 'btn') => h('button', { type: 'button', class: cls, onclick: act }, label), alarm = () => h('p', { class: 'error', role: 'alert' });
let places;

export function more() {
  const p = Q.paletteOf(palette()), f = family(), place = S.real.settings.place, row = (label, now, act) => h('button', { type: 'button', class: 'line', onclick: act }, h('span', {}, h('b', {}, label), h('small', {}, now)));
  open('More', [h('div', { class: 'lines' },
    row('Colors', `${p.name}. ${p.says}.`, colors),
    row('Family quilt', !phone() ? 'For the phone version' : !f ? 'Share one quilt with one other person' : f.s.family.closed ? 'Needs the new invite' : f.people().filter(x => !x.left).map(x => x.name).join(' and '), familyPage),
    phone() && !installed() && row('Put this on your phone', 'So it opens like any other app', phoneHelp),
    row('Place, for the weather', place ? place.name : 'Not chosen yet', placePage),
    row('Milestones and sobriety thread', S.real.sobriety ? (S.real.sobriety.show ? 'Your thread is showing' : 'Your thread is hidden') : 'Both are optional', threadPage),
    row('Daily readings', S.real.settings.readings ? 'On. A few Bible verses each day' : 'Off. A few Bible verses each day, if you like', readingsPage),
    row(phone() ? 'Save a copy, or bring one back' : 'Save a copy', phone() ? 'Everything on this phone, in one file' : 'Your words and squares', copies),
    row('See a sample year', 'A finished quilt of made-up days', () => { close(true); hooks.sample(); }))]);
}

// ---------------------------------------------------------------- colors
export function colors() {
  const fam = family(), was = S.real.settings.palette || Q.FIRST_PALETTE, pv = h('canvas', { class: 'whole', role: 'img', 'aria-label': 'The whole quilt in these colors' }), list = h('div', { class: 'palettes', role: 'group', 'aria-label': 'Palettes' }), err = alarm(), says = soft('');
  // With only a few days sewn there is little to see, so the picture borrows the sample year.
  const real = S.q.days.size >= 40, days = real ? [...S.q.days].map(([n, d]) => [n, d.date, d.parts]) : [...sampleYear(S.year).entries].map(([n, e]) => [n, e.date, [{ e }]]);
  const go = button('', use, 'go');
  const draw = () => {
    const id = palette(), k = Math.min(devicePixelRatio || 1, 2), z = Math.round(14 * k); pv.width = 19 * z; pv.height = 20 * z; const c = pv.getContext('2d');
    for (const [n, date, parts] of days) { const [x, y] = Q.CELLS[n - 1]; c.save(); c.translate(x * z, y * z); drawSquare(c, Q.makeDay(date, parts, id).sq, z, date); c.restore(); }
    list.replaceChildren(...Object.entries(Q.PALETTES).map(([key, p]) => h('button', { type: 'button', 'aria-pressed': String(key === id), onclick: () => { S.tryOn = key; draw(); if (!small.matches) repaint(); list.querySelector('[aria-pressed=true]').focus(); } }, h('span', { class: 'strip' }, [p.ground, ...p.shades].map(x => fabric(x, 'plain', 26))), h('b', {}, p.name), h('small', {}, p.says))));
    go.textContent = id === was ? `Keep ${Q.PALETTES[id].name}` : `Use ${Q.PALETTES[id].name} for the whole quilt`; says.textContent = real ? 'This is your quilt.' : 'A sample year, to show the colors. Your own squares will change the same way.';
  };
  async function use() { const id = palette(); try { if (id !== was) { const r = await S.store.settings({ palette: id }); S.real.settings = r.settings; } S.tryOn = null; close(); repaint(); if (id !== was) { say(`The quilt is now in ${Q.PALETTES[id].name}.`); sync(); } } catch (e) { err.textContent = e.message; } }
  open('Colors', [soft(`One palette for the whole quilt. Your answers never change, only the fabric.${fam ? ' Everyone in the family quilt will see the new colors.' : ''}`), pv, says, list, err, h('div', { class: 'foot' }, go)], { from: more }); draw();
}

// ---------------------------------------------------------------- the family quilt
const PRIVATE = () => h('ul', { class: 'plainlist' }, ['Shared: how your day felt, what filled it, the weather, and the days you mark.', 'Just yours, unless you choose to share it: every line you write, and everything about sobriety.', 'You can keep a whole day to yourself. The family quilt gives no sign of anything you keep back.', 'Squares are scrambled on your phone before they are sent. The website that holds them can’t read them.'].map(t => h('li', {}, t)));
const LOSE = 'There is no password reset. If every phone and the invite are lost, the family quilt is lost too. A saved copy protects you: More, then Save a copy.';
const kept = () => Object.values(S.real.days).filter(e => e.solo !== true).length, sharedBefore = () => Object.values(S.real.readings || {}).some(r => r.share && r.note);
function bringBox(state, redraw) { const n = kept(); if (!n && sharedBefore()) return h('div', { class: 'box' }, h('p', {}, 'You shared some words about a daily reading before. Share them with this family quilt too?'), h('div', { class: 'chips' }, chip('Yes, share them', state.bring === true, () => { state.bring = true; redraw(); }), chip('No, keep them to myself', state.bring === false, () => { state.bring = false; redraw(); }))); if (!n) { state.bring = true; return null; } return h('div', { class: 'box' }, h('p', {}, `This phone already has ${n} ${n === 1 ? 'day' : 'days'}. Add ${n === 1 ? 'it' : 'them'} to the family quilt? Written lines and sobriety stay just yours either way.`), h('div', { class: 'chips' }, chip('Yes, add them', state.bring === true, () => { state.bring = true; redraw(); }), chip('No, keep them to myself', state.bring === false, () => { state.bring = false; redraw(); }))); }

export function familyPage() {
  if (!phone()) return open('Family quilt', [h('p', {}, 'A family quilt is shared between two phones, so it lives in the phone version of Year Quilt.'), soft('This computer keeps its own private quilt and never sends it anywhere. If you want these squares on your phone: choose Save a copy here, move the file to your phone, then use Bring back a copy there.')], { from: more });
  const f = family(); if (f) return familyHome(f);
  open('Family quilt', [h('p', {}, 'One quilt, two people. Each of you answers on your own phone. If you both answer a day, its square is two halves joined corner to corner.'), PRIVATE(), h('div', { class: 'stack' }, button('Start a family quilt', startPage, 'btn full'), button('I have an invite', () => joinPage(''), 'btn full'))], { from: more });
}
function startPage() {
  const st = {}, name = h('input', { type: 'text', maxlength: 30, id: 'myname', autocomplete: 'off', placeholder: 'What should they see?', value: S.store.s.person?.name || '' }), box = h('div'), err = alarm(), go = button('Start it', async () => {
    if (!name.value.trim()) { err.textContent = 'Please type a name first.'; return name.focus(); } if (st.bring === undefined) { err.textContent = 'Please choose whether to add the days you already have.'; return; }
    go.disabled = true; err.textContent = ''; try { await S.store.fam.start(name.value, st.bring); await S.store.keep('all'); S.who = 'family'; await refresh(); invitePage(true); } catch (e) { err.textContent = e.message; go.disabled = false; }
  }, 'go'), draw = () => box.replaceChildren(...[bringBox(st, draw)].filter(Boolean)); draw();
  open('Start a family quilt', [h('h3', {}, h('label', { for: 'myname' }, 'Your name in the quilt')), name, soft('Any name you like. It is scrambled along with your squares.'), box, soft(LOSE), err, h('div', { class: 'foot' }, go)], { from: familyPage });
}
let inBrowser = false;         // on an iPhone, someone chose to join right here anyway
export async function joinPage(text, secret = secretIn(text)) {
  if (isApple && !installed() && secret && !S.store.s.person && !inBrowser) return appleFirst(secret);
  if (family() && !S.store.s.family.closed) { if (secret === S.store.s.family.secret) { say('You are already in this family quilt.'); return familyPage(); } return open('Family quilt', [h('p', {}, 'This phone is already in a family quilt. To use a different invite, leave that one first.'), h('div', { class: 'row' }, button('Go to my family quilt', familyPage))]); }
  const err = alarm(), back = { from: familyPage };
  if (!secret) {
    const box = h('textarea', { id: 'invite', placeholder: 'Paste the invite here', autocomplete: 'off', value: text || '' }), go = button('Open the invite', () => { const s = secretIn(box.value); if (s) joinPage('', s); else err.textContent = "That doesn't look like a whole invite. Copy the complete link and paste it again."; }, 'go');
    return open('Join with an invite', [h('p', {}, 'Ask the other person for the invite: on their phone it is under More, Family quilt, Invite. Copy the link they send you and paste it here.'), box, err, h('div', { class: 'foot' }, go)], back);
  }
  open('Join a family quilt', [soft('Opening the invite…')], back); let people; try { people = await S.store.fam.peek(secret); } catch (e) { return open('Join a family quilt', [h('p', {}, e.message), h('div', { class: 'row' }, button('Try again', () => joinPage('', secret)))], back); }
  const st = { id: people.find(p => p.id === S.store.s.person?.id)?.id || null, fresh: false }, name = h('input', { type: 'text', maxlength: 30, id: 'myname', autocomplete: 'off', placeholder: 'What should they see?', value: S.store.s.person?.name || '' }), box = h('div'), full = people.length >= 2;
  const go = button('Join', async () => {
    if (full && !st.id) { err.textContent = 'This quilt already has two people. If one of them is you, choose your name.'; return; } if (!st.id && !name.value.trim()) { err.textContent = 'Please type a name first.'; return; } if (st.bring === undefined) { err.textContent = 'Please choose whether to add the days you already have.'; return; }
    go.disabled = true; err.textContent = ''; try { await S.store.fam.join(secret, st.id ? null : name.value, st.id, st.bring); await S.store.keep('all'); S.trouble = ''; S.who = 'family'; await refresh(); close(); say('You are in. This is your family quilt.', 6000); } catch (e) { err.textContent = e.message; go.disabled = false; }
  }, 'go'), draw = () => box.replaceChildren(...[
    h('h3', {}, 'Who are you?'), h('div', { class: 'chips' }, !full && chip('I am new here', !st.id, () => { st.id = null; draw(); }), people.map(p => chip(`I am ${p.name}`, st.id === p.id, () => { st.id = p.id; draw(); }))), people.length ? soft('Choose a name that is already there only if it is yours, for example on a new phone.') : null,
    !st.id && !full ? h('h3', {}, h('label', { for: 'myname' }, 'Your name in the quilt')) : null, !st.id && !full ? name : null, bringBox(st, draw)].flat().filter(Boolean)); draw();
  open('Join a family quilt', [h('p', {}, people.length ? `This is the quilt of ${people.map(p => p.name).join(' and ')}.` : 'This quilt is waiting for its first person.'), box, h('h3', {}, 'What is shared'), PRIVATE(), err, h('div', { class: 'foot' }, go)], back);
}
/** On an iPhone the browser and the Home Screen app keep separate things, so joining must happen in the app. */
function appleFirst(secret) {
  open('First, put this on your Home Screen', [h('p', {}, 'On an iPhone, the app on your Home Screen and this browser page don’t share what they know. So add the app first, then join from inside it.'), h('h3', {}, 'Step 1: copy the invite'), h('div', { class: 'row tight' }, button('Copy the invite', () => copy(link(secret)))), h('h3', {}, 'Step 2: add the app'), appleSteps(), h('h3', {}, 'Step 3: join from the app'), h('p', {}, 'Open Year Quilt from your Home Screen. Choose More, Family quilt, I have an invite, and paste it.'),
    h('p', {}, button('Join in this browser instead', () => { inBrowser = true; joinPage('', secret); }, 'link'))]);
}
const link = secret => `${location.origin}${location.pathname}#join=${secret}`;
async function copy(text) { try { await navigator.clipboard.writeText(text); say('The invite is copied.'); } catch { say('This phone would not copy it. Press and hold the link to copy it yourself.', 6000); } }
function invitePage(first) {
  const url = link(S.store.s.family.secret), m = qr(url), z = 6, n = m.length + 8, cv = h('canvas', { class: 'qr', role: 'img', 'aria-label': 'Invite barcode for the other phone’s camera' }), c = cv.getContext('2d'); cv.width = cv.height = n * z; c.fillStyle = '#fff'; c.fillRect(0, 0, n * z, n * z); c.fillStyle = '#111'; m.forEach((r, y) => r.forEach((d, x) => d && c.fillRect((x + 4) * z, (y + 4) * z, z, z)));
  open('Invite', [first && h('p', {}, h('b', {}, 'Your family quilt is ready.')), h('p', {}, 'Let the other person point their phone’s camera at this, or send them the link.'), cv, h('div', { class: 'stack' }, navigator.share && button('Send the link', () => navigator.share({ title: 'Year Quilt', text: 'Our family quilt. Please keep this link private.', url }).catch(() => {}), 'btn full'), button('Copy the link', () => copy(url), 'btn full')), h('p', { class: 'link-text' }, url),
    soft('Treat this link like a house key. Anyone who has it can see the family quilt and add to it. If it reaches the wrong person, make a new one under Family quilt.'), soft('On an iPhone: add the app to the Home Screen first, then paste the link inside it.')], { from: () => familyHome(family()) });
}
function familyHome(f) {
  const s = S.store.s, err = alarm(), people = f.people(), closed = s.family.closed, wait = closed ? 0 : f.waiting(), name = h('input', { type: 'text', maxlength: 30, 'aria-label': 'Your name in the quilt', value: s.person.name });
  const sure = (label, really, act) => { const b = button(label, async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = really; return; } b.disabled = true; err.textContent = ''; try { await act(); } catch (e) { err.textContent = e.message; b.disabled = false; } }, 'link'); return b; };
  const left = async () => { await S.store.keep('all'); S.who = 'mine'; S.trouble = ''; await refresh(); close(); say('You have left. Your own squares are still on this phone.', 6000); };
  open('Family quilt', [
    closed ? [h('p', {}, 'The invite was replaced, so this phone is no longer connected. Everything already here is safe. Ask for the new invite to join again.'), h('div', { class: 'stack' }, button('I have the new invite', () => joinPage(''), 'btn full'))] : [h('p', {}, people.filter(p => !p.left).map(p => p.id === s.person.id ? `${p.name} (you)` : p.name).join(' and ') + (people.filter(p => !p.left).length < 2 ? '. Nobody else has joined yet.' : '.')), soft(S.trouble ? `Can't reach the family quilt right now. ${wait ? `${wait} of your squares will be sent` : 'It will catch up'} when you're back online.` : wait ? `${wait} of your squares are on their way.` : 'Everything is up to date.'), h('div', { class: 'stack' }, button('Invite', () => invitePage(), 'btn full'), button('Check for new squares', async () => { await sync(true); if (!S.trouble) say('Up to date.'); familyHome(f); }, 'btn full'))],
    h('h3', {}, 'Your name in the quilt'), h('div', { class: 'two wide' }, name, button('Save', async () => { if (!name.value.trim()) return; await S.store.settings({ name: name.value }); repaint(); say('Saved.'); sync(); })),
    h('h3', {}, 'What is shared'), PRIVATE(), soft(LOSE), h('h3', {}, 'Changing things'),
    !closed && [h('p', {}, sure('Make a new invite', 'Yes, stop the old invite and make a new one', async () => { await f.replace(); await S.store.keep('all'); await refresh(); invitePage(); say('The old invite no longer works. Send the new one to your family.', 7000); })), soft('Use this if the link reached the wrong person. The other phone will ask for the new invite too.'), h('p', {}, sure('Leave, and let my squares stay', 'Yes, leave', async () => { await f.leave(false); await left(); })), h('p', {}, sure('Leave, and take my squares out', 'Yes, leave and take them out', async () => { await f.leave(true); await left(); }))], closed && h('p', {}, sure('Forget this family quilt', 'Yes, forget it', async () => { await f.leave(false); await left(); })), err], { from: more });
}

// ---------------------------------------------------------------- on the phone
const appleSteps = () => h('ol', {}, h('li', {}, 'Open this page in Safari.'), h('li', {}, 'Tap the Share button: a square with an arrow pointing up. On newer iPhones it may be behind the three dots.'), h('li', {}, 'Scroll down and tap Add to Home Screen. If it asks, leave Open as Web App turned on.'), h('li', {}, 'Tap Add. From now on, open Year Quilt from your Home Screen.'));
export function phoneHelp() {
  const apple = [h('h3', {}, 'On an iPhone'), appleSteps(), soft('Do this before you add squares. The Home Screen app starts fresh and doesn’t see squares made in Safari. If you already made some, use Save a copy in Safari, then Bring back a copy in the app.')];
  const droid = [h('h3', {}, 'On an Android phone'), hooks.install ? h('div', { class: 'row tight' }, button('Install it now', async () => { const p = hooks.install; hooks.install = null; await p.prompt(); hooks.chrome(); close(); }, 'btn full')) : null, h('ol', {}, h('li', {}, 'Open this page in Chrome.'), h('li', {}, 'Tap the three dots in the corner.'), h('li', {}, 'Tap Add to Home screen, then Install.'), h('li', {}, 'From now on, open Year Quilt from its icon.')), soft('Squares you already made in Chrome will be there too.')];
  open('Put this on your phone', [h('p', {}, 'Once it is added, Year Quilt has its own icon, fills the screen, and works without a connection.'), ...(isApple ? [...apple, ...droid] : [...droid, ...apple])], { from: more });
}

// ---------------------------------------------------------------- place, milestones, thread
const send = async (b, err) => { try { const j = await S.store.settings(b); S.real.settings = j.settings; S.real.sobriety = j.sobriety; err.textContent = ''; repaint(); return true; } catch (e) { err.textContent = e.message; return false; } };
async function placePage() {
  const box = h('div'), err = alarm(), setPlace = async p => { if (await send({ place: p }, err)) { draw(); hooks.weather(); } }; places ||= await fetch('places.json').then(x => x.json()).catch(() => ({}));
  const draw = (change = false) => {
    const p = S.real.settings.place; if (p && !change) return box.replaceChildren(h('p', {}, `${p.name}  `, button('Change', () => draw(true), 'link')));
    const list = h('div', { class: 'places', hidden: true }), lat = h('input', { type: 'number', step: '0.1', min: -90, max: 90, 'aria-label': 'Latitude', placeholder: 'Latitude, like 40.7' }), lon = h('input', { type: 'number', step: '0.1', min: -180, max: 180, 'aria-label': 'Longitude', placeholder: 'Longitude, like -74.0' }), own = h('div', { hidden: true }, h('div', { class: 'two' }, lat, lon), h('div', { class: 'row' }, button('Use these', () => lat.value !== '' && lon.value !== '' && Math.abs(lat.value) <= 90 && Math.abs(lon.value) <= 180 ? setPlace({ name: 'My place', lat: +lat.value, lon: +lon.value }) : (err.textContent = 'Please fill in both numbers.'))));
    const find = h('input', { type: 'text', 'aria-label': 'Find a town', placeholder: 'Type the nearest big town', oninput: () => { const q = find.value.trim().toLowerCase(), hit = q.length < 2 ? [] : Object.keys(places).filter(x => x.toLowerCase().includes(q)).sort((a, b) => b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)).slice(0, 8); list.hidden = !hit.length; list.replaceChildren(...hit.map(x => h('button', { onclick: () => setPlace({ name: x, lat: places[x][0], lon: places[x][1] }) }, x))); } });
    const where = phone() && navigator.geolocation && button('Use where I am now', () => { err.textContent = ''; say('Asking your phone…'); locate().then(setPlace, e => { err.textContent = e.message; }); }, 'btn full');
    box.replaceChildren(...[find, list, where && h('div', { class: 'stack' }, where), h('p', {}, button("My town isn't listed", () => { own.hidden = !own.hidden; }, 'link')), own].filter(Boolean)); if (change) find.focus();
  };
  open('Your place', [box, err, soft('Only a rough map position (within about 7 miles) and the date are sent to the weather service, open-meteo.com. Never your name or anything you write. The town list is inside the app, so what you type here goes nowhere.')], { from: more }); draw();
}
function threadPage() {
  const err = alarm(), box = h('div'), fam = family(), draw = () => {
    const s = S.real.sobriety, when = h('input', { type: 'date', max: today(), value: s?.start || today(), 'aria-label': 'Start date' });
    box.replaceChildren(...[soft('A blue thread that runs through your days from a date you choose. If there is a slip, it gets a mend in gold and goes on. It never starts over.'), h('div', { class: 'two' }, when, button(s ? 'Change the date' : 'Start the thread', async () => { if (!when.value) return; if (await send({ sobriety: { ...s, start: when.value, show: true } }, err)) { draw(); say(s ? 'The thread was moved.' : 'Your thread is on the quilt.'); sync(); } })),
      s && h('p', {}, button(s.show ? 'Hide the thread for now' : 'Show the thread again', async () => { if (await send({ sobriety: { ...s, show: !s.show } }, err)) { draw(); sync(); } }, 'link')),
      s && fam && h('div', { class: 'who', role: 'group', 'aria-label': 'Who can see your thread' }, h('span', {}, 'Who can see your thread?'), ...[['Just me', false], ['Family', true]].map(([l, v]) => chip(l, !!s.share === v, async () => { if (await send({ sobriety: { ...s, share: v } }, err)) { draw(); sync(); } }))), s && fam && soft('Each mend and each marked day has its own choice too, on the day itself. All of them start as just you.')].filter(Boolean));
  };
  open('Milestones and thread', [h('h3', {}, 'Milestones'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.real.settings.milestones, onchange: e => send({ milestones: e.target.checked }, err) }), h('span', {}, 'Let me add milestones, like a birthday, a new job, a move or a loss')), h('h3', {}, 'Sobriety thread'), box, err], { from: more }); draw();
}

// ---------------------------------------------------------------- daily readings
function readingsPage() {
  const err = alarm(), box = h('div', { class: 'stack' }), here = phone() ? 'phone' : 'computer', draw = () => box.replaceChildren(...[S.real.settings.readings && button("Open today's reading", () => readingPage(today(), readingsPage), 'btn full')].filter(Boolean));
  open('Daily readings', [h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'readings', checked: !!S.real.settings.readings, onchange: async e => { const on = e.target.checked; if (await send({ readings: on }, err)) { draw(); hooks.chrome(); } else e.target.checked = !on; } }), h('span', {}, 'Show me a short Bible reading each day')), box,
    h('p', {}, 'A few verses for the morning. In the evening, the same verses again with a question and a place to write, if you feel like it.'), h('p', {}, 'Skip any day you want. Readings never change your quilt, and nothing is counted.'),
    soft(`What you write stays on this ${here}${phone() ? ', unless you choose to share it with your family quilt' : ''}. It is included when you save a copy.`), soft('The verses are inside the app and work without a connection. “Open in the Bible app” goes to bible.com, which then knows which passage you opened. Nothing is sent there unless you press it.'), soft('Verses are from the World English Bible, which is in the public domain.'), err], { from: more }); draw();
}

// ---------------------------------------------------------------- copies
/** hands a file to the phone's share sheet where there is one, or saves it the ordinary way */
async function give(blob, name) {
  const file = new File([blob], name, { type: blob.type }); if (phone() && isApple && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return true;
}
function copies() {
  const err = alarm(), pic = button('Save a picture', picture, phone() ? 'btn full' : 'btn');
  if (!phone()) return open('Save a copy', [soft('Everything stays on this computer. A backup is kept for each day you make a change.'), h('div', { class: 'row' }, h('a', { class: 'btn', href: 'api/export', download: '' }, 'Save a copy'), pic), soft(h('br'), 'Copies go to your Downloads folder. The quilt itself is kept in ', S.real.file.replace(/\/year-quilt\.json$/, ''), '.'), err], { from: more });
  const file = h('input', { type: 'file', accept: '.json,application/json', id: 'file', class: 'hide', onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { if (f.size > 3e7) throw new Error("That file isn't a Year Quilt copy."); bringPage(S.store.look(await f.text())); } catch (e) { err.textContent = e.message; } } });
  open('Copies', [h('h3', {}, 'Save a copy'), h('p', {}, `One file with everything on this phone: your squares, your private lines${family() ? ', the family’s squares and the invite' : ''}.`), h('p', {}, h('b', {}, 'It is not scrambled, so keep it somewhere only you can open.')), h('div', { class: 'stack' }, button('Save a copy', async () => { if (await give(new Blob([JSON.stringify(S.store.backup(), null, 1)], { type: 'application/json' }), `my-year-quilt-${today()}.json`)) say('Saved. Keep it somewhere safe.'); }, 'btn full'), pic), family() ? soft(LOSE) : soft('A new phone starts empty. A saved copy brings everything back.'),
    h('h3', {}, 'Bring back a copy'), h('p', {}, 'Choose a file saved here, or one saved by Year Quilt on the computer.'), file, h('div', { class: 'stack' }, button('Choose a file', () => file.click(), 'btn full')), err], { from: more });
}
function bringPage(plan) {
  const err = alarm(), n = plan.fresh.length, wrote = Object.values(plan.readings).filter(r => r.note).length, extra = Object.keys(plan.readings).length, fam = family(), ask = fam && !plan.v2 && n > 0, days = k => `${k} ${k === 1 ? 'day' : 'days'}`, go = share => async () => { try { await S.store.bringBack(plan, share); if (S.store.fam.on) S.who = 'family'; await refresh(); close(); say(plan.family ? 'Everything is back.' : n ? `${days(n)} brought in.` : extra ? 'Your readings are back.' : 'Nothing new to bring in.'); sync(true); } catch (e) { err.textContent = e.message; } };
  open('Bring back a copy', [h('p', {}, `This copy has ${days(plan.count)}. ${n === plan.count ? 'All of them are' : `${n} ${n === 1 ? 'is' : 'are'}`} new to this phone, or newer than what is here. Nothing newer on this phone is replaced.`), plan.family && h('p', {}, `It also holds a family quilt. This phone will join it again as ${plan.raw.person.name}.`),
    wrote > 0 && h('p', {}, `It also has what you wrote about ${wrote === 1 ? 'one daily reading' : wrote + ' daily readings'}.`),
    ask && h('p', {}, 'Add these days to the family quilt? Written lines and sobriety stay just yours either way.'), err, h('div', { class: 'stack' }, ask ? [button('Yes, add them to the family quilt', go(true), 'btn full'), button('No, keep them to myself', go(false), 'btn full')] : button('Bring them in', go(true), 'btn full'))], { from: copies });
}
function picture() {
  const big = new Sheet(104), f = document.createElement('canvas'), c = f.getContext('2d'); big.paint(S.q); f.width = big.top.width; f.height = big.top.height; big.outline(c, S.q.count, 0); c.clip(); c.drawImage(big.top, 0, 0);
  f.toBlob(async b => { if (await give(b, `year-quilt-${S.year}.png`)) say(phone() ? 'The picture is saved.' : 'The picture is in your Downloads folder.'); });
}
