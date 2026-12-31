// Helpers for the phone checks: a pretend phone in a hidden browser, with its own storage, date and weather.
import { browser, sleep } from './cdp.mjs';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
export { sleep };
export async function shelf(port, dir = mkdtempSync('/tmp/yq-shelf-')) {
  const p = spawn('node', [new URL('../worker/local.mjs', import.meta.url).pathname], { env: { ...process.env, YQ_SYNC_DATA: dir, YQ_SYNC_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', () => no(new Error('shelf stopped'))); });
  return { url: `http://127.0.0.1:${port}/`, dir, text: () => readdirSync(dir).map(f => readFileSync(dir + '/' + f, 'latin1')).join(''), stop: () => new Promise(r => { p.once('exit', r); p.kill(); }) };
}
/** one person's phone: a separate browser profile */
export async function phone({ w = 390, h = 844, k = 2, date = '2027-03-10', agent, wx = { code: 63, high: 38, low: 30, wind: 8 }, touch = true, gl = true } = {}) {
  const b = await browser(gl ? ['--enable-unsafe-swiftshader'] : ['--disable-gpu', '--disable-3d-apis']), p = await b.page(w, h, k), out = { b, p, date, wx, asked: [], online: true };
  if (touch) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: k, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); }
  if (agent) await p.send('Emulation.setUserAgentOverride', { userAgent: agent, platform: /iPhone/.test(agent) ? 'iPhone' : 'Linux armv81' });
  await p.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  let clock = null; const setClock = async d => { out.date = d; if (clock) await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock }); const js = `(()=>{const R=self.__R||=Date;const off=()=>new R(${d.slice(0, 4)},${+d.slice(5, 7) - 1},${+d.slice(8)},12).getTime()-self.__t0;self.__t0||=new R().setHours(12,0,0,0);class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off())}static now(){return R.now()+off()}}self.Date=D})()`; clock = (await p.send('Page.addScriptToEvaluateOnNewDocument', { source: js })).identifier; await p.js(js).catch(() => {}); };
  await setClock(date);
  await p.send('Fetch.enable', { patterns: [{ urlPattern: '*open-meteo.com*' }] }); p.on('Fetch.requestPaused', e => { out.asked.push(e.request); const d = new URL(e.request.url).searchParams.get('start_date'), x = out.wx; if (!x || !out.online) return p.send('Fetch.failRequest', { requestId: e.requestId, errorReason: 'InternetDisconnected' }); const body = { daily: { time: [d], weather_code: [x.code], temperature_2m_max: [x.high], temperature_2m_min: [x.low], wind_speed_10m_max: [x.wind] }, current: { temperature_2m: x.high, weather_code: x.code, wind_speed_10m: x.wind, is_day: 1 } }; p.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: 200, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(body)).toString('base64') }); });
  return Object.assign(out, {
    still: async () => { await p.send('Page.bringToFront'); await p.until('yearQuilt.idle', 12000); },
    setClock, go: async u => { await p.go(u); await p.until("document.querySelector('#year').textContent"); },
    net: async on => { out.online = on; await p.send('Network.enable'); await p.send('Network.emulateNetworkConditions', { offline: !on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); },
    touch: async (x, y) => { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
    swipe: async (x, y, dx, dy, n = 10) => { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= n; i++) { await p.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / n, y: y + dy * i / n }] }); await sleep(16); } },
    lift: () => p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    type: (sel, v) => p.js(`(()=>{const t=document.querySelector(${JSON.stringify(sel)});t.value=${JSON.stringify(v)};t.dispatchEvent(new Event('input'))})()`),
    text: () => p.js("document.querySelector('aside').innerText"),
    skip: async () => { await p.js("dispatchEvent(new KeyboardEvent('keydown',{key:' '}))"); await p.until("!document.body.classList.contains('busy')"); },
    day: n => p.js(`yearQuilt.S.view==='flat'?yearQuilt.kit.flat.spot(${n}):yearQuilt.view.toScreen(yearQuilt.view.center(${n}))`),
  });
}
