// Map vote from the game console, end to end (owner, 12 Nov 2026): two headless browser-engine bots join a server that
// allows guests (the password-protected test server) and type the console commands the way a player does ("p:" = the
// viewport's own Exec, like the in-game console): maplist, votemap, yes. What the server did with them is read from its
// journal (lines 'AACCmd <name> :: ...', 'map vote: ...'); this script prints what each bot's engine logged and saves a
// screenshot per bot after the list was asked (private lines show in the asker's message area only).
// Like playtest.cjs the bots use the production page and files, only their own copy of the worker gets worker-probe.js.
//
//   electron work/input-probe/playtest/votetest.cjs --server test --password <pw> [--out DIR]
//     [--plan "a:maplist;a:votemap 2;b:yes;wait:120;probe"]   own steps: a: / b: = a console command of bot 1 / 2,
//     wait:<seconds>, probe (what each bot's engine says: stage, team, pawn), shot:<tag> (a screenshot per bot)
const {app,BrowserWindow,protocol,net}=require('electron');const fs=require('fs');const path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0&&process.argv[i+1]!==undefined?process.argv[i+1]:d;};
const SERVER=arg('server','test'),PASSWORD=arg('password',process.env.PT_PASSWORD||''),WAIT=Number(arg('wait',150))||150;
const OUT=arg('out',path.join(require('os').tmpdir(),'aao285-votetest'));fs.mkdirSync(OUT,{recursive:true});
const PROBE=fs.readFileSync(path.join(__dirname,'worker-probe.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const page=(i,address)=>`(async()=>{
 let user=await (await fetch('/User.ini')).text();
 const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');user=re.test(user)?user.replace(re,k+'='+v):user.replace(/^\\[AGP\\.HumanController\\]\\s*$/m,m=>m+'\\n'+k+'='+v);};
 set('sSavedUserName','votetest${i+1}');set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');
 document.body.innerHTML='';const c=document.createElement('canvas');c.width=1024;c.height=768;c.style.cssText='position:fixed;left:0;top:0;width:1024px;height:768px';document.body.appendChild(c);
 const off=c.transferControlToOffscreen();
 window.__g={log:[]};const w=new Worker(location.origin+'/gpu-init-worker.mjs',{type:'module'});window.__gw=w;
 w.addEventListener('message',e=>{const d=e.data||{};if(d.status==='LOG')window.__g.log.push(d.line);if(d.status==='LIVE_STOPPED'||d.status==='FAIL')window.__g.log.push('STOPPED '+(d.error||''));});
 let n=0;window.__tq=m=>new Promise(res=>{const id='t'+(++n);const h=e=>{if(e.data&&e.data.status==='AACTEST'&&e.data.id===id){w.removeEventListener('message',h);res(e.data);}};
  w.addEventListener('message',h);w.postMessage({...m,kind:'aacTest',id});setTimeout(()=>{w.removeEventListener('message',h);res({error:'timeout'});},8000);});
 w.postMessage({canvas:off,live:true,preloadMap:'Urban_Assault',audio:false,map:${JSON.stringify(address)},ini:{'User.ini':user},renderer:'webgl',fpsLimit:30},[off]);
 return true;})()`;
async function bot(i,address){const win=new BrowserWindow({width:1024,height:768,show:false,webPreferences:{offscreen:true}});
 await win.loadURL('https://play.aao285.gg/');await sleep(4000);const js=s=>win.webContents.executeJavaScript(s);await js(page(i,address));
 return {i,name:'votetest'+(i+1),win,js,probe:()=>js(`window.__tq({op:'probe'})`),exec:c=>js(`window.__tq({op:'exec',command:${JSON.stringify(c)}})`),log:()=>js('window.__g.log.splice(0)'),
  shot:async tag=>{const f=path.join(OUT,`votetest${i+1}-${tag}.png`);fs.writeFileSync(f,(await win.webContents.capturePage()).toPNG());return f;}};}
app.whenReady().then(async()=>{
 protocol.handle('https',async req=>{const u=new URL(req.url);
  if(u.host==='play.aao285.gg'&&u.pathname==='/gpu-init-worker.mjs'){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);h.set('content-type','text/javascript');
   return new Response((await r.text())+'\n'+PROBE,{status:200,headers:h});}
  return net.fetch(req,{bypassCustomProtocolHandlers:true});});
 const list=await (await net.fetch('https://play.aao285.gg/api/servers')).json();const q=SERVER.toLowerCase();
 const srv=list.servers.find(x=>x.address===SERVER)||list.servers.find(x=>x.kind===q)||list.servers.find(x=>x.name.toLowerCase().includes(q));
 if(!srv){console.log('FAIL no server '+SERVER);app.exit(2);return;}
 console.log(`server: ${srv.name} (${srv.kind||'?'}, ${srv.class}) ${srv.address}`);
 const address=srv.address+(PASSWORD?'?password='+PASSWORD:'');
 const bots=[];for(let i=0;i<Math.max(1,Math.min(2,Number(arg('clients',2))||2));i++){bots.push(await bot(i,address));await sleep(6000);}
 const logs=bots.map(()=>[]);const pull=async()=>{for(const b of bots)for(const l of await b.log())logs[b.i].push(String(l).slice(0,240));};
 const t0=Date.now();const on=bots.map(()=>null);
 while(Date.now()-t0<WAIT*1000&&on.some(x=>!x)){await sleep(3000);await pull();
  for(const b of bots)if(!on[b.i]){const p=await b.probe();if(p.name&&/^(alive|no pawn|spectating|connected)$/.test(p.stage))on[b.i]=p;else b.last=p;}}
 for(const b of bots)console.log(`${on[b.i]?'PASS':'FAIL'}  ${b.name}  connected  - ${on[b.i]?`${on[b.i].stage}, name ${on[b.i].name}, after ${Math.round((Date.now()-t0)/1000)} s`:JSON.stringify(b.last||{}).slice(0,200)}`);
 if(on.some(x=>!x)){await pull();for(const b of bots)console.log(b.name+' last log: '+logs[b.i].slice(-8).join(' | '));app.exit(1);return;}
 await sleep(4000);await pull();for(const l of logs)l.length=0;
 const step=async(b,command,waitMs=2500)=>{const r=await b.exec('p:'+command);await sleep(waitMs);await pull();
  console.log(`STEP  ${b.name}  ${command}  -> ${JSON.stringify(r).slice(0,300)}`);
  for(const x of bots){const got=logs[x.i].splice(0).filter(l=>!/^\s*$/.test(l));console.log(`  ${x.name} log (${got.length}): ${got.slice(-14).join(' | ').slice(0,1500)}`);}};
 const [a,b]=bots;
 const PLAN=arg('plan','');
 if(PLAN){
  for(const raw of PLAN.split(';').map(x=>x.trim()).filter(Boolean)){const i=raw.indexOf(':'),k=i<0?raw:raw.slice(0,i),v=i<0?'':raw.slice(i+1).trim();
   if(k==='a'||k==='b')await step(k==='a'?a:b,v,3000);
   else if(k==='wait'){await sleep((Number(v)||10)*1000);await pull();for(const x of bots)console.log(`  ${x.name} during the wait: ${logs[x.i].splice(0).filter(l=>/Console Message|Bringing Level|STOPPED|Critical|Connection|Welcome|kicked/i.test(l)).slice(-8).join(' | ').slice(0,1200)}`);}
   else if(k==='probe'){for(const x of bots){const p=await x.probe();console.log(`PROBE ${x.name}  ${JSON.stringify({stage:p.stage,name:p.name,team:p.team,pawn:p.pawn,health:p.health,weapon:p.weapon&&p.weapon.class,error:p.error}).slice(0,300)}`);}}
   else if(k==='shot'){for(const x of bots)console.log('SHOT  '+await x.shot(v||'plan'));}}
  console.log('done, out: '+OUT);app.exit(0);return;}
 await step(a,'maplist');console.log('SHOT  '+await a.shot('maplist')+'  '+await b.shot('maplist'));
 await step(a,'maplist 2');
 await step(a,'mutate maplist');
 await step(a,'yes');
 await step(a,'votemap 1',3000);console.log('SHOT  '+await a.shot('votemap')+'  '+await b.shot('votemap'));
 await step(a,'votemap 2');
 await step(b,'yes',6000);console.log('SHOT  '+await b.shot('yes'));
 await sleep(15000);await pull();for(const x of bots)console.log(`  ${x.name} after the vote: ${logs[x.i].splice(0).filter(l=>/Level|map|Map|travel|Bringing|STOPPED/.test(l)).slice(-6).join(' | ').slice(0,900)}`);
 console.log('done, out: '+OUT);app.exit(0);});
setTimeout(()=>{console.log('FAIL  timeout');app.exit(2);},(WAIT+Number(arg('budget',240)))*1000);
