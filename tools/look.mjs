// Draws squares straight from the rules so they can be looked at. node tools/look.mjs <out folder>
import { browser } from '../tests/cdp.mjs';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/yq-look', web = new URL('../web', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const s = createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<body style="margin:0;background:#17302a">'); } try { const b = readFileSync(web + q.url.split('?')[0]); r.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'text/css'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await browser(), p = await b.page(1500, 1080, 1);
await p.send('Page.navigate', { url: `http://127.0.0.1:${s.address().port}/` });
const run = async (name, code) => { await p.js(`(async()=>{const Q=await import('/js/square.js'),D=await import('/js/draw.js'),{sampleYear}=await import('/js/sample.js');document.body.replaceChildren();const cv=document.createElement('canvas');cv.width=1500;cv.height=1080;document.body.append(cv);const c=cv.getContext('2d');c.fillStyle='#17302a';c.fillRect(0,0,1500,1080);c.font='13px sans-serif';const text=(t,x,y)=>{c.fillStyle='#fff';c.fillText(t,x,y)};const sq=(e,pal,x,y,z)=>{c.save();c.translate(x,y);D.drawSquare(c,e.halves?e:Q.makeSquare(e,pal),z,e.date||'x');c.restore()};${code}})()`); await p.shot(`${out}/${name}.png`); };
await run('rules', `
const base={date:'2027-04-05',feeling:'good',filled:['work'],weather:{kind:'clear',temp:'mild'},milestone:null};
Q.WEATHER.forEach(([k,l],i)=>{sq({...base,weather:{kind:k,temp:'mild'}},'hearth',10+i*140,20,128);text(l,10+i*140,14)});
Q.TEMPS.forEach(([k,l],i)=>{sq({...base,weather:{kind:'clear',temp:k}},'hearth',10+i*140,180,128);text(l,10+i*140,174)});
['birthday','newjob','moving','loss','sobriety','custom'].forEach((k,i)=>{sq({...base,milestone:{kind:k}},'hearth',10+i*140,340,128);text(k,10+i*140,334)});
sq({...base,mark:'remember'},'hearth',850,340,128);sq({...base,mark:'hard',feeling:'sad'},'hearth',990,340,128);sq({...base,mend:true},'hearth',1130,340,128);
Q.FEELINGS.forEach(([k,l],i)=>{sq({...base,feeling:k,weather:{kind:'snow',temp:'cold'}},'hearth',10+i*140,500,128);text(l,10+i*140,494)});
Q.FILLED.forEach(([k,l],i)=>{sq({...base,filled:[k],weather:{kind:'cloudy',temp:'warm'}},'hearth',10+i*140,660,128);text(l,10+i*140,654)});
const two=(a,b,w)=>Q.makeDay('2027-04-05',[{id:1,e:{...base,...a,weather:w}},{id:2,e:{...base,...b,weather:w}}],'hearth').sq;
[[{feeling:'joyful'},{feeling:'sad'},{kind:'rain',temp:'cold'}],[{feeling:'good',mark:'remember'},{feeling:'tired',filled:['rest']},{kind:'clear',temp:'warm'}],[{milestone:{kind:'birthday'}},{milestone:{kind:'newjob'}},{kind:'partly',temp:'hot'}],[{milestone:{kind:'loss'}},{feeling:'worried',filled:['family']},{kind:'snow',temp:'freezing'}],[{feeling:'calm'},{feeling:'calm'},{kind:'wind',temp:'mild'}],[{mark:'hard'},{mark:'hard',feeling:'sad'},{kind:'cloudy',temp:'mild'}]].forEach(([a,b,w],i)=>sq(two(a,b,w),'',10+i*140,820,128));`);
await run('palettes', `const {year,entries}=sampleYear(2027);Object.entries(Q.PALETTES).forEach(([id,P],k)=>{const X=20+(k%3)*490,Y=24+(k>>1>>1<<1>>1)*0+Math.floor(k/3)*530;text(P.name,X,Y-6);for(const [n,e] of entries){const [x,y]=Q.CELLS[n-1];sq(e,id,X+x*24,Y+y*24,24)}});`);
b.close(); s.close();
