// In-game scoreboard check (browser engine): headless Chrome joins the first server of a local launcher with a throwaway
// account, waits for the game, presses Esc (game menu, Score tab first) and takes screenshots; prints the worker's
// [scoreboard] / error log lines. Hook success is a smoke check only: inspect screenshots for visual correctness. args: <outdir> [launcherPort] [cdpPort]
import fs from 'node:fs';import {spawn} from 'node:child_process';
const [out,lport='8941',cport='9891']=process.argv.slice(2);
if(!out)throw new Error('Usage: node browser-scoreboard-check.mjs <output-dir> [local-launcher-port] [CDP-port]');
fs.mkdirSync(out,{recursive:true});
const servers=await(await fetch(`http://127.0.0.1:${lport}/api/servers`)).json();
if(!servers.servers?.some(s=>!s.demo))throw new Error('Start an isolated local game server before this check');
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+cport,'--user-data-dir='+out+'/profile','--no-first-run','--enable-unsafe-webgpu','--autoplay-policy=no-user-gesture-required','--window-size=1280,800','about:blank'],{stdio:'ignore'});
process.on('exit',()=>chrome.kill());
process.on('SIGINT',()=>process.exit(130));
process.on('SIGTERM',()=>process.exit(143));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let v;for(let i=0;i<40&&!v;i++){await sleep(250);try{v=await (await fetch(`http://127.0.0.1:${cport}/json/version`)).json();}catch{}}
if(!v)throw new Error('Chrome debugging endpoint did not become ready');
const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const p=new Map();await new Promise(r=>ws.onopen=r);
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result??m.error);p.delete(m.id);}};
const send=(m,params={},s)=>new Promise(r=>{const n=++id;p.set(n,r);ws.send(JSON.stringify({id:n,method:m,params,sessionId:s}));setTimeout(()=>{p.delete(n);r({timeout:m});},30000);});
const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:S}=await send('Target.attachToTarget',{targetId,flatten:true});
await send('Page.enable',{},S);
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},S);if(r.exceptionDetails||r.timeout)throw new Error(JSON.stringify(r));return r.result?.value;};
await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{window.__sb={log:[],live:0,stopped:''};const W=window.Worker;window.Worker=function(u,o){const w=new W(u,o);
 w.addEventListener('message',e=>{const d=e.data;if(!d)return;if(d.status==='LOG'){const l=String(d.line);if(/scoreboard|AAO285UI|AAOScore|rank icons|Error|rror:|Accessed|Failed/.test(l))__sb.log.push(l.slice(0,300));}
 if(d.status==='LIVE'&&d.ticksPerSecond>0)__sb.live=d.ticksPerSecond;if(d.status==='LIVE_STOPPED')__sb.stopped=String(d.error).slice(0,300);});return w;};window.Worker.prototype=W.prototype;})()`},S);
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'},S);fs.writeFileSync(`${out}/${n}.png`,Buffer.from(r.data,'base64'));};
await send('Page.navigate',{url:`http://127.0.0.1:${lport}/launcher.html?audio=0`},S);await sleep(4000);
await ev(`localStorage.setItem('aaJoinWith','browser');document.querySelector('#playOnline').click()`);await sleep(600);
const user='SB'+Math.random().toString(36).slice(2,7);
await ev(`(async()=>{document.querySelector('[data-tab=register]').click();const f=document.querySelector('#authForm');f.username.value=${JSON.stringify(user)};f.password.value='haslo12345Aa';f.email.value=${JSON.stringify(user+'@example.invalid')};f.requestSubmit();await new Promise(r=>setTimeout(r,2500));return 1;})()`);
await sleep(4000);console.log('AUTH',await ev(`document.body.innerText.slice(-1000)`));await ev(`document.querySelector('#playGo').click()`);console.log('JOIN clicked');
let t0=Date.now(),reveal=0;
while(Date.now()-t0<240000){await sleep(2000);let st;try{st=JSON.parse(await ev(`JSON.stringify({live:window.__sb?.live||0,stopped:window.__sb?.stopped||'',shown:!document.querySelector('#game')?.classList.contains('hidden'),url:location.href})`)||'{}');}catch{st={};}
 if(Date.now()-t0>30000&&!st.live&&!reveal&&!(st.shotAt)){await shot('0-wait');}
 if(st.stopped){console.log('STOPPED',st.stopped);break;}if(st.live&&st.shown){if(!reveal)reveal=Date.now();if(Date.now()-reveal>20000)break;}}
