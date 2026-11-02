// Two-player check in headless Chrome over the launcher's UDP relay.
// Tab A starts launcher.html?map=<map>?listen (listen server); tab B starts launcher.html?map=<A's relay address>.
// Prints one JSON line with both tabs' status, network log lines and the relay status; screenshots go to <out dir>.
// Usage: node browser-run-mp.mjs <out dir> [map] [seconds per side]
import fs from 'node:fs';
const out=process.argv[2]||'.';const map=process.argv[3]||process.env.AAC_MAP||'Urban_Assault';const wait=Number(process.argv[4]||420);
const page=process.env.AAC_LAUNCHER_URL||'http://127.0.0.1:8767/launcher.html';const origin=new URL(page).origin;
const v=await (await fetch('http://127.0.0.1:9333/json/version')).json();
const ws=new WebSocket(v.webSocketDebuggerUrl);let id=0;const pending=new Map();
const send=(method,params={},sessionId)=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params,sessionId}));});
await new Promise(r=>ws.onopen=r);ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result??m.error);pending.delete(m.id);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function tab(name,target){
 const {targetId}=await send('Target.createTarget',{url:'about:blank',newWindow:true});opened.push(targetId);const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false},sessionId);
 // Background tabs must keep running their game loop.
 await send('Emulation.setFocusEmulationEnabled',{enabled:true},sessionId);
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sessionId);return r.result?.value??r.exceptionDetails?.exception?.description??r.exceptionDetails?.text;};
 await send('Page.navigate',{url:page+'?map='+encodeURIComponent(target)},sessionId);await sleep(2500);
 await ev("localStorage.setItem('aaLang','en')");
 const user=name+'_'+Math.random().toString(36).slice(2,8),pass=Math.random().toString(36).slice(2)+'Aa1!';
 await ev(`document.querySelector('#playOnline').click()`);await sleep(400);
 await ev(`(async()=>{document.querySelector('[data-tab=register]').click();const f=document.querySelector('#authForm');f.username.value=${JSON.stringify(user)};f.password.value=${JSON.stringify(pass)};f.requestSubmit();await new Promise(r=>setTimeout(r,2500));})()`);
 await ev(`document.querySelector('#playGo').click()`);
 return {name,user,targetId,sessionId,ev,
  status:()=>ev(`document.querySelector('#gameStatus').textContent`),
  logs:(n=60)=>ev(`(window.aaLog||[]).slice(-${n})`),
  net:()=>ev(`(window.aaLog||[]).filter(l=>/^\\[net\\]|Connect|connect|Join|Welcome|Login|Listen|listen|NetDriver|Pending|Server|DevNet|Channel|Challenge|Hello|Netspeed|Close|closed|Timed|timed/.test(l)).slice(-60)`),
  shot:async file=>{const s=await send('Page.captureScreenshot',{format:'png'},sessionId);if(s?.data)fs.writeFileSync(`${out}/${file}.png`,Buffer.from(s.data,'base64'));}};
}
const opened=[];let bTab=null;
const stopped=s=>/stopped|zatrzymana/i.test(s||'');
const report={map};
// AAC_HOST_SUFFIX: '?listen' (default) or e.g. '?game=AGP_Gameplay.AGP_GameTeamObjective?dedicated' for a dedicated server.
const a=await tab('A',map+(process.env.AAC_HOST_SUFFIX??'?listen'));
let address=null;for(let i=0;i<wait/2;i++){await sleep(2000);const l=await a.logs(400);const m=(l||[]).map(x=>/guest address (\d+\.\d+\.\d+\.\d+)/.exec(x)).find(Boolean);if(m)address=m[1];const st=await a.status();if(stopped(st))break;if(address&&/fps/.test(st)&&(l||[]).some(x=>/Bringing Level .* up for play/.test(x)))break;}
await sleep(15000);await a.shot('mp-A-host');
report.A={user:a.user,address,status:await a.status(),net:await a.net()};
if(address&&!stopped(report.A.status)){
 const b=await tab('B',address);bTab=b;
 for(let i=0;i<wait/2;i++){await sleep(2000);const st=await b.status();if(stopped(st))break;if(/fps/.test(st)&&i>20)break;}
 await sleep(20000);await b.shot('mp-B-client');await a.shot('mp-A-after');
 report.B={user:b.user,status:await b.status(),net:await b.net(),logs:await b.logs(40)};
 report.A.after={status:await a.status(),net:await a.net(),logs:await a.logs(40)};
}
const sockets=async t=>t.ev(`(async()=>{const n=(window.aaExec||[]).length;aaSockets();for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,100));if((window.aaExec||[]).length>n)return JSON.parse(window.aaExec[window.aaExec.length-1].lines[0]);}return null;})()`);
report.A.sockets=await sockets(a);if(report.B&&bTab)report.B.sockets=await sockets(bTab);
report.relay=await (await fetch(origin+'/api/net/status')).json().catch(()=>null);
// For browser-advance.py: the joining side decides the boundary (the host's status if no client started).
report.status=report.B?.status&&/stopped/i.test(report.B.status)?report.B.status:(/stopped/i.test(report.A.status||'')?report.A.status:(report.B?.status||report.A.status));report.logs=report.B?.logs||report.A.after?.logs||[];
console.log(JSON.stringify(report));
// Close only the tabs this run opened (run it when no other launcher test is running).
for(const t of opened)await send('Target.closeTarget',{targetId:t});
ws.close();process.exit(0);
