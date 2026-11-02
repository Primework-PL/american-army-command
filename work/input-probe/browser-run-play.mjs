// Gameplay check in headless Chrome: launcher.html?map=<map> -> register -> Play -> original map loads in the worker.
// Then screenshots, engine console queries (pawn location, frozen state, game type), hold W, fire, and report one JSON line.
// Usage: node browser-run-play.mjs <out dir> [map, e.g. Urban_Assault or Urban_Assault?listen] [seconds to wait for the map]
// Needs headless Chrome with DevTools on 127.0.0.1:9333 and serve-isolated.py (AAC_LAUNCHER_URL, default port 8767).
import fs from 'node:fs';
const out=process.argv[2]||'.';const map=process.argv[3]||process.env.AAC_MAP||'Urban_Assault';const waitMap=Number(process.argv[4]||420);
const base=process.env.AAC_LAUNCHER_URL||'http://127.0.0.1:8767/launcher.html';
const v=await (await fetch('http://127.0.0.1:9333/json/version')).json();
const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const pending=new Map();
const send=(method,params={},sessionId)=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params,sessionId}));});
await new Promise(r=>ws.onopen=r);ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result??m.error);pending.delete(m.id);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
// Hard limit for the whole run (AAC_RUN_LIMIT seconds, default 900): a page that stops answering must not stall the
// translation loop; the tab is closed and the result says so.
setTimeout(async()=>{try{await Promise.race([send('Target.closeTarget',{targetId}),new Promise(r=>setTimeout(r,3000))]);}catch{}
 console.log(JSON.stringify({map,status:'Game stopped: runner time limit (page not answering)',steps:[],logs:[]}));process.exit(0);},Number(process.env.AAC_RUN_LIMIT||900)*1000).unref();
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},sessionId);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sessionId);return r.result?.value??r.exceptionDetails?.exception?.description??r.exceptionDetails?.text;};
const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png'},sessionId);if(s?.data)fs.writeFileSync(`${out}/${name}.png`,Buffer.from(s.data,'base64'));};
const key=async(type,code,key,vk)=>send('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:vk},sessionId);
const tap=async(code,k,vk,ms=120)=>{await key('keyDown',code,k,vk);await sleep(ms);await key('keyUp',code,k,vk);};
const exec=async command=>ev(`(async()=>{const n=(window.aaExec||[]).length;aaConsole(${JSON.stringify(command)});for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec[window.aaExec.length-1];}return {ok:false,error:'timeout'};})()`);
const lines=r=>(r?.lines||[]).filter(l=>!/^\d+\) Class /.test(l)).slice(0,6);
const fps=()=>ev(`(document.querySelector('#gameStatus .fps')?.textContent||'')`);
const status=()=>ev(`document.querySelector('#gameStatus').textContent`);
const report={map,steps:[]};const step=(name,data)=>{report.steps.push({name,t:Math.round(performance.now()/1000),...data});};
await send('Page.navigate',{url:base+'?map='+encodeURIComponent(map)+(process.env.AAC_AUDIO==='0'?'&audio=0':'')},sessionId);await sleep(2500);
await ev("localStorage.setItem('aaLang','en')");
const user='P_'+Math.random().toString(36).slice(2,9),pass=Math.random().toString(36).slice(2)+'Aa1!';
await ev(`document.querySelector('#playOnline').click()`);await sleep(400);
await ev(`(async()=>{document.querySelector('[data-tab=register]').click();const f=document.querySelector('#authForm');f.username.value=${JSON.stringify(user)};f.password.value=${JSON.stringify(pass)};f.requestSubmit();await new Promise(r=>setTimeout(r,2500));})()`);
await ev(`document.querySelector('#playGo').click()`);
let live=false;for(let i=0;i<waitMap/2&&!live;i++){await sleep(2000);live=/fps/.test(await status());if(/stopped|zatrzymana/i.test(await status()))break;}
step('live',{live,status:await status()});
if(live){
 // Give the level time to load and the round to start (AGP delays the round start), sampling fps on the way.
 for(const s of [10,30,60]){await sleep(s===10?10000:(s===30?20000:30000));await shot('play-'+s+'s');step('wait '+s+'s',{fps:await fps(),status:(await status()).slice(0,200)});}
 for(const q of ['GETALL GameInfo Class','GETALL LevelInfo Title','GETALL PlayerController bFrozen','GETALL PlayerController Pawn','GETALL Pawn Location','GETALL GameReplicationInfo bMatchHasBegun'])step(q,{lines:lines(await exec(q))});
 await ev(`document.querySelector('#screen').focus()`);
 // Optional scripted steps (AAC_ACTIONS, ';'-separated): exec:<console command> | key:<KeyboardEvent.code> |
 // click:<x>,<y> (game coordinates of the 1024x768 screen) | wait:<seconds> | shot:<name> | q:<console query>
 const toPage=async(x,y)=>ev(`(()=>{const r=document.querySelector('#screen').getBoundingClientRect();return [r.left+${x}*r.width/1024,r.top+${y}*r.height/768];})()`);
 const VK={Enter:13,Escape:27,Space:32,F1:112,F2:113,F3:114,F4:115,KeyW:87,KeyA:65,KeyS:83,KeyD:68,KeyR:82,KeyG:71,Digit1:49,Digit2:50,Digit3:51,Digit4:52,Tab:9};
 for(const action of (process.env.AAC_ACTIONS||'').split(';').map(x=>x.trim()).filter(Boolean)){
  const [kind,...rest]=action.split(':');const arg=rest.join(':');
  // q:<command>~<regex> keeps only matching output lines (e.g. one actor out of hundreds)
  if(kind==='exec'||kind==='q'){const [cmd,filter]=arg.split('~');const r=await exec(cmd);const lines=(r?.lines||[]).filter(l=>!filter||new RegExp(filter,'i').test(l));step(action,{lines:lines.slice(0,filter?40:8),...(r&&r.ok===false?{error:r.error}:{})});}
  else if(kind==='props'){const r=await ev(`(async()=>{const n=(window.aaExec||[]).length;aaProps(...${JSON.stringify(arg.split('~'))});for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec[window.aaExec.length-1];}return null;})()`);step(action,{lines:r?.lines||[]});}
  else if(kind==='key'){await ev(`document.querySelector('#screen').focus()`);await tap(arg,arg.replace(/^Key|^Digit/,'').toLowerCase(),VK[arg]||0,150);step(action,{});}
  else if(kind==='click'){const [x,y]=arg.split(',').map(Number);const [px,py]=await toPage(x,y);await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:px,y:py},sessionId);await sleep(200);
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x:px,y:py,button:'left',clickCount:1},sessionId);await sleep(150);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:px,y:py,button:'left',clickCount:1},sessionId);step(action,{});}
  else if(kind==='sockets'){const r=await ev(`(async()=>{const n=(window.aaExec||[]).length;aaSockets();for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec[window.aaExec.length-1].lines[0];}return null;})()`);step(action,{lines:[r]});}
  // gclick:x,y clicks the original menu cursor at game coordinates (the cursor follows mouse deltas x MenuMouseSens 1.25):
  // push it into the top-left corner, move to the target, press and release in separate frames.
  else if(kind==='gclick'){const [x,y]=arg.split(',').map(Number);await ev(`(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<24;i++){aaInput({kind:'move',dx:-60,dy:-45,x:0,y:0});await w(16);}await w(120);const tx=${x}/1.25,ty=${y}/1.25,n=Math.max(1,Math.ceil(Math.max(Math.abs(tx),Math.abs(ty))/30));let sx=0,sy=0;for(let i=1;i<=n;i++){const nx=Math.round(tx*i/n),ny=Math.round(ty*i/n);aaInput({kind:'move',dx:nx-sx,dy:ny-sy,x:0,y:0});sx=nx;sy=ny;await w(16);}await w(300);aaInput({kind:'button',button:0,down:true});await w(250);aaInput({kind:'button',button:0,down:false});})()`);step(action,{});}
  else if(kind==='input'){const r=await ev(`(async()=>{const n=(window.aaExec||[]).length;aaInput({kind:'input',id:Date.now()});for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec[window.aaExec.length-1].lines[0];}return null;})()`);step(action,{lines:[r]});}
  // hold:<code>:<seconds> keeps a key down (movement), e.g. hold:KeyW:3
  else if(kind==='hold'){const [code,secs]=arg.split(':');await ev(`document.querySelector('#screen').focus()`);await key('keyDown',code,code.replace(/^Key|^Digit/,'').toLowerCase(),VK[code]||0);await sleep(Number(secs||2)*1000);await key('keyUp',code,code.replace(/^Key|^Digit/,'').toLowerCase(),VK[code]||0);step(action,{});}
  // move:dx,dy[,n] sends n relative mouse moves (game cursor / look), e.g. move:40,0,5
  else if(kind==='move'){const [dx,dy,n]=arg.split(',').map(Number);await ev(`(async()=>{for(let i=0;i<${n||1};i++){aaInput({kind:'move',dx:${dx},dy:${dy},x:0,y:0});await new Promise(r=>setTimeout(r,120));}})()`);step(action,{});}
  else if(kind==='find'){const r=await ev(`(async()=>{const n=(window.aaExec||[]).length;aaInput({kind:'findScript',text:${JSON.stringify(arg)},id:Date.now()});for(let i=0;i<600;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec[window.aaExec.length-1].lines[0];}return null;})()`);step(action,{lines:[r]});}
  else if(kind==='audio')step(action,{state:await ev(`window.aaAudioState?.()`)});
  else if(kind==='wait')await sleep(Number(arg)*1000);
  else if(kind==='shot'){await shot(arg);step(action,{});}
 }
 // Hold W for 3 s, then compare the pawn location.
 const before=lines(await exec('GETALL Pawn Location'));await key('keyDown','KeyW','w',87);await sleep(3000);await key('keyUp','KeyW','w',87);await sleep(500);
 const after=lines(await exec('GETALL Pawn Location'));step('move forward',{before,after});await shot('play-moved');
 // Fire: press the left button on the canvas.
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:720,y:470,button:'left',clickCount:1},sessionId);await sleep(400);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:720,y:470,button:'left',clickCount:1},sessionId);await sleep(1500);
 step('fire',{ammo:lines(await exec('GETALL Weapon AmmoAmount')),status:(await status()).slice(0,200)});await shot('play-fired');
}
if(process.env.AAC_GREP)report.grep=await ev(`(window.aaLog||[]).filter(l=>new RegExp(${JSON.stringify(process.env.AAC_GREP)},'i').test(l)).slice(-60)`);
report.status=await status();report.logs=await ev('(window.aaLog||[]).slice(-40)');
console.log(JSON.stringify(report));
await send('Target.closeTarget',{targetId});ws.close();process.exit(0);