const ready=await ev(`JSON.stringify({live:window.__sb?.live,stopped:window.__sb?.stopped,authError:document.querySelector('#authError')?.textContent,status:document.querySelector('#sdStatus')?.textContent})`);console.log('READY',ready);if(!JSON.parse(ready).live||JSON.parse(ready).stopped){chrome.kill();throw new Error('Game did not reach LIVE');}
const q=async c=>ev(`(async()=>{const n=(window.aaExec||[]).length;aaConsole(${JSON.stringify(c)});for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return window.aaExec.at(-1);}return 'timeout';})()`);
for(const c of ['GETALL GameReplicationInfo Teams','GETALL PlayerReplicationInfo Team','GETALL PlayerReplicationInfo Score_Kills','GETALL PlayerReplicationInfo _cumKills'])console.log('DATA',c,JSON.stringify(await q(c)));
await shot('1-ingame');
const key=async(k,code,vk)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk},S);await sleep(120);await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk},S);};
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:640,y:400,button:'left',clickCount:1},S);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:640,y:400,button:'left',clickCount:1},S);await sleep(800);
await key('Escape','Escape',27);await sleep(3000);await shot('2-esc');await sleep(3000);await shot('3-esc');
// The original GUI cursor uses relative motion and MenuMouseSens (1.25 by default), not DOM coordinates.
// Anchor it at the top-left, then move through the normal worker input path in separate frames.
const click=async(x,y)=>ev(`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<24;i++){aaInput({kind:'move',dx:-60,dy:-45,x:0,y:0});await wait(20);}await wait(150);
 const tx=${x}/1.25,ty=${y}/1.25,n=Math.max(1,Math.ceil(Math.max(Math.abs(tx),Math.abs(ty))/30));let sx=0,sy=0;
 for(let i=1;i<=n;i++){const nx=Math.round(tx*i/n),ny=Math.round(ty*i/n);aaInput({kind:'move',dx:nx-sx,dy:ny-sy,x:0,y:0});sx=nx;sy=ny;await wait(20);}
 await wait(300);aaInput({kind:'button',button:0,down:true});await wait(250);aaInput({kind:'button',button:0,down:false});await wait(1000);})()`);
// Convert the known table location in this viewport to the game's own canvas coordinates.
const toGame=async(x,y)=>ev(`(()=>{const c=document.querySelector('#screen'),r=c.getBoundingClientRect();return [( ${x}-r.left)*c.width/r.width,(${y}-r.top)*c.height/r.height];})()`);
await click(...await toGame(400,216));await shot('4-player-card');
const card=await q('GETALL AAOScore CardPRI');console.log('CARD',JSON.stringify(card));
await click(...await toGame(200,120));await shot('5-back-to-table');
const back=await q('GETALL AAOScore CardPRI');console.log('BACK',JSON.stringify(back));
const state=JSON.parse(await ev(`JSON.stringify(__sb)`));
state.checks={hookLoaded:state.log.some(l=>l.includes('[scoreboard] Esc > Score is AAO285UI.AAOScore')),cardOpened:!!card?.lines?.some(l=>/CardPRI = PlayerReplicationInfo'/.test(l)),returnedToTable:!!back?.lines?.length&&!back.lines.some(l=>/CardPRI = PlayerReplicationInfo'/.test(l))};fs.writeFileSync(`${out}/result.json`,JSON.stringify(state,null,2));console.log(JSON.stringify(state,null,1));console.log('user',user);
if(process.env.AAC_KEEP_CHECK_OPEN==='1'){console.log('READY_FOR_INSPECTION');await new Promise(()=>{});}
chrome.kill();process.exit(state.stopped||!Object.values(state.checks).every(Boolean)?1:0);
