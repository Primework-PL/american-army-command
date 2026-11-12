// Screenshots of the in-game menu (Score / Weapon class / Team ...) from a package that is NOT live (owner, 12 Nov 2026:
// "rozne wersje przeswitow w full HD ... na roznych zakladkach ... zebym mogl ocenic i wybrac"). One headless
// browser-engine bot at 1920x1080 joins a test server that runs the same package; the bot's own page gets the package
// from a local file instead of play.aao285.gg (files.json size patched, byte ranges served), so players never see it.
// For every opacity value (AAOScore.Glass) and every tab key it saves <out>/<tab>-glass<value>.png.
//
//   electron work/input-probe/playtest/uishots.cjs --server "AAO285.gg | Dev" --password <pw> --package <AAO285UI.u>
//     [--glass 0,128,255,382] [--tabs F1,F2,F3] [--out DIR] [--wait 420] [--size 1920x1080]
//     [--clicks "ServerInfo:526,21;MatchStats:683,21;Help:803,21"]  tabs without a key: click at x,y, then a picture <name>-glass<value>.png
const {app,BrowserWindow,protocol,net}=require('electron');const fs=require('fs');const path=require('path');
app.commandLine.appendSwitch('force-device-scale-factor','1');
// UISHOTS_PROFILE=<folder>: this bot's own browser profile (two bots on one PC lock the shared default one: the second
// one's engine never starts); the first run in a new folder downloads the game files again
if(process.env.UISHOTS_PROFILE)app.setPath('userData',process.env.UISHOTS_PROFILE);
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0&&process.argv[i+1]!==undefined?process.argv[i+1]:d;};
const SERVER=arg('server','test'),PASSWORD=arg('password',process.env.PT_PASSWORD||''),WAIT=Number(arg('wait',420))||420;
const PACKAGE=arg('package','');const REL='System/AAO285UI.u';
const GLASS=String(arg('glass','0,128,255,382')).split(',').map(Number).filter(n=>n>=0&&n<=510);
const TABS=String(arg('tabs','F1,F2,F3')).split(',').map(x=>x.trim()).filter(Boolean);
const [W,H]=String(arg('size','1920x1080')).split('x').map(Number);
// format Name@XxY+Name@XxY (no ; or : in it: Git Bash on Windows rewrites such arguments as path lists and the start fails)
const CLICKS=String(arg('clicks','')).split('+').map(x=>x.trim()).filter(Boolean).map(x=>{const [name,rest]=x.split('@');const [xy,keys]=rest.split('~');const [cx,cy]=xy.split('x').map(Number);return {name,cx,cy,keys:(keys||'').split('.').filter(Boolean)};});
// Name@XxY~KeyZ.KeyI.KeyB : after the click these keys are pressed (typing into a box that the click focused)
// --set HeadCase=1+Skin=1 : integer properties of the live AAOScore object set before the pictures
const SETS=String(arg('set','')).split('+').map(x=>x.trim()).filter(Boolean).map(x=>x.split('='));
const ANY=process.argv.includes('--spectator-ok');  // the menu opens for a spectator too (a full preview server leaves no slot)
const OUT=arg('out',path.join(require('os').tmpdir(),'aao285-uishots'));fs.mkdirSync(OUT,{recursive:true});
const PROBE=fs.readFileSync(path.join(__dirname,'worker-probe.js'),'utf8')+`
;(()=>{const prev=self.onmessage;self.onmessage=async ev=>{const d=ev.data;
 if(d&&d.kind==='aacSet'){let n=0,err='';try{for(const o of liveSession.liveObjects(d.cls,[])){liveSession.setIntProperty(o.address,d.prop,d.value);n++;}}catch(e){err=String(e&&e.message||e);}
  self.postMessage({status:'AACTEST',id:d.id,n,err});return;}
 if(d&&d.kind==='aacDump'){let out=[],err='';try{out=liveSession.liveObjects(d.cls,d.props).map(o=>({path:o.path,values:o.values}));}catch(e){err=String(e&&e.message||e);}
  self.postMessage({status:'AACTEST',id:d.id,out,err});return;}
 return prev?prev(ev):undefined;};})();`;
