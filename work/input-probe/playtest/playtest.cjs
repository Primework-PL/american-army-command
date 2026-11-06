// Automatic playability test (owner, 6 Nov 2026): headless browser-engine bots join a live server and the engine itself
// says whether the game is playable - team, pawn, weapon in hands, ammo, a shot uses ammo, reload, respawn (deathmatch).
// The bots use the production page and game files; only their own copy of gpu-init-worker.mjs gets worker-probe.js
// appended (players never get it). Unsigned bots are kicked by PAC on official servers, so today it runs on servers that
// allow guests (Scoreboard Preview with its password, unofficial ones).
//
//   electron work/input-probe/playtest/playtest.cjs --server test [--password 12345] [--clients 2] [--wait 90] [--out DIR]
//     --server: a kind from /api/servers (mapvote, coop, ffa, test), a name part, or an address (10.88.0.5)
// Prints one line per check and bot, writes DIR/playtest-<time>.json and a screenshot per bot. Exit code 1 if a check fails.
const {app,BrowserWindow,protocol,net}=require('electron');const fs=require('fs');const path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0&&process.argv[i+1]!==undefined?process.argv[i+1]:d;};
const SERVER=arg('server','test'),PASSWORD=arg('password',''),CLIENTS=Math.max(1,Math.min(4,Number(arg('clients',2))||2)),WAIT=Number(arg('wait',90))||90;
const OUT=arg('out',path.join(require('os').tmpdir(),'aao285-playtest'));fs.mkdirSync(OUT,{recursive:true});
const PROBE=fs.readFileSync(path.join(__dirname,'worker-probe.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pick=/joined|kick|Kick|team|Team|Restart|killed|died|SetTeamClass|Recruit|Accessed None|Critical|STOPPED|reject/;

async function resolveServer(){const j=await (await net.fetch('https://play.aao285.gg/api/servers')).json();const q=SERVER.toLowerCase();
 const s=j.servers.find(x=>x.address===SERVER)||j.servers.find(x=>x.kind===q)||j.servers.find(x=>x.name.toLowerCase().includes(q));
 if(!s)throw new Error('no server '+SERVER+' in /api/servers');return s;}

const page=(i,address)=>`(async()=>{
 let user=await (await fetch('/User.ini')).text();
 const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');user=re.test(user)?user.replace(re,k+'='+v):user.replace(/^\\[AGP\\.HumanController\\]\\s*$/m,m=>m+'\\n'+k+'='+v);};
 set('sSavedUserName','playtest${i+1}');set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');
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
 return {i,win,js,probe:()=>js(`window.__tq({op:'probe'})`),exec:c=>js(`window.__tq({op:'exec',command:${JSON.stringify(c)}})`),log:()=>js('window.__g.log.splice(0)')};}

const ammoOf=w=>w?Object.entries(w).filter(([k,v])=>typeof v==='number'&&/ammo|clip|round|mag|load/i.test(k)):[];
const isGun=w=>!!w&&!/^Throw_|Binoc|Grenade/i.test(w.class||'')&&!/WaitingForReplication/i.test(w.state||'');

app.whenReady().then(async()=>{
 protocol.handle('https',async req=>{const u=new URL(req.url);
  if(u.host==='play.aao285.gg'&&u.pathname==='/gpu-init-worker.mjs'){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   // same headers as the original (cross-origin isolation: COEP / COOP / CORP), only the body changes
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);h.set('content-type','text/javascript');
   return new Response((await r.text())+'\n'+PROBE,{status:200,headers:h});}
  return net.fetch(req,{bypassCustomProtocolHandlers:true});});
 const srv=await resolveServer();const address=srv.address+(PASSWORD?'?password='+PASSWORD:'');
 console.log(`server: ${srv.name} (${srv.kind||'?'}, ${srv.class}) ${srv.address}`);
 const bots=[];for(let i=0;i<CLIENTS;i++){bots.push(await bot(i,address));await sleep(6000);}
 const report={server:{name:srv.name,kind:srv.kind,address:srv.address,class:srv.class},at:new Date().toISOString(),bots:[]};
 const logs=bots.map(()=>[]);const pull=async()=>{for(const b of bots)for(const l of await b.log())if(pick.test(l))logs[b.i].push(l.slice(0,200));};
 // 1. wait until each bot is alive (or the time runs out)
 const t0=Date.now();const first=bots.map(()=>null);
 while(Date.now()-t0<WAIT*1000&&first.some(x=>!x)){await sleep(3000);await pull();
  for(const b of bots)if(!first[b.i]){const p=await b.probe();if(p.stage==='alive')first[b.i]={...p,afterS:Math.round((Date.now()-t0)/1000)};else b.last=p;}}
 await sleep(5000);
 for(const b of bots){const r={bot:'playtest'+(b.i+1),checks:[]};const ok=(name,pass,info)=>r.checks.push({name,pass:!!pass,info});
  const spawn=first[b.i];ok('joined and spawned',spawn,spawn?`after ${spawn.afterS} s, team ${spawn.team}`:`last state: ${JSON.stringify(b.last||{}).slice(0,160)}`);
  // --netspeed N: the bot raises its own bandwidth after the spawn (tells starved replication from other causes)
  if(spawn&&arg('netspeed')){r.netspeed=await b.exec('p:netspeed '+Number(arg('netspeed')));await sleep(10000);}
  if(spawn){const p1=await b.probe();r.spawn=spawn;r.ready=p1;
   ok('weapon in hands',isGun(p1.weapon),p1.weapon?`${p1.weapon.class} (${p1.weapon.state})`:'none; inventory: '+(p1.inventory||[]).join(', '));
   const a1=ammoOf(p1.weapon);ok('ammo loaded',a1.some(([,v])=>v>0),a1.map(([k,v])=>k+'='+v).join(' ')||'no ammo fields');
   for(let k=0;k<3;k++){await b.exec('p:Fire');await sleep(350);}await sleep(600);const p2=await b.probe();r.afterFire=p2;
   const a2=ammoOf(p2.weapon);ok('a shot uses ammo',a1.some(([k,v])=>{const n=a2.find(x=>x[0]===k);return n&&n[1]<v;}),a2.map(([k,v])=>k+'='+v).join(' '));
   await b.exec('p:Reload');await sleep(3500);const p3=await b.probe();r.afterReload=p3;ok('weapon after reload',isGun(p3.weapon),p3.weapon?`${p3.weapon.class} (${p3.weapon.state})`:'none');
   if(srv.kind==='ffa'){await b.exec('p:Suicide');await sleep(7000);const p4=await b.probe();r.afterRespawn=p4;
    ok('respawn with a weapon',p4.stage==='alive'&&isGun(p4.weapon),`${p4.stage}, ${p4.weapon?p4.weapon.class:'no weapon'}; inventory: ${(p4.inventory||[]).join(', ')}`);}}
  await pull();r.log=logs[b.i];
  fs.writeFileSync(path.join(OUT,`playtest-${b.i+1}.png`),(await b.win.webContents.capturePage()).toPNG());report.bots.push(r);}
 const file=path.join(OUT,`playtest-${Date.now()}.json`);fs.writeFileSync(file,JSON.stringify(report,null,1));
 let failed=0;for(const r of report.bots)for(const c of r.checks){if(!c.pass)failed++;console.log(`${c.pass?'PASS':'FAIL'}  ${r.bot}  ${c.name}  - ${c.info}`);}
 console.log(`report: ${file}`);app.exit(failed?1:0);});
setTimeout(()=>{console.log('FAIL  timeout');app.exit(2);},(WAIT+150)*1000);
