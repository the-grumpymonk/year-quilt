// Drives a hidden Chromium directly, no extra packages needed.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function browser(flags = []) {
  const dir = mkdtempSync(join(tmpdir(), 'yq-chrome-'));
  const p = spawn('chromium', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', '--hide-scrollbars', ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on('exit', () => no(new Error('chromium stopped: ' + s))); });
  const http = url.replace('ws:', 'http:').split('/devtools')[0];
  return { close: () => p.kill(), page: async (w = 1440, h = 900, scale = 1) => {
    const t = await (await fetch(http + '/json/new?about:blank', { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const wait = new Map(), errors = [], on = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (on.has(d.method)) on.get(d.method)(d.params); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.description || a.value).join(' ')); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
    const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; wait.set(i, d => d.error ? no(new Error(method + ': ' + d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const until = async (e, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(e).catch(() => false)) return true; await sleep(60); } throw new Error('waited too long for: ' + e); };
    const mouse = (type, x, y, buttons = 0) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1 });
    return { on: (m, f) => on.set(m, f), send, js, until, errors, mouse, go: async u => { await send('Page.navigate', { url: u }); await until('!!window.yearQuilt', 8000).catch(e => { throw new Error(e.message + ' ' + errors.join(' / ')); }); },
      click: async text => { const r = await js(`(()=>{const b=[...document.querySelectorAll('button,a')].filter(b=>b.offsetParent!==null&&b.textContent.trim().includes(${JSON.stringify(text)}))[0];if(!b)return null;b.click();return 1})()`); if (!r) throw new Error('no button: ' + text); },
      tap: async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, 1); await mouse('mouseReleased', x, y); },
      shot: async f => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(f, Buffer.from(r.data, 'base64')); } };
  } };
}
export async function server(env) {
  const p = spawn('python3', [new URL('../server.py', import.meta.url).pathname], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', c => no(new Error('server stopped ' + c))); }); return { stop: () => new Promise(r => { p.once('exit', r); p.kill(); }) };
}