const pkg=PACKAGE?fs.readFileSync(PACKAGE):null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const page=address=>`(async()=>{
 let user=await (await fetch('/User.ini')).text();
 const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');user=re.test(user)?user.replace(re,k+'='+v):user.replace(/^\\[AGP\\.HumanController\\]\\s*$/m,m=>m+'\\n'+k+'='+v);};
 set('sSavedUserName','uishots');set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');
 // the engine renders at the picture's size (the launcher does the same from its Resolution setting)
 let armyops=await (await fetch('/Default.ini')).text();
 for(const key of ['WindowedViewportX','FullscreenViewportX','MenuViewportX'])armyops=armyops.replace(new RegExp('^'+key+'=.*$','m'),key+'=${W}');
 for(const key of ['WindowedViewportY','FullscreenViewportY','MenuViewportY'])armyops=armyops.replace(new RegExp('^'+key+'=.*$','m'),key+'=${H}');
 document.body.innerHTML='';document.body.style.cssText='margin:0;background:#000;overflow:hidden';const c=document.createElement('canvas');c.width=${W};c.height=${H};c.style.cssText='position:fixed;left:0;top:0;width:${W}px;height:${H}px';document.body.appendChild(c);
 const off=c.transferControlToOffscreen();
 window.__g={log:[]};const w=new Worker(location.origin+'/gpu-init-worker.mjs',{type:'module'});window.__gw=w;
 w.addEventListener('message',e=>{const d=e.data||{};if(d.status==='LOG')window.__g.log.push(d.line);if(d.status==='LIVE_STOPPED'||d.status==='FAIL')window.__g.log.push('STOPPED '+(d.error||''));});
 let n=0;window.__tq=m=>new Promise(res=>{const id='t'+(++n);const h=e=>{if(e.data&&e.data.status==='AACTEST'&&e.data.id===id){w.removeEventListener('message',h);res(e.data);}};
  w.addEventListener('message',h);w.postMessage({kind:'aacTest',...m,id});setTimeout(()=>{w.removeEventListener('message',h);res({error:'timeout'});},8000);});
 window.__key=code=>{w.postMessage({kind:'key',code,down:true,repeat:false});setTimeout(()=>w.postMessage({kind:'key',code,down:false}),120);};
 w.postMessage({canvas:off,live:true,preloadMap:'Urban_Assault',audio:false,map:${JSON.stringify(address)},ini:{'User.ini':user,'ArmyOps.ini':armyops},renderer:'webgl',fpsLimit:30,width:${W},height:${H}},[off]);
 return true;})()`;
