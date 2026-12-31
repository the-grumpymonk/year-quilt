// How fast does the cloth move? Run by itself, on a quiet computer: node tests/speed.mjs [chromium flags]
// The phone rows only slow this computer down to act like a phone. They are a guess, not a real phone.
import { browser, sleep } from './cdp.mjs';
import { shelf } from './phone-kit.mjs';
const flags = process.argv.slice(2), s = await shelf(48180), b = await browser(flags.length ? flags : ['--enable-unsafe-swiftshader']);
await sleep(3000);        // a new test browser shuffles its windows for a few seconds, which would pause the page
try {
  for (const [name, w, h, k, slow] of [['computer', 1440, 900, 1, 1], ['computer', 1920, 1080, 2, 1], ['pretend newer phone', 390, 844, 3, 2], ['pretend older phone', 360, 740, 3, 5]]) {
    const p = await b.page(w, h, k); await p.send('Emulation.setFocusEmulationEnabled', { enabled: true }); if (slow > 1) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: k, mobile: true }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: true }); await p.send('Emulation.setCPUThrottlingRate', { rate: slow }); }
    const t = Date.now(); await p.go(s.url + '?sample=2027'); const opened = Date.now() - t;
    console.log(`${name} ${w}x${h} at ${k}x, ${slow}x slower:`, `opens in ${(opened / 1000).toFixed(1)} s.`, await p.js(`(async()=>{
      const y=yearQuilt,v=y.view,g=v.g,px=new Uint8Array(4),done=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);await new Promise(r=>setTimeout(r,800));
      v.cloth.take(900); y.perf.times.length=0; const pull=setInterval(()=>{v.cloth.pull(Math.sin(performance.now()/300)*3,-8)},16); await new Promise(r=>setTimeout(r,2200)); clearInterval(pull); const t=[...y.perf.times].sort((a,b)=>a-b); v.cloth.drop();
      let sim=0,all=0; for(let i=0;i<30;i++){v.cloth.wake();const a=performance.now();v.cloth.advance(1/60);const c=performance.now();v.render();done();all+=performance.now()-a;sim+=c-a}
      const a=performance.now(); y.S.tryOn='dusk'; const Q=await import('./js/core.js'); Q.repaint(); const re=performance.now()-a; y.S.tryOn=null;
      return 'While dragging: '+(1000/t[t.length>>1]).toFixed(0)+' frames a second (slowest 5%: '+(1000/t[Math.floor(t.length*.95)]).toFixed(0)+'). One frame costs '+(all/30).toFixed(1)+' ms, '+(sim/30).toFixed(1)+' of it cloth. Repainting the whole year: '+re.toFixed(0)+' ms.'})()`));
    await p.send('Page.close').catch(() => {});
  }
} finally { b.close(); await s.stop(); } process.exit();
