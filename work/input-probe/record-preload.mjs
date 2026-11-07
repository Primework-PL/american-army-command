// Record preload lists (preload/<Map>.json): open each map in free roam in a Chrome with remote debugging, wait until
// the game runs, and save the game-file pages the engine read, in first-use order (window.aaPages -> 'pages' reply).
// Usage: AAC_TEST_USER=.. AAC_TEST_PASS=.. node record-preload.mjs [--origin http://127.0.0.1:8767] [--cdp 9333] [--force] Map1 Map2 ... | --all
//   (AAC_TEST_USER/PASS: a throwaway account on that launcher; the page shows the sign-in window first since 4 Nov)
// --all records every map of the free-roam list that has no list yet. A map that does not reach the running game
// within 4 minutes is skipped. Lists are written next to this script.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));const args=process.argv.slice(2);const opt=(k,d)=>{const i=args.indexOf(k);if(i<0)return d;const v=args[i+1];args.splice(i,2);return v;};
const origin=opt('--origin','http://127.0.0.1:8767'),cdp=opt('--cdp','9333');const force=args.includes('--force');const all=args.includes('--all');const from=opt('--from','');let maps=args.filter(a=>!a.startsWith('--'));
const v=await (await fetch('http://127.0.0.1:'+cdp+'/json/version')).json();const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const pend=new Map();
const send=(m,params={},s)=>new Promise(r=>{const n=++id;pend.set(n,r);setTimeout(()=>r({timeout:m}),30000);ws.send(JSON.stringify({id:n,method:m,params,sessionId:s}));});
await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m.result??m.error);pend.delete(m.id);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function record(map){
 const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sessionId);return r.result?.value;};
 try{
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false},sessionId);
  await send('Page.navigate',{url:origin+'/launcher.html?renderer=webgl&audio=0#training'},sessionId);await sleep(3500);
  // play gate (owner, 4 Nov): the launcher shows the sign-in window first; sign in with AAC_TEST_USER / AAC_TEST_PASS
  if(process.env.AAC_TEST_USER){const gated=await ev(`!!document.getElementById('authName')?.offsetParent`);
   if(gated){await ev(`(()=>{document.getElementById('authName').value=${JSON.stringify(process.env.AAC_TEST_USER)};document.getElementById('authPass').value=${JSON.stringify(process.env.AAC_TEST_PASS||'')};document.getElementById('authSubmit').click();})()`);await sleep(4000);
    await send('Page.navigate',{url:origin+'/launcher.html?renderer=webgl&audio=0#training'},sessionId);await sleep(3500);}}
  await ev(`(()=>{const b=[...document.querySelectorAll('[data-hub],button,a')].find(x=>/training/i.test(x.dataset?.hub||'')||x.textContent.trim().toLowerCase()==='training');b&&b.click();})()`);await sleep(1500);
  await ev(`(()=>{const b=[...document.querySelectorAll('#trainingNav button')].find(x=>/free roam/i.test(x.textContent));b&&b.click();})()`);await sleep(1500);
  const ok=await ev(`(()=>{const q=document.querySelector('.fr-search');q.value=${JSON.stringify(map)};q.dispatchEvent(new Event('input'));const c=[...document.querySelectorAll('.fr-card')].find(c=>c.querySelector('.fr-file')?.textContent===${JSON.stringify(map)});c&&c.click();return !!c;})()`);
  if(!ok)return console.log(map,': not in the free-roam list');
  const t0=Date.now();let running=false,last='';while(Date.now()-t0<240000){await sleep(2000);const st=await ev(`JSON.stringify({p:document.querySelector('#progressText')?.textContent,d:document.querySelector('#progressDetail')?.textContent?.slice(0,200),s:document.querySelector('#gameStatus')?.textContent||'',pv:document.querySelector('#download')?.classList.contains('hidden')})`)||'';if(/"pv":true/.test(st)&&/fps/.test(st)){running=true;break;}last=st;if(process.env.DEBUG)console.log(map,Math.round((Date.now()-t0)/1000)+'s',st);if(/stopped|Zatrzymano/i.test(st))break;}
  if(!running)return console.log(map,': did not start, skipped',(/"d":"([^"]{0,160})/.exec(last)||[])[1]||'');
  await sleep(5000);// first frames still open a few packages
  const pages=await ev(`new Promise(r=>{const n=(window.aaExec||[]).length;aaPages();const t=setInterval(()=>{const x=(window.aaExec||[]).slice(n).find(e=>e.command==='pages');if(x){clearInterval(t);r(JSON.parse(x.lines[0]));}},200);setTimeout(()=>r(null),20000);})`);
  if(!pages?.used?.length)return console.log(map,': no page list');
  fs.writeFileSync(path.join(here,'preload',map+'.json'),JSON.stringify({map,pageSize:1<<20,source:'free roam load, '+new Date().toISOString().slice(0,10),pages:pages.used}));
  console.log(map,':',pages.used.length,'pages, game running after',Math.round((Date.now()-t0)/1000),'s');
 }finally{await send('Target.closeTarget',{targetId});await sleep(1500);}
}
if(all){const src=fs.readFileSync(path.join(here,'launcher/launcher.js'),'utf8');const m=/FREE_ROAM_MAPS=(\[[\s\S]*?\]);/.exec(src);maps=[...new Set([...m[1].matchAll(/\['([A-Za-z0-9_]+)'/g)].map(x=>x[1]))];}
if(from)maps=maps.slice(Math.max(0,maps.indexOf(from)));
for(const map of maps){if(!/^[A-Za-z0-9_]+$/.test(map))continue;if(!force&&fs.existsSync(path.join(here,'preload',map+'.json'))){console.log(map,': has a list');continue;}await record(map);}
process.exit(0);