app.whenReady().then(async()=>{
 protocol.handle('https',async req=>{const u=new URL(req.url);
  if(u.host==='play.aao285.gg'&&u.pathname==='/gpu-init-worker.mjs'){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);h.set('content-type','text/javascript');
   return new Response((await r.text())+'\n'+PROBE,{status:200,headers:h});}
  // --local-avatars: this checkout's avatar-slot.mjs instead of the live one (avatars by name for the Tracker tab)
  if(process.argv.includes('--local-avatars')&&u.host==='play.aao285.gg'&&u.pathname==='/avatar-slot.mjs'){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);h.set('content-type','text/javascript');
   console.log('local avatar-slot.mjs served');return new Response('globalThis.aacPicDebug=true; '+fs.readFileSync(path.join(__dirname,'..','avatar-slot.mjs'),'utf8'),{status:200,headers:h});}
  // --sample-pics: in this bot's own browser only, a clan / player without pictures gets the launcher's sample images
  // (logo, banner) in its profile answer, to see the Tracker tab's picture slots; the server's data is not touched
  if(process.argv.includes('--sample-pics')&&u.host==='play.aao285.gg'&&/^\/api\/stats\/(clan|player)\//.test(u.pathname)){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);if(r.status!==200)return new Response(await r.text(),{status:r.status,headers:h});
   const j=await r.json(),img=(f,m)=>'data:'+m+';base64,'+fs.readFileSync(path.join(__dirname,'..','launcher','assets','img',f)).toString('base64');
   if(/\/clan\//.test(u.pathname)&&!j.logo)j.logo=img('aao285-emblem.png','image/png');if(!j.banner)j.banner=img('winter-fortress.jpg','image/jpeg');
   return new Response(JSON.stringify(j),{status:200,headers:h});}
  if(pkg&&u.host==='play.aao285.gg'&&u.pathname==='/files.json'){const r=await net.fetch(req,{bypassCustomProtocolHandlers:true});
   const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag'])h.delete(k);
   const j=await r.json();j[REL]=pkg.length;return new Response(JSON.stringify(j),{status:200,headers:h});}
  if(pkg&&u.host==='play.aao285.gg'&&decodeURIComponent(u.pathname)==='/raw-files/'+REL){
   // same isolation headers as a real game file; byte ranges as the page store asks for them
   const real=await net.fetch(new Request(req.url,{method:'HEAD'}),{bypassCustomProtocolHandlers:true}).catch(()=>null);
   const h=new Headers(real?real.headers:{});for(const k of ['content-length','content-encoding','etag','content-range','last-modified'])h.delete(k);
   h.set('content-type','application/octet-stream');h.set('accept-ranges','bytes');h.set('cache-control','no-store');
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range')||'');
   if(m){let a=m[1]===''?Math.max(0,pkg.length-Number(m[2])):Number(m[1]),b=m[1]!==''&&m[2]!==''?Math.min(Number(m[2]),pkg.length-1):pkg.length-1;
    if(a>b||a>=pkg.length)return new Response(null,{status:416,headers:h});
    h.set('content-range',`bytes ${a}-${b}/${pkg.length}`);return new Response(pkg.subarray(a,b+1),{status:206,headers:h});}
   return new Response(req.method==='HEAD'?null:pkg,{status:200,headers:(h.set('content-length',String(pkg.length)),h)});}
  return net.fetch(req,{bypassCustomProtocolHandlers:true});});
 const list=await (await net.fetch('https://play.aao285.gg/api/servers')).json();const q=SERVER.toLowerCase();
 const srv=list.servers.find(x=>x.address===SERVER)||list.servers.find(x=>x.kind===q)||list.servers.find(x=>x.name.toLowerCase().includes(q));
 if(!srv){console.log('FAIL no server '+SERVER);app.exit(2);return;}
 console.log(`server: ${srv.name} (${srv.kind||'?'}) ${srv.address}; package ${PACKAGE||'(live)'} ${pkg?pkg.length+' B':''}; ${W}x${H}`);
 const win=new BrowserWindow({width:W,height:H,show:false,useContentSize:true,enableLargerThanScreen:true,webPreferences:{offscreen:true}});win.setContentSize(W,H);
 await win.loadURL('https://play.aao285.gg/');await sleep(4000);const js=s=>win.webContents.executeJavaScript(s);
 await js(page(srv.address+(PASSWORD?'?password='+PASSWORD:'')));
 const shot=async name=>{const f=path.join(OUT,name+'.png');const img=await win.webContents.capturePage();fs.writeFileSync(f,img.toPNG());const s=img.getSize();console.log(`SHOT  ${f}  ${s.width}x${s.height}`);};
 const t0=Date.now();let on=null,last=null;
 while(Date.now()-t0<WAIT*1000&&!on){await sleep(3000);const p=await js(`window.__tq({op:'probe'})`);if(p.stage==='alive'||(ANY&&p.name&&/^(spectating|no pawn)$/.test(p.stage)))on=p;else last=p;}
 const tail=async()=>(await js('window.__g.log.splice(0)')).filter(l=>/STOPPED|Critical|mismatch|Connection|kicked|Failed|avatars/i.test(l)).slice(-6).join(' | ').slice(0,700);
 console.log(`${on?'PASS':'FAIL'}  joined  - ${on?`${on.stage} after ${Math.round((Date.now()-t0)/1000)} s, team ${on.team}`:JSON.stringify(last||{}).slice(0,200)}  ${await tail()}`);
 if(!on){await shot('not-joined');app.exit(1);return;}
 // a spectator is put on a team and spawned a little later (the menu closes at the spawn): wait for it, then settle
 for(let i=0;i<25&&on.stage!=='alive';i++){await sleep(3000);const p=await js(`window.__tq({op:'probe'})`);if(p.stage==='alive')on=p;}
 console.log('state before the pictures: '+on.stage);
 await sleep(12000);await shot('game');
 // the pointer away from the tabs and buttons (no tooltip, no hover)
 await js(`window.__gw.postMessage({kind:'move',locked:false,dx:0,dy:0,x:${Math.round(W/2)},y:${Math.round(H*0.955)}})`);
 // the menu page object exists only once the menu was opened: open it first, then set its properties
 if(SETS.length){await js(`window.__key('F1')`);await sleep(2600);}
 for(const [prop,value] of SETS){const r=await js(`window.__tq({kind:'aacSet',cls:'AAOScore',prop:${JSON.stringify(prop)},value:${Number(value)}})`);console.log(`set ${prop}=${value}: ${JSON.stringify({n:r.n,err:r.err,error:r.error})}`);}
 if(SETS.length){await js(`window.__key('Escape')`);await sleep(1200);}  // closed again: the first tab key below opens it
 for(const g of GLASS){
  const r=await js(`window.__tq({kind:'aacSet',cls:'AAOScore',prop:'Glass',value:${g}})`);console.log(`glass ${g}: ${JSON.stringify({n:r.n,err:r.err,error:r.error})}`);
  for(const tab of TABS){await js(`window.__key(${JSON.stringify(tab)})`);await sleep(2600);await shot(`${tab}-glass${g}`);}
  // tabs that have no key: a real click on the tab, then the pointer goes back to the empty part of the bottom bar
  for(const c of CLICKS){
   await js(`window.__gw.postMessage({kind:'move',locked:false,dx:0,dy:0,x:${c.cx},y:${c.cy}})`);await sleep(400);
   await js(`window.__gw.postMessage({kind:'button',button:0,down:true})`);await sleep(120);await js(`window.__gw.postMessage({kind:'button',button:0,down:false})`);await sleep(500);
   for(const k of c.keys){await js(`window.__key(${JSON.stringify(k)})`);await sleep(260);}
   await js(`window.__gw.postMessage({kind:'move',locked:false,dx:0,dy:0,x:${Math.round(W/2)},y:${Math.round(H*0.955)}})`);await sleep(2400);await shot(`${c.name}-glass${g}`);}
 }
 if(process.argv.includes('--local-avatars')){const r=await js(`window.__tq({kind:'aacDump',cls:'AAOAvatars',props:['WantId','ReadyId','WantName']})`);console.log('avatars: '+JSON.stringify(r.out||r).slice(0,500));
  const q=await js(`window.__tq({kind:'aacDump',cls:'AAOPicture',props:['WantId','ReadyId','WantName','Kind','PicW','PicH','Slot']})`);console.log('pictures: '+JSON.stringify((q.out||q)).slice(0,1500));}
 if(process.argv.includes('--sample-pics')){const r=await js(`Promise.race([fetch('/api/stats/clan/WPi').then(async r=>{const j=await r.json();return [r.status,typeof j.logo,(j.logo||'').length,(j.banner||'').length];}).catch(e=>'ERR '+e),new Promise(r=>setTimeout(()=>r('TIMEOUT'),8000))])`);console.log('clan fetch: '+JSON.stringify(r));console.log('raw log: '+JSON.stringify((await js('window.__g.log.slice(-40)')).filter(l=>/pic|avatar/i.test(l)).slice(-8)));}
 await js(`window.__key('Escape')`);await sleep(800);console.log('log: '+await tail());console.log('done, out: '+OUT);app.exit(0);});
setTimeout(()=>{console.log('FAIL  timeout');app.exit(2);},(WAIT+200)*1000);
