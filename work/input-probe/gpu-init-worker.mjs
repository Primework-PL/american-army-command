import {syncNativeMenuPointer} from './native-menu-pointer.mjs';
import {createAvatarWatch} from './avatar-slot.mjs';
import {probeGraphics} from './gpu-backend.mjs';import {createDeviceBackend} from './d3d-device.mjs';import {createWebGPUContext,createWebGPUBackend} from './d3d-webgpu.mjs';
import {testEngine} from './test-core.mjs';import {groupIconEntries} from './rank-icons.mjs';import {openPageStore} from './page-store.mjs';import {createPrefetchShared,createPrefetchClient} from './page-prefetch.mjs';import {virtualNetwork,udpRelayLink} from './virtual-network.mjs';
// Guest heap above the built-in 448 MB (test-core options.extraHeapMB, as dedicated servers have): big maps (District,
// ES2 McKenna, Recruiting Station, SF Hospital SE, SF PCR) and a live map change (two maps' objects until the old one is
// collected) exhausted the allocator. Grows the wasm memory to ~830 MB, touched only when used; devices that report
// under 4 GB keep the default.
// A caller can pass data.extraHeapMB (0 = off).
function browserExtraHeapMB(data){if(Number.isFinite(Number(data.extraHeapMB))&&data.extraHeapMB!==null&&data.extraHeapMB!==undefined)return Math.max(0,Math.min(1024,Number(data.extraHeapMB)));
 // Phones too (7 Nov 2026, OWNER-TASKS 20): SF Snake Plain needs 625 MB of guest heap, Interdiction 598 (headless
 // measurement, Low texture detail saves only ~50 MB), the built-in 448 MB ended both with "Guest allocator exhausted".
 // The extra memory is reserved, not touched, until a map needs it; only a device that reports under 4 GB stays at 448.
 const mem=Number(self.navigator?.deviceMemory||8);return mem<4?0:256;}
let started=false;
const runId=crypto.randomUUID();
async function report(result){
 self.postMessage(result);
 try{
  const response=await fetch(new URL('__test-result',import.meta.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,...result})});
  if(!response.ok)self.postMessage({status:'REPORT_ERROR',error:'Nie udało się zapisać wyniku testu: HTTP '+response.status,result});
 }catch(error){self.postMessage({status:'REPORT_ERROR',error:error.message,result});}
}
let liveSession=null;const pendingInput=[];const logTail=[];
// Bug report screenshot: the page asks for one, the next frame is read right after it is drawn (in the same task, before
// the browser presents and clears it) and sent back as a JPEG blob.
let snapCanvas=null,wantSnap=false;
function takeSnapshot(){wantSnap=false;if(!snapCanvas?.convertToBlob)return self.postMessage({status:'SNAPSHOT',blob:null});
 snapCanvas.convertToBlob({type:'image/jpeg',quality:.9}).then(blob=>self.postMessage({status:'SNAPSHOT',blob}),()=>self.postMessage({status:'SNAPSHOT',blob:null}));}
