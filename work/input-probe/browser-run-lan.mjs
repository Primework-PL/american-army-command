// One launcher run in headless Chrome: register, Play, Enter (intro), Enter (splash), then watch for a stop. Prints a JSON line.
import fs from 'node:fs';
const out=process.argv[2]||'.';const waitAfter=Number(process.argv[3]||90);
const v=await (await fetch('http://127.0.0.1:9333/json/version')).json();
const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const pending=new Map();
const send=(method,params={},sessionId)=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params,sessionId}));});
await new Promise(r=>ws.onopen=r);ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result??m.error);pending.delete(m.id);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:860,deviceScaleFactor:1,mobile:false},sessionId);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sessionId);return r.result?.value??r.exceptionDetails?.text;};
const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png'},sessionId);if(s?.data)fs.writeFileSync(`${out}/${name}.png`,Buffer.from(s.data,'base64'));};
const key=async(code,key,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:vk},sessionId);};
await send('Page.navigate',{url:(process.env.AAC_LAUNCHER_URL||'http://127.0.0.1:8766/launcher.html')},sessionId);await sleep(2500);
const user='T_'+Math.random().toString(36).slice(2,9),pass=Math.random().toString(36).slice(2)+'Aa1!';
await ev(`document.querySelector('#playOnline').click()`);await sleep(400);
await ev(`(async()=>{document.querySelector('[data-tab=register]').click();const f=document.querySelector('#authForm');f.username.value=${JSON.stringify(user)};f.password.value=${JSON.stringify(pass)};f.requestSubmit();await new Promise(r=>setTimeout(r,2500));})()`);
await ev(`document.querySelector('#playGo').click()`);
const status=()=>ev(`document.querySelector('#gameStatus').textContent+' | '+document.querySelector('#progressText').textContent`);
let live=false;for(let i=0;i<150&&!live;i++){await sleep(2000);live=await ev(`/fps/.test(document.querySelector('#gameStatus').textContent)`);if(/zatrzymana|stopped/.test(await status()))break;}
if(live){await sleep(5000);await ev(`document.querySelector('#screen').focus()`);await key('Enter','Enter',13);await sleep(8000);await key('Enter','Enter',13);
 for(let i=0;i<waitAfter/2;i++){await sleep(2000);if(/zatrzymana|stopped/.test(await status()))break;}}
// LAN PLAY test: wait for the original pre-login page, click its LAN PLAY button (game coordinates 709,341), watch.
for(let i=0;i<40;i++){if(await ev("(window.aaLog||[]).some(l=>/AAPreLoginPage.Opened/.test(l))"))break;await sleep(1000);}
await sleep(3000);await shot('lan-0-login');
for(const t of [5,15,30]){await sleep(t===5?5000:(t===15?10000:15000));await shot('lan-'+t+'s');}
await shot('fast-final');
const music=await ev('window.aaMusicState?aaMusicState():null');const logs=await ev('(window.aaLog||[]).slice(-40)');const netLogs=await ev('(window.aaLog||[]).filter(l=>/^\[net\]/.test(l)).slice(-40)');
console.log(JSON.stringify({user,live,status:await status(),music,logs,netLogs}));
await send('Target.closeTarget',{targetId});ws.close();process.exit(0);
