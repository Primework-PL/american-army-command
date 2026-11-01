// CPU profile of the game worker in headless Chrome: start the launcher (optional ?map=), wait until the game runs,
// profile the worker for N seconds and print the functions with the most self time (one JSON line).
// Usage: node browser-profile.mjs [map or ''] [seconds to wait before profiling] [profile seconds]
const map=process.argv[2]||'';const settle=Number(process.argv[3]||60);const seconds=Number(process.argv[4]||10);
const page=process.env.AAC_LAUNCHER_URL||'http://127.0.0.1:8767/launcher.html';
const v=await (await fetch('http://127.0.0.1:9333/json/version')).json();
const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const pending=new Map();const workers=[];
const send=(method,params={},sessionId)=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params,sessionId}));});
await new Promise(r=>ws.onopen=r);
ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result??m.error);pending.delete(m.id);}
 if(m.method==='Target.attachedToTarget'&&m.params.targetInfo.type==='worker')workers.push(m.params.sessionId);};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
await send('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true},sessionId);
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false},sessionId);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sessionId);return r.result?.value??r.exceptionDetails?.text;};
await send('Page.navigate',{url:page+(map?'?map='+encodeURIComponent(map):'')},sessionId);await sleep(2500);
const user='F_'+Math.random().toString(36).slice(2,8);
await ev(`document.querySelector('#playOnline').click()`);await sleep(400);
await ev(`(async()=>{document.querySelector('[data-tab=register]').click();const f=document.querySelector('#authForm');f.username.value=${JSON.stringify(user)};f.password.value='haslo12345Aa';f.requestSubmit();await new Promise(r=>setTimeout(r,2500));})()`);
await ev(`document.querySelector('#playGo').click()`);
const status=()=>ev(`document.querySelector('#gameStatus').textContent`);
for(let i=0;i<300;i++){await sleep(2000);if(/fps/.test(await status())||/stopped/i.test(await status()))break;}
// Without a map: skip the intro and the splash with Enter (the launcher then clicks LAN PLAY itself).
const key=async(code,k,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,code,key:k,windowsVirtualKeyCode:vk},sessionId);};
if(!map&&/fps/.test(await status())){await sleep(5000);await ev(`document.querySelector('#screen').focus()`);await key('Enter','Enter',13);await sleep(8000);await key('Enter','Enter',13);}
await sleep(settle*1000);
const report={map,statusBefore:await status()};
const w=workers[workers.length-1];
if(w&&!/stopped/i.test(report.statusBefore)){
 await send('Profiler.enable',{},w);await send('Profiler.setSamplingInterval',{interval:500},w);await send('Profiler.start',{},w);
 await sleep(seconds*1000);const {profile}=await send('Profiler.stop',{},w);
 const self=new Map();const byId=new Map(profile.nodes.map(n=>[n.id,n]));const dt=profile.timeDeltas;let total=0;
 profile.samples.forEach((sid,i)=>{const n=byId.get(sid);const f=n.callFrame;const k=(f.functionName||'(anon)')+' '+(f.url||'').split('/').pop()+':'+f.lineNumber;const d=dt[i]||0;total+=d;self.set(k,(self.get(k)||0)+d);});
 // Line-level ticks of the hottest JS functions (positionTicks), to find the exact statement.
 const lineTicks={};for(const n of profile.nodes){if(!n.positionTicks||!n.callFrame.url)continue;const k=(n.callFrame.functionName||'(anon)')+' '+n.callFrame.url.split('/').pop();for(const t of n.positionTicks){lineTicks[k]??={};lineTicks[k][t.line]=(lineTicks[k][t.line]||0)+t.ticks;}}
 report.hotLines=Object.entries(lineTicks).map(([k,v])=>[k,Object.entries(v).sort((a,b)=>b[1]-a[1]).slice(0,5)]).sort((a,b)=>b[1][0][1]-a[1][0][1]).slice(0,6);
 report.totalMs=Math.round(total/1000);report.top=[...self.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>[k,Math.round(v/1000)]);
}
report.statusAfter=await status();report.heap=await ev(`(window.aaLog||[]).filter(l=>/^\\[heap\\]/.test(l)).slice(-4)`);
console.log(JSON.stringify(report));
await send('Target.closeTarget',{targetId});ws.close();process.exit(0);