// Sound: OpenAL operations from the engine, sent to the page once per frame (PCM planes are transferred, not copied).
const audioOps=[];const flushAudio=()=>{if(!audioOps.length)return;const ops=audioOps.splice(0);const transfer=[];for(const o of ops)if(o.planes)for(const p of o.planes)transfer.push(p.buffer);self.postMessage({status:'AUDIO',ops},transfer);};
function applyInput(m){if(m.kind==='micLevel'){speakWatch.level=Math.max(0,Math.min(100,m.v|0));speakWatch.levelDirty=true;return;}if(m.kind==='speaking'){speakWatch.names=(m.names||[]).map(n=>String(n).toLowerCase()).slice(0,16);speakWatch.next=0;return;}if(!liveSession)return pendingInput.push(m);if(sessionControl(m))return;
 // Diagnostics: summary of the next N draws (formats, stage ops, blend/alpha states) as an EXEC reply.
 if(m.kind==='drawdump'){const out=[],n=m.count||300;globalThis.aacSlotCounts={};globalThis.aacCallSeq=[];globalThis.aacDrawDump=p=>{const rs=p.renderStates;
   out.push({t:p.type,n:p.primitives,fvf:p.fvf,decl:!!p.elements,tex:p.textures.map(x=>x?x.resource.format+':'+x.resource.levels[0].width+'x'+x.resource.levels[0].height:0),
    st:p.stages.map(o=>[o[1],o[2],o[3],o[4],o[5],o[6],o[11]]),blend:[rs[27],rs[19],rs[20],rs[171]],at:[rs[15],rs[25],rs[24]],z:[rs[7],rs[14],rs[23]],light:rs[137],tf:(rs[60]>>>0).toString(16),fog:rs[28],cv:[rs[145],rs[148],rs[150]]});
   if(out.length>=n){globalThis.aacDrawDump=null;const slots=globalThis.aacSlotCounts;globalThis.aacSlotCounts=null;self.postMessage({status:'EXEC',id:m.id,command:'drawdump',ok:true,lines:[JSON.stringify({slots,arg1:globalThis.aacArg1Log,seq:globalThis.aacCallSeq}),...out.map(x=>JSON.stringify(x))]});}};return;}if(m.kind==='pages'){self.postMessage({status:'EXEC',id:m.id,command:'pages',ok:true,lines:[JSON.stringify(liveSession.pages?liveSession.pages():null)]});return;}if(m.kind==='sockets'){self.postMessage({status:'EXEC',id:m.id,command:'sockets',ok:true,lines:[JSON.stringify(liveSession.sockets?liveSession.sockets():null)]});return;}if(m.kind==='loadObject'){const r=liveSession.loadObject?liveSession.loadObject(String(m.name),m.className||'Texture',m.bytes||0x200):null;self.postMessage({status:'EXEC',id:m.id,command:'loadObject',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='textureData'){const r=liveSession.textureData?liveSession.textureData(m.object):null;self.postMessage({status:'EXEC',id:m.id,command:'textureData',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='findScript'){const r=liveSession.findScript?liveSession.findScript(String(m.text)):null;self.postMessage({status:'EXEC',id:m.id,command:'findScript',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='readMemory'){const r=liveSession.readMemory?liveSession.readMemory(m.address,m.length):null;self.postMessage({status:'EXEC',id:m.id,command:'readMemory',ok:!!r,lines:[r?btoa(String.fromCharCode(...new Uint8Array(r))):'']});return;}if(m.kind==='input'){self.postMessage({status:'EXEC',id:m.id,command:'input',ok:true,lines:[JSON.stringify(liveSession.input?liveSession.input():null)]});return;}if(m.kind==='props'){self.postMessage({status:'EXEC',id:m.id,command:'props '+m.className,ok:true,lines:liveSession.properties?liveSession.properties(String(m.className||''),m.pattern?String(m.pattern):''):[]});return;}if(m.kind==='exec'){const r=liveSession.exec?liveSession.exec(String(m.command||'')):{ok:false,error:'exec unavailable'};self.postMessage({status:'EXEC',id:m.id,command:m.command,...r});return;}if(m.kind==='key')liveSession.key(m.code,m.down,m.repeat);else if(m.kind==='move'){const absolute=syncNativeMenuPointer(liveSession,menuWatch.ctrl,m);liveSession.mouseMove(absolute?0:m.dx,absolute?0:m.dy,m.x,m.y);}else if(m.kind==='button')liveSession.mouseButton(m.button,m.down);else if(m.kind==='wheel')liveSession.wheel(m.delta);}
// First picture of a level, for the launcher's reveal: after each "Finished precaching textures" line, the first frames
// the engine presents with the scene drawn are reported as {status:'FRAME', n, draws, ms} (ms since that line), three
// of them. The level's first presents are black (a handful of draws: console, empty HUD); the first scene frame has
// hundreds of draws and is long (textures and pipelines go to the GPU). The canvas shows a frame when the worker task
// (tick) that presented it ends, which is when this message goes out.
const SCENE_DRAWS=40;let frameWatch=null;
function watchLevelFrames(){frameWatch={n:0,draws:0,at:performance.now()};globalThis.aacPresent=draws=>{if(frameWatch&&draws>=SCENE_DRAWS&&draws>frameWatch.draws)frameWatch.draws=draws;};}
function reportLevelFrames(){if(!frameWatch||!frameWatch.draws)return;frameWatch.n++;
 self.postMessage({status:'FRAME',n:frameWatch.n,draws:frameWatch.draws,ms:Math.round(performance.now()-frameWatch.at)});frameWatch.draws=0;
 if(frameWatch.n>=3){frameWatch=null;globalThis.aacPresent=undefined;}}
// Leaving and the game's own Settings page (the launcher side is gameSession* in launcher/launcher.js).
// - Exit/Quit (menu button, console EXIT/QUIT): the engine asks to end the process (appRequestExit, WM_QUIT); the
//   launcher gets {status:'LEAVE',reason:'exit'} once and leaves the server the same way as its red Exit button.
// - Settings in the in-game menu stays inside the original game (owner, 5 Nov 2026).
//   AAMainMenu's settings page is allowed to open normally; do not substitute the launcher panel.
//   The separate browser toolbar Settings button still controls browser/runtime preferences.
// - {kind:'fpsLimit',fps} changes the frame limit of the running game (0 = unlimited).
// displayPaced (phones): with no fps limit, one frame per display refresh instead of as many as the CPU can
let frameLimitMs=0,displayPaced=false,exitReported=false;const menuWatch={ctrl:0,scanAt:-1e9,frames:0,top:null};
// - {kind:'background',hidden} (phones): while the page is hidden the game ticks at 5 fps (no full-speed rendering for
//   nobody; a server connection stays alive), the frame limit comes back when the page is shown again.
let backgroundLimit=null;
function sessionControl(m){if(m.kind==='fpsLimit'){const f=Number(m.fps)||0;if(backgroundLimit!==null)backgroundLimit=f>0?1000/f:0;else frameLimitMs=f>0?1000/f:0;return true;}
 // the player's ini files at the start and now (the game's own menus save there); the launcher reads them on leave
 if(m.kind==='ini'){let files=null;try{files=liveSession.iniFiles?.()||null;}catch{}self.postMessage({status:'INI',id:m.id,files});return true;}
 if(m.kind==='background'){if(m.hidden&&backgroundLimit===null){backgroundLimit=frameLimitMs;frameLimitMs=200;}else if(!m.hidden&&backgroundLimit!==null){frameLimitMs=backgroundLimit;backgroundLimit=null;}return true;}
 if(m.kind==='closeGameSettings'){const s=liveSession;let r={ok:false,error:'no settings page'};
  try{const page=menuWatch.ctrl&&s.readObject(menuWatch.ctrl,['ActivePage']).ActivePage;if(page&&s.objectClass(page)==='AAMainMenu'){s.key('Escape',true);setTimeout(()=>liveSession.key('Escape',false),120);r={ok:true};}}
  catch(err){r={ok:false,error:String(err&&err.message||err)};}
  self.postMessage({status:'EXEC',id:m.id,command:'closeGameSettings',ok:!!r.ok,error:r.error});return true;}
 return false;}
// Scoreboard rank icons (rank-icons.mjs): once AGP_Interface.AATeamList is loaded, its Group / GroupDescriptions
// arrays get our entries 25..50 (textures from Textures/AAO285_Ranks.utx); re-checked every 60 s so scoreboard lists
// made before that are patched too. Gives up after 5 failed tries (e.g. the package missing from the game root).
const rankIcons={next:0,done:false,fails:0};
function watchRankIcons(session){const now=performance.now();if(!session.groupIcons||now<rankIcons.next||rankIcons.fails>=5)return;
 let r;try{r=session.groupIcons(groupIconEntries());}catch(err){r={ok:false,error:String(err&&err.message||err)};}
 if(r.ok){rankIcons.next=now+60000;if(!rankIcons.done||r.failed){rankIcons.done=true;self.postMessage({status:'LOG',line:'[rank icons] '+r.entries+' scoreboard icons, '+r.patched+' lists updated'+(r.failed?', '+r.failed+' skipped: '+r.lastError:'')});}return;}
 rankIcons.next=now+2000;if(/not loaded/.test(r.error))return;
 if(++rankIcons.fails>=5)self.postMessage({status:'LOG',line:'[rank icons] off: '+r.error});}
// No busy refusals (test-core grenadeRule): once AGP.HumanController is loaded its "You haven't finished
// throwing the last grenade" / "cannot swap weapons while sprinting" / "busy" blocks become no-ops; tried every 2 s until
// done or 30 tries. session.clearBusy keeps the engine's next-allowed-action time at 0 (no "still busy initiating").
const grenadeRule={next:0,done:false,tries:0};
function watchGrenadeRule(session){const now=performance.now();if(grenadeRule.done||!session.grenadeRule||now<grenadeRule.next||grenadeRule.tries>=30)return;
 grenadeRule.next=now+2000;grenadeRule.tries++;let r;try{r=session.grenadeRule();}catch(err){r={ok:false,error:String(err&&err.message||err)};}
 if(r.ok){grenadeRule.done=true;self.postMessage({status:'LOG',line:'[launcher] busy refusals removed ('+r.patched+' blocks, '+r.length+' bytes)'});return;}
 if(!/not loaded/.test(r.error)){grenadeRule.done=true;self.postMessage({status:'LOG',line:'[launcher] grenade rule unchanged: '+r.error});}}
// In-game scoreboard (test-core scoreboardTab, game-ui/AAO285UI): the Esc menu's Score tab is our AAO285UI.AAOScore;
// tried every 2 s until AAGameMenu is loaded, then every 10 s for menus made later; off after 5 failures (no package).
const scoreTab={next:0,done:false,fails:0};
function watchScoreTab(session){const now=performance.now();if(!session.scoreboardTab||now<scoreTab.next||scoreTab.fails>=5)return;
 let r;try{r=session.scoreboardTab();}catch(err){r={ok:false,error:String(err&&err.message||err)};}
 if(r.ok){scoreTab.next=now+10000;if(!scoreTab.done||r.patched){if(!scoreTab.done||r.patched)self.postMessage({status:'LOG',line:'[scoreboard] Esc > Score is AAO285UI.AAOScore ('+r.patched+' entries)'});scoreTab.done=true;}return;}
 scoreTab.next=now+2000;if(/not loaded/.test(r.error))return;
 if(++scoreTab.fails>=5)self.postMessage({status:'LOG',line:'[scoreboard] stock Score page kept: '+r.error});}
// Settings > Video > Render Device shows "Direct 3D" as chosen (test-core renderDeviceList, 8 Nov 2026): the class
// defaults are patched once (tried every 2 s until the class loads; off after 5 other failures).
const renderList={next:0,done:false,fails:0};
function watchRenderList(session){const now=performance.now();if(renderList.done||!session.renderDeviceList||now<renderList.next||renderList.fails>=5)return;
 let r;try{r=session.renderDeviceList();}catch(err){r={ok:false,error:String(err&&err.message||err)};}
 if(r.ok){if(r.patched)self.postMessage({status:'LOG',line:'[display] Render Device: Direct 3D = D3D9Drv ('+r.patched+' objects)'});renderList.done=true;return;}
 renderList.next=now+2000;if(/not loaded/.test(r.error))return;if(++renderList.fails>=5)self.postMessage({status:'LOG',line:'[display] Render Device list unchanged: '+r.error});}
// Player card actions of the in-game Score page (AAOScore.ActionRequest / ActionSerial, 7 Nov 2026): "mute:<name>",
// "unmute:<name>", "report:<reason>:<name>" are for the launcher (voice mute, report API); polled twice a second.
const menuAction={next:0,serial:new Map()};
function watchMenuAction(session){const now=performance.now();if(!scoreTab.done||!session.liveObjects||now<menuAction.next)return;menuAction.next=now+500;
 try{for(const o of session.liveObjects('AAOScore',['ActionSerial','ActionRequest'])||[]){if(/\.Default__/.test(o.path))continue;const n=o.values?.ActionSerial|0;const last=menuAction.serial.get(o.address)|0;
  if(n!==last){menuAction.serial.set(o.address,n);if(last&&o.values.ActionRequest)self.postMessage({status:'MENU_ACTION',request:String(o.values.ActionRequest)});}}}catch{}}
// Team voice (owner, 8 Nov 2026): the launcher sends the names of the team mates talking now (LiveKit active speakers,
// voice.mjs); their PlayerID + 1 go into AAOScore.SpeakIds so the Score table lights the speaker next to the name.
const speakWatch={names:[],next:0,last:'',hudNext:0,hud:false};
function watchSpeaking(session){const now=performance.now();if(!session.liveObjects||!session.writeProperty)return;
 // own mic level 0-100 while you talk (voice.mjs) -> AAOVoiceHud.MicLevel: the bar under your name, written at once
 if(speakWatch.levelDirty&&speakWatch.hudAddrs?.length){speakWatch.levelDirty=false;for(const a of speakWatch.hudAddrs)try{session.writeProperty(a,'MicLevel',speakWatch.level);}catch{}}
 // the game's own radio card (AAOVoiceHud, AAOGameState adds it): the page hides its HTML card while it is there
 if(now>=speakWatch.hudNext){speakWatch.hudNext=now+2000;let on=false;try{on=(session.liveObjects('AAOVoiceHud',[])||[]).some(o=>!/\.Default__/.test(o.path));}catch{}
  if(on!==speakWatch.hud){speakWatch.hud=on;speakWatch.last='?';self.postMessage({status:'VOICE_HUD',on});}
  try{speakWatch.hudAddrs=(session.liveObjects('AAOVoiceHud',[])||[]).filter(o=>!/\.Default__/.test(o.path)).map(o=>o.address);}catch{speakWatch.hudAddrs=[];}
  try{for(const o of session.liveObjects('AAOScore',[])||[])if(!/\.Default__/.test(o.path))session.writeProperty(o.address,'bBrowserHost',true);}catch{}}
 if(now<speakWatch.next||(!speakWatch.names.length&&speakWatch.last===''))return;speakWatch.next=now+400;
 try{const ids=[];if(speakWatch.names.length)for(const o of session.liveObjects('PlayerReplicationInfo',['PlayerName','PlayerID'])||[]){if(/^Entry\./i.test(o.path)||/\.Default__/.test(o.path))continue;
   if(speakWatch.names.includes(String(o.values?.PlayerName||'').toLowerCase())&&ids.length<16)ids.push((o.values.PlayerID|0)+1);}
  const key=ids.join(','),all=[...ids,...Array(16-ids.length).fill(0)];
  for(const c of ['AAOScore','AAOVoiceHud'])for(const o of session.liveObjects(c,[])||[])if(!/\.Default__/.test(o.path))session.writeProperty(o.address,c==='AAOScore'?'SpeakIds':'LocalIds',all);
  speakWatch.last=key;}catch{}}
// Account avatars on the in-game player cards (owner, 9 Nov 2026; docs/AVATARS-IN-GAME.md, avatar-slot.mjs).
const watchAvatars=createAvatarWatch({base:import.meta.url,log:line=>self.postMessage({status:'LOG',line})});
// Weapon replication on this client (MAC, 7 Nov 2026, DEVICE-LOG [MAC] 09:xx): Engine.dll's UActorChannel::ReceivedBunch
// discards 29 of 30 property bunches of any Weapon actor on a network client when Level.Client (the local
// PlayerReplicationInfo, set by LevelInfo.GetClient) has a Texture - every spawn then kept the rifle in
// WaitingForReplication (no sleeve_tag / num_mods / Owner). Our PRIs get LevelInfo.DefaultTexture at spawn, so the
// condition held. PRI.Texture is only the editor icon: cleared on every PRI this client knows, checked every second.
const priTexture={next:0,cleared:0,logged:false};
function watchPriTexture(session){const now=performance.now();if(!session.liveObjects||!session.writeProperty||!session.readMemory||now<priTexture.next)return;priTexture.next=now+1000;
 try{const u32=a=>{const x=session.readMemory(a,4);return (x[0]|x[1]<<8|x[2]<<16|x[3]<<24)>>>0;};
  for(const o of session.liveObjects('PlayerReplicationInfo',[])||[]){if(/^Entry\./i.test(o.path)||/\.Default__/.test(o.path))continue;
   if(u32(o.address+0x314)){const r=session.writeProperty(o.address,'Texture',0);if(r&&r.ok&&!u32(o.address+0x314)){priTexture.cleared++;if(!priTexture.logged){priTexture.logged=true;self.postMessage({status:'LOG',line:'[weapons] PRI texture cleared (weapon replication unblocked)'});}}}}}
 catch{}}
// Free-for-all servers (server name with "Deathmatch" or "FFA", ffa-mode.mjs): every other player is an enemy on this
// client (test-core ffaFriends); the name comes from the launcher's server list (start message serverName; the game's
// own GRI.ServerName is "Another ArmyOps Server" on our servers), checked every 3 s, back to normal elsewhere.
const ffaWatch={next:0,on:false,fails:0};
function watchFFA(session){const now=performance.now();if(!session.ffaFriends||now<ffaWatch.next||ffaWatch.fails>=5)return;ffaWatch.next=now+3000;
 let name=ffaWatch.serverName||'';if(!name)try{const g=session.liveObjects('GameReplicationInfo',['ServerName']).filter(o=>!/^Entry\./i.test(o.path)&&!/\.Default__/.test(o.path));name=g.length?String(g[g.length-1].values.ServerName||''):'';}catch{}
 const want=/deathmatch|\bffa\b/i.test(name);
 // dead bodies go away after 20 s on free-for-all servers (they are client-side once the pawn is torn off)
 if(want&&ffaWatch.on)try{for(const b of session.liveObjects('AGP_Character',['Health','LifeSpan']))if(b.values.Health<=0&&!(b.values.LifeSpan>0))session.writeProperty(b.address,'LifeSpan',20);}catch{}
 // the radar class (HUD) loads later than PlayerReplicationInfo: tried on every check until it matches
 if(session.ffaRadar&&want!==!!ffaWatch.radar&&(ffaWatch.radarFails||0)<20){let r2;try{r2=session.ffaRadar(want);}catch(err){r2={ok:false,error:String(err&&err.message||err)};}
  if(r2.ok){ffaWatch.radar=want;self.postMessage({status:'LOG',line:'[ffa] radar '+(want?'shows only you':'back to normal')});}else if(!/not loaded/.test(r2.error)&&++ffaWatch.radarFails>=20)self.postMessage({status:'LOG',line:'[ffa] radar unchanged: '+r2.error});}
 if(want===ffaWatch.on)return;
 let r;try{r=session.ffaFriends(want);}catch(err){r={ok:false,error:String(err&&err.message||err)};}
 if(r.ok){ffaWatch.on=want;self.postMessage({status:'LOG',line:'[ffa] '+(want?'everyone is an enemy ('+name+')':'teams back to normal')});return;}
 if(++ffaWatch.fails>=5)self.postMessage({status:'LOG',line:'[ffa] off: '+r.error});}
function watchSession(session){
 watchRankIcons(session);watchGrenadeRule(session);watchPriTexture(session);watchScoreTab(session);watchRenderList(session);watchMenuAction(session);watchSpeaking(session);watchAvatars(session);watchFFA(session);try{session.clearBusy?.();}catch{}
 if(!exitReported&&session.exitRequested?.()){exitReported=true;self.postMessage({status:'LEAVE',reason:'exit'});}
 if(++menuWatch.frames%8||!session.readObject||!session.objectClass)return;
 try{if(!menuWatch.ctrl||!/GUIController$/.test(session.objectClass(menuWatch.ctrl)||'')){menuWatch.ctrl=0;const now=performance.now();if(now-menuWatch.scanAt<5000)return;menuWatch.scanAt=now;
   const found=session.liveObjects('GUIController',[]);menuWatch.ctrl=found.length?found[found.length-1].address:0;if(!menuWatch.ctrl)return;}
  const page=session.readObject(menuWatch.ctrl,['ActivePage']).ActivePage;const top=page?session.objectClass(page):null;const before=menuWatch.top;menuWatch.top=top;
  // Touch controls: an original menu page is open (taps click it) or closed (HUD back).
  if(top!==before)self.postMessage({status:'GUI_PAGE',page:top});}
 catch(err){menuWatch.ctrl=0;}}
function runLive(session,fpsLimit){
 frameLimitMs=fpsLimit>0?1000/fpsLimit:0;
 liveSession=session;pendingInput.splice(0).forEach(applyInput);let heapReports=0;let last=performance.now(),second=last,frames=0,failed=null;
 const frame=()=>{const now=performance.now();const r=session.tick((now-last)/1000);last=now;frames++;flushAudio();if(frameWatch)reportLevelFrames();if(wantSnap)takeSnapshot();
  if(!r.ok){failed=r.error;self.postMessage({status:'LIVE_STOPPED',error:r.error,state:session.state()});
   // The stop is also saved on the launcher server (outputs/browser-init-<run>.json): browser, error and the last log
   // lines, so a crash in one browser (e.g. Safari's stack overflow) can be studied without its console.
   fetch(new URL('__test-result',import.meta.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,status:'FAIL',kind:'live-stopped',error:r.error,state:session.state(),userAgent:navigator.userAgent,logs:logTail.slice(-200)})}).catch(()=>{});return;}
  watchSession(session);
  if(now-second>=1000){self.postMessage({status:'LIVE',ticksPerSecond:Math.round(frames*1000/(now-second)),state:session.state()});second=now;frames=0;
   // Every 10 s a heap line in the game log (realloc moves and copies, fragmentation) for performance checks.
   if(session.heap&&++heapReports%10===0){const h=session.heap();self.postMessage({status:'LOG',line:`[heap] live ${h.liveAllocations} blocks ${(h.liveBytes/1048576).toFixed(1)} MB, free ranges ${h.freeRanges}, realloc moves ${h.reallocMoves}, copied ${(h.reallocCopiedBytes/1048576).toFixed(1)} MB, reused ${h.reusedAllocations}, realloc calls ${h.reallocCalls} (null ${h.reallocNullCalls}, free ${h.reallocFreeCalls})`});}}
  if(frameLimitMs>0&&frameLimitMs<=100&&raf)raf(paced,frameLimitMs);else if(frameLimitMs===0&&displayPaced&&raf)raf(frame,50);else{const wait=frameLimitMs-(performance.now()-now);if(wait>0)setTimeout(frame,wait);else next.port2.postMessage(0);}};
 // Frame limit (phones: 30 / 60 fps presets): paced by the display. requestAnimationFrame exists in a worker that owns
 // an OffscreenCanvas (Chrome, Safari 16.4+); a 30 fps cap on a 60 Hz phone is then every second refresh, each frame
 // shown as soon as it is drawn, instead of a setTimeout that lands anywhere in the refresh (visible judder, extra
 // frames the phone never shows, heat). The refresh interval is measured from the callbacks; a frame runs once at
 // least limit - half a refresh has passed. The 5 fps background limit (200 ms) keeps setTimeout.
 // raf(cb, ms): the callback at the next display refresh, or after ms if no refresh comes (hidden page, a worker whose
 // animation frames do not run): the game never waits on a frame that is not coming; whichever fires first wins.
 const raf=typeof self.requestAnimationFrame==='function'?(cb,ms)=>{let done=false;const id=self.requestAnimationFrame(()=>{if(done)return;done=true;clearTimeout(t);cb();});const t=setTimeout(()=>{if(done)return;done=true;self.cancelAnimationFrame?.(id);cb();},Math.max(20,ms*2));}:null;let lastFrameAt=0,lastRaf=0,refresh=16.7;
 const paced=()=>{const now=performance.now();if(lastRaf){const d=now-lastRaf;if(d>1&&d<100)refresh+=(d-refresh)*0.1;}lastRaf=now;
  if(frameLimitMs<=0||frameLimitMs>100)return frame();// limit changed meanwhile: frame() picks the other loop
  if(now-lastFrameAt>=frameLimitMs-refresh*0.5){lastFrameAt=now;frame();}else raf(paced,frameLimitMs);};
 // Unlimited fps: the next frame comes from a MessageChannel task. Chained setTimeout(0) is clamped to 4 ms by browsers
 // (Safari too), which cost ~16% of every 25 ms frame; a message still lets input and network messages run in between.
 const next=new MessageChannel();next.port1.onmessage=frame;
 next.port2.postMessage(0);
}
// SetGammaRamp: 3x256 16-bit entries -> 3x64 values 0..1 for the page's SVG filter (what fullscreen D3D9 does on the GPU).
globalThis.aacGamma=ramp=>{const pick=c=>Array.from({length:64},(_,i)=>+(ramp[c*256+Math.round(i*255/63)]/65535).toFixed(4));self.postMessage({status:'GAMMA',r:pick(0),g:pick(1),b:pick(2)});};
self.onmessage=async ({data})=>{if(data&&data.canvas&&typeof data.serverName==='string')ffaWatch.serverName=data.serverName;
 if(data&&data.kind==='snapshot'){if(liveSession)wantSnap=true;else self.postMessage({status:'SNAPSHOT',blob:null});return;}
 if(data&&data.kind){applyInput(data);return;}
 if(started)return;started=true;
 let probe=null;
 try{
  if(!self.crossOriginIsolated)throw Error('Serwer musi wysyłać nagłówki izolacji COOP/COEP.');
  const canvas=data.canvas;snapCanvas=canvas;let graphicsBackend=null;
  // WebGPU when asked for (renderer 'webgpu', or 'auto' where available); a canvas takes one context type only, so
  // the WebGL probe runs only when WebGPU is not used. Any WebGPU setup failure falls back to WebGL2.
  const wanted=data.renderer||'webgl';
  if(wanted!=='webgl'){try{const gpu=await createWebGPUContext(canvas,{log:line=>self.postMessage({status:'LOG',line})});
   if(gpu){probe={renderer:'WebGPU',adapter:gpu.adapterInfo};self.postMessage({status:'RENDERER',renderer:'WebGPU',adapter:gpu.adapterInfo});
    graphicsBackend={source:'WebGPU device ('+gpu.adapterInfo+')',available:()=>true,createDevice:parameters=>{canvas.width=parameters.width;canvas.height=parameters.height;self.postMessage({status:'SIZE',width:parameters.width,height:parameters.height});return createWebGPUBackend(canvas,gpu,{log:line=>self.postMessage({status:'LOG',line})});}};}}
   catch(e){self.postMessage({status:'LOG',line:'[webgpu] unavailable: '+(e&&e.message||e)});}}
  if(!graphicsBackend){probe=probeGraphics(canvas);const gl=canvas.getContext('webgl2');self.postMessage({status:'RENDERER',renderer:'WebGL2'});
   graphicsBackend={source:'Live worker WebGL2 context after verified draw/readback',available:()=>!gl.isContextLost(),createDevice:parameters=>{canvas.width=parameters.width;canvas.height=parameters.height;self.postMessage({status:'SIZE',width:parameters.width,height:parameters.height});return createDeviceBackend(canvas);}};}
  await report({status:'RUNNING',message:'Test grafiki przeszedł. Trwa inicjalizacja oryginalnego silnika w workerze.',probe});
  // Progress for the launcher: bytes from the network, and bytes the browser already had (page store, HTTP cache).
  let loadedFiles=0,loadedBytes=0,storedBytes=0;
  const fromCache=url=>{const e=performance.getEntriesByName(url).pop();return !!e&&e.encodedBodySize>0&&e.transferSize<e.encodedBodySize;};
  try{performance.setResourceTimingBufferSize(4000);}catch{}
  // Code and metadata (startup.wasm ~48 MB, module images, json): revalidated on every start (ETag/Last-Modified -> 304
  // when unchanged, so a new build is always picked up), instead of cache:'no-store' which downloaded them every time.
  const read=async n=>{const url=new URL(n,import.meta.url).href;const response=await fetch(url,{cache:'no-cache'});if(!response.ok)throw Error('Missing '+n);const buffer=await response.arrayBuffer();loadedFiles++;
   if(fromCache(url))storedBytes+=buffer.byteLength;else loadedBytes+=buffer.byteLength;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,stored:storedBytes,name:n});return buffer;};
  // Game files are fetched when the engine first opens them (synchronous requests are allowed in workers).
  const readSync=n=>{const x=new XMLHttpRequest();x.open('GET',new URL(n,import.meta.url),false);x.responseType='arraybuffer';x.send();if(x.status!==200)throw Error('Missing '+n);loadedFiles++;loadedBytes+=x.response.byteLength;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,stored:storedBytes,name:n,lazy:true});return x.response;};
  // Byte range of a game file (synchronous; the page cache in paged-files.mjs asks only for what the engine reads).
  // Map data counts in the launcher's progress bar (at most every 250 ms, so loading is not slowed).
  let lastProgress=0,pageStats=null;const progress=(n,force)=>{const now=performance.now();if(!force&&now-lastProgress<250)return;lastProgress=now;
   const st=pageStats;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes+(prefetch?prefetch.downloadedBytes():0),stored:storedBytes+(st?st.storeBytes:0),name:n?n.replace(/^raw-files\//,''):'',lazy:true});};
  const RANGE_BUST=Date.now();
  // Our own packages (System/AAO*.u) change with every deploy, but raw-files are served with max-age 7 days: Safari gave
  // old cached ranges of AAO285UI.u after the 02:30 deploy, the ETag flip-flopped and the store dropped pages in the middle
  // of the load -> "The game stopped" (iPhone, bug report #4, 9 Nov 05:09). Their ranges bypass the HTTP cache.
  const rangeUrl=n=>{const u=new URL(n,import.meta.url);if(/\/System\/AAO[^/]*\.u$/i.test(u.pathname))u.searchParams.set('fresh',String(RANGE_BUST));return u;};
  const readRange=(n,start,end)=>{const x=new XMLHttpRequest();x.open('GET',rangeUrl(n),false);x.responseType='arraybuffer';x.setRequestHeader('Range','bytes='+start+'-'+(end-1));x.send();
   if(x.status===206){loadedBytes+=x.response.byteLength;progress(n);return {bytes:new Uint8Array(x.response),etag:x.getResponseHeader('ETag')};}if(x.status===200){loadedBytes+=x.response.byteLength;return new Uint8Array(x.response).slice(start,end);}throw Error('Missing '+n+' ('+x.status+')');};
  let logCount=0;const onLog=line=>{logCount++;if(line.startsWith('Finished precaching textures'))watchLevelFrames();logTail.push(line);if(logTail.length>300)logTail.splice(0,100);self.postMessage({status:'LOG',line,count:logCount});};
  // Live sessions get the virtual network: the guest's own host name resolves; americasarmy.com names stay unknown.
  // Game traffic (UDP) goes through the launcher's relay: the session gets its own virtual address for other players.
  let datagrams=null;if(data.live){try{const u=data.relay?new URL(data.relay):new URL('/net',self.location.href);if(!data.relay)u.protocol=u.protocol==='https:'?'wss:':'ws:';if(data.relay&&data.netTicket)u.searchParams.set('ticket',data.netTicket);datagrams=await udpRelayLink(u.href,{log:onLog});}catch(error){onLog('[net] relay not available: '+error.message);}}
  const network=data.live?virtualNetwork({log:onLog,datagrams,...(datagrams?{guestAddress:datagrams.address}:{})}):undefined;
  // Game-file pages kept in the browser between starts (page-store.mjs, origin private file system), and the map's
  // preload list (preload/<Map>.json: the 1 MB pages a load of that map reads, in first-use order) downloaded in
  // parallel by a helper worker while the engine starts (page-prefetch.mjs), so the engine's reads mostly find their
  // page already here instead of waiting for ~1400 one-at-a-time range requests. Pages already in the store are not
  // downloaded again. Without a store (no OPFS, or the game open in another tab) the helper stays at most ~160 MB
  // ahead of the engine, so memory stays bounded.
  let pageStore=null,prefetch=null,pageCacheRef=null;const paged=data.live&&!data.preload&&data.paged!==false;
  if(paged){try{const sizes={...JSON.parse(new TextDecoder().decode(await read('files.json')))};try{Object.assign(sizes,JSON.parse(new TextDecoder().decode(await read('files-extra.json'))));}catch{}
    if(data.store!==false)pageStore=await openPageStore({sizes,log:onLog});
    if(pageStore){const st=pageStore.stats();onLog('[store] '+st.pages+' pages ('+Math.round(st.bytes/1048576)+' MB) in the browser, limit '+Math.round(st.maxBytes/1048576)+' MB');setInterval(()=>pageStore.flush(),2000);}
    // Our own packages (System/AAO*.u) change with every menu deploy at the same size range: they are checked against the
    // server's ETag BEFORE the engine reads them. The background check below came too late once (iPhone, 9 Nov 02:58,
    // after the 02:30 package deploy): "changed on the server" in the middle of the load, old and new pages mixed ->
    // Assertion GObjBeginLoadCount==0 / DataCount>=sizeof(UObject) -> "The game stopped". One HEAD per file.
    if(pageStore)await Promise.all(Object.keys(sizes).filter(p=>/^System\/AAO[^/]*\.u$/i.test(p)).map(async p=>{try{
     const r=await fetch(new URL('raw-files/'+p,import.meta.url),{method:'HEAD',cache:'no-cache'});const tag=r.ok&&r.headers.get('ETag');
     if(tag){const n=pageStore.etag(p,tag);if(n)onLog('[store] '+p+' updated before the start ('+n+' old pages dropped)');}}catch{}}));
    let list=null;if(data.preloadMap&&/^[A-Za-z0-9_]+$/.test(data.preloadMap)){for(const name of [data.preloadMap,'_start']){const res=await fetch(new URL('preload/'+name+'.json',import.meta.url),{cache:'no-cache'});if(res.ok){list=await res.json();break;}}}
    if(list&&(list.pageSize||1<<20)===1<<20){const want=[],verify=new Set();
     for(const k of list.pages||[]){const i=k.lastIndexOf('#'),path=k.slice(0,i),page=Number(k.slice(i+1)),size=sizes[path];if(size===undefined||page*(1<<20)>=size)continue;
      if(pageStore&&pageStore.has(path,page)){verify.add(path);continue;}want.push({path,page,size});}
     // Files served from the store are checked against the server's ETag in the background (changed file: its pages
     // are dropped and come from the network next time).
     const shared=createPrefetchShared(want,{slots:64,aheadPages:pageStore?0:160});const t0=performance.now();
     const fetcher=new Worker(new URL('page-fetch-worker.mjs',import.meta.url),{type:'module'});
     fetcher.onmessage=({data:m})=>{if(!m.done)return;for(const [p,e] of m.etags)pageStore?.etag(p,e);pageStore?.flush();fetcher.terminate();
      onLog('[preload] '+data.preloadMap+': '+want.length+' pages downloaded in parallel ('+Math.round(m.ms)+' ms), '+(list.pages.length-want.length)+' from the browser store');progress('',true);};
     fetcher.onerror=e=>onLog('[preload] helper failed: '+(e.message||e));
     fetcher.postMessage({shared,base:import.meta.url,parallel:6,runPages:4,verify:[...verify]});
     if(want.length){prefetch=createPrefetchClient(shared);
      // Pages are taken out of the shared pool whenever the engine reads; while it does not (wasm start, a running
      // game) this timer does it, so the helper never stalls on a full pool and the whole list reaches the store.
      const idle=setInterval(()=>{const done=prefetch.finished();const n=pageCacheRef?pageCacheRef.take():pageStore?prefetch.drain((p,i,v)=>pageStore.put(p,i,v)):0;
       if(done&&!n)clearInterval(idle);},50);}
     onLog('[preload] '+data.preloadMap+': '+want.length+' of '+list.pages.length+' pages to download, setup '+Math.round(performance.now()-t0)+' ms');}}
   catch(err){onLog('[preload] failed: '+err.message);}}
  const r=await testEngine(read,undefined,{extraHeapMB:browserExtraHeapMB(data),network,graphicsBackend,readSync:data.preload?undefined:readSync,readRange:data.preload||data.paged===false?undefined:readRange,pageStore,prefetch,pageCacheBytes:pageStore?160<<20:256<<20,onPageActivity:st=>{pageStats=st;progress('');},onPageCache:c=>{pageCacheRef=c;},ticks:data.ticks,map:data.map,press:data.press,moveTicks:data.after,interactive:!!data.live,onLog,onAudio:data.live&&data.audio!==false?op=>audioOps.push(op):undefined,iniOverrides:data.ini||{}});
  if(r.interactive){self.postMessage({status:'LIVE',message:'Silnik działa na żywo; sterowanie z klawiatury i myszy.'});displayPaced=!!data.displayPaced;runLive(r.interactive,Number(data.fpsLimit)||0);return;}
  await report({status:r.status,verificationStatus:r.verificationStatus,scope:'Test inicjalizacji; brak potwierdzonego renderowania Bridge i sterowania grą',completedMapReturns:r.loadMapReturns,probe,renderer:r.rendererReport,mainLoop:r.mainLoop,deviceSummary:r.deviceSummary,regressionNotes:r.regressionNotes});
 }catch(error){await report({status:'FAIL',error:error.message,probe});}
};
