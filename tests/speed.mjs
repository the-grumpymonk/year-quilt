// How fast does the cloth move? Run: node tests/speed.mjs [chromium flags]
import { browser, server, sleep } from './cdp.mjs';
import { mkdtempSync, writeFileSync } from 'node:fs';
const d = mkdtempSync('/tmp/yq-speed-'); writeFileSync(d + '/clock', '2027-03-01');
const s = await server({ YEAR_QUILT_DATA: d, YEAR_QUILT_PORT: '47991', YEAR_QUILT_TEST_CLOCK: d + '/clock', YEAR_QUILT_TEST_WEATHER: 'off' }), b = await browser(process.argv.slice(2));
await sleep(4000);        // a new test browser shuffles its windows for a few seconds, which would pause the page
try {
  for (const [w, h, k] of [[1440, 900, 1], [1920, 1080, 1], [1920, 1080, 2]]) {
    const p = await b.page(w, h, k); await p.go('http://127.0.0.1:47991/?sample=2027');
    console.log(`${w}x${h} at ${k}x:`, await p.js(`(async()=>{
      const y=yearQuilt,v=y.view,g=v.g,px=new Uint8Array(4),done=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
      v.cloth.gust(6); await new Promise(r=>setTimeout(r,2500)); const t=y.perf.times.slice(-90).sort((a,b)=>a-b);
      let sim=0,all=0; for(let i=0;i<60;i++){v.cloth.wake();const a=performance.now();v.cloth.advance(1/60);const c=performance.now();v.render();done();all+=performance.now()-a;sim+=c-a}
      return 'real frames: middle '+t[t.length>>1].toFixed(1)+' ms, slowest 5% '+t[Math.floor(t.length*.95)].toFixed(1)+' ms ('+t.length+' seen). Cost of one frame: cloth '+(sim/60).toFixed(1)+' ms, everything '+(all/60).toFixed(1)+' ms'})()`));
    const t0 = Date.now(); await p.until('yearQuilt.idle', 16000).then(() => console.log('  came to rest and stopped drawing after', ((Date.now() - t0) / 1000).toFixed(1), 's'), async () => console.log('  NOT AT REST', await p.js('yearQuilt.perf.frames+" "+yearQuilt.view.cloth.motion')));
    await p.send('Page.close').catch(() => {});
  }
} finally { b.close(); await s.stop(); }
