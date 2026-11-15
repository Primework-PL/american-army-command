// Team voice chat (docs/VOICE-PLAN.md, phase P1): one LiveKit room per server and team. Our backend decides who may
// talk where (POST /api/voice/token: the player must be on that server, on team 0/1, not voice-muted); the launcher
// only connects with the token it gets. Push-to-talk on V (or an open mic), a speaking list at the left edge of the
// game (flag + name + pulsing speaker), a small chip with your own mic state. Voice is off until the player turns it
// on in Settings > Audio. The LiveKit browser SDK (Apache-2.0) is loaded from launcher/vendor/ the first time voice
// is needed, so players who never use it do not download it. In the Windows / Mac app the launcher window stays open
// behind the native game: voice works there too, the speaking list does not (P2: overlay window).
import {keyOr,matchesKey,matchesMouse,keyLabel} from './pttkey.mjs';
// Push-to-talk (owner, 8 Nov 2026: "jak tylko klikam ... automatycznie pojawia sie moj mikrofonik ... jak puszczam to od
// razu znika"): the key is the player's choice (x.pttKey(), pttkey.mjs, default Ctrl). Own row + level bar are drawn
// LOCALLY on key down / up (no server round trip, no speech detection); the talking report for the game servers goes
// out on key down too. The mic itself stays open TAIL_MS after the release so the last word is not cut (Discord /
// TeamSpeak style release delay); the UI does not wait for it.
const LIB='vendor/livekit-client-2.23.0.umd.js',SHOW_MS=400,TEAM_MS=3000,TAIL_MS=150,OPEN_ON=.2,OPEN_HANG=700,TALK_BEAT=2000,SHARED_KINDS=new Set(['ffa','coop']);
export function initVoice(x){
 const {el,api,t}=x;
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('voice.css',import.meta.url).href;document.head.appendChild(l);}
 let LK=null,lib=null,room=null,mic=null,address='',team=null,teamAt=0,tick=0,busy=false,down=false,chip=null,list=null,audioBox=null;
 let state='off',canTalk=true,speaking=new Map(),fadeTimers=new Map(),expires=0,tailTimer=0,selfOn=false,meter=null,lastNames='',gateOn=false,gateAt=-1e9,lkSpeak=false;
 const pttKey=()=>keyOr(x.pttKey?.());
 const key=n=>String(n||'').toLowerCase();
 const mode=()=>x.mode?.()||'off';
 function loadLib(){if(LK)return Promise.resolve(LK);if(lib)return lib;
  lib=new Promise((ok,bad)=>{if(window.LivekitClient)return ok(LK=window.LivekitClient);const s=document.createElement('script');s.src=new URL(LIB,import.meta.url).href;
   s.onload=()=>window.LivekitClient?ok(LK=window.LivekitClient):bad(new Error('LiveKit SDK missing'));s.onerror=()=>bad(new Error('LiveKit SDK failed to load'));document.head.appendChild(s);});
  return lib;}
 // --- UI: chip (own state) and the speaking list, both inside the game stage so they stay in full screen
 function stage(){return x.stage?.()||document.body;}
 function ensureUi(){const st=stage();if(!chip||!chip.isConnected){chip=el('div','vchip');chip.setAttribute('aria-live','polite');st.appendChild(chip);}
  if(!list||!list.isConnected){list=el('div','vlist');list.setAttribute('aria-live','off');st.appendChild(list);}
  if(!audioBox){audioBox=el('div','vaudio');audioBox.hidden=true;document.body.appendChild(audioBox);}}
 function setState(s,extra){state=s;if(!chip)return;chip.dataset.state=s;chip.className='vchip'+(s==='off'||s==='idle'?' hidden':'');
  const k={joining:'voiceJoining',hold:'voiceHoldV',talking:'voiceTalking',open:'voiceMicOn',staffmute:'voiceStaffMute',noteam:'voiceNoTeam',denied:'voiceMicDenied',error:'voiceError'}[s];
  chip.textContent=k?t(k,{key:keyLabel(pttKey()),...(extra||{})}):'';}
 function meta(p){try{return JSON.parse(p.metadata||'{}');}catch{return {};}}
 // radio card (owner, 8 Nov 2026): left edge (owner 14:40), radio icon + flag + rank insignia + name per talker
 const RADIO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="5.5" y="6.5" width="11" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="8" y="9" width="6" height="4" rx=".8" fill="currentColor"/><path d="M8.5 16h5M8.5 18.5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path class="vwave" d="M19 9.5c1.2 1.4 1.2 4.6 0 6M21.2 7.6c2.2 2.6 2.2 7.8 0 10.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
 function row(p){const m=meta(p),id=p.identity;let r=speaking.get(id);if(!r){r=el('div','vrow'+(p===room?.localParticipant?' me':'')+(m.team===1?' t1':' t0'));
   const ic=el('span','vradio');ic.innerHTML=RADIO;r.appendChild(ic);
   if(m.cc&&x.flagImg)r.appendChild(x.flagImg(String(m.cc).toLowerCase(),''));
   if(m.rank?.icon&&/^[a-z0-9_-]+$/i.test(m.rank.icon)){const i=el('img','vrank');i.src='launcher/assets/ranks/'+m.rank.icon+'.svg';i.alt=String(m.rank.abbr||'');i.title=String(m.rank.name||'');r.appendChild(i);}
   r.appendChild(el('span','vname',m.name||p.name||id));list.appendChild(r);speaking.set(id,r);}return r;}
 let remote=[];
 function pushSpeaking(){const names=[...remote,...(selfOn?[x.me()?.username||'']:[])].filter(Boolean);const k=names.join('|');if(k===lastNames)return;lastNames=k;try{x.onSpeaking?.(names);}catch{}}
 function onSpeakers(ps){const local=room?.localParticipant;
  // open mic: own row follows the voice detection; push-to-talk: the key (setSelf)
  if(mode()==='open'&&local){lkSpeak=ps.includes(local);openTalk();}
  ps=ps.filter(p=>p!==local);const now=new Set(ps.map(p=>p.identity));if(selfOn&&local)now.add(local.identity);
  remote=ps.filter(p=>!isMuted(meta(p).name||p.name||'')).map(p=>meta(p).name||p.name||p.identity);pushSpeaking();
  for(const p of ps){if(isMuted(meta(p).name||p.name||''))continue;const r=row(p);r.classList.add('on');r.style.setProperty('--lvl',String(Math.min(1,(p.audioLevel||0)*4+.3)));clearTimeout(fadeTimers.get(p.identity));}
  for(const [id,r] of speaking){if(now.has(id)||r.classList.contains('me'))continue;if(fadeTimers.has(id))continue;
   fadeTimers.set(id,setTimeout(()=>{r.classList.remove('on');r.classList.add('out');setTimeout(()=>{r.remove();speaking.delete(id);fadeTimers.delete(id);},300);},SHOW_MS));}}
 // own talking state for the game server (native ArmyOps.exe players see the speaker / radio card from it): sent on
 // change and repeated every 2 s while talking (the backend forgets a report after 6 s). Owner 9 Nov 2026 ("mowi gdzies
 // jak duch"): a report that fails (network, roster a moment behind after a join) is retried after 0.4 s, not at the
 // next beat, so nobody talks without a row and nobody keeps a row after letting go.
 let talkOn=false,talkTimer=0,talkRetry=0;
 function sendTalk(on,tries=0){if(!address)return;const a=address;clearTimeout(talkRetry);talkRetry=0;
  api('voice/talking',{server:a,on}).catch(()=>{if(talkOn===on&&address===a&&tries<15)talkRetry=setTimeout(()=>{talkRetry=0;if(talkOn===on&&address===a)sendTalk(on,tries+1);},400);});}
 function setTalk(on){on=!!on;if(on===talkOn)return;talkOn=on;clearInterval(talkTimer);talkTimer=0;sendTalk(on);if(on)talkTimer=setInterval(()=>sendTalk(true),TALK_BEAT);}
 // open mic: talking = LiveKit's speech detection OR the mic level gate (quiet speech LiveKit misses still lights up)
 function openTalk(){if(mode()!=='open')return;const on=!!room&&canTalk&&!!mic?.track&&(gateOn||lkSpeak);if(on!==selfOn)setSelf(on);setTalk(on);}
 function clearRows(){stopMeter();selfOn=false;gateOn=false;lkSpeak=false;remote=[];lastNames='';try{x.onSpeaking?.([]);}catch{}for(const tm of fadeTimers.values())clearTimeout(tm);fadeTimers.clear();for(const r of speaking.values())r.remove();speaking.clear();}
 // --- own row: shown / removed at once, with a horizontal level bar under the name (only under your own name)
 function setSelf(on){on=!!on&&!!room;if(on===selfOn)return;selfOn=on;const lp=room?.localParticipant;
  if(lp){const id=lp.identity;clearTimeout(fadeTimers.get(id));fadeTimers.delete(id);
   if(on){ensureUi();const r=row(lp);r.classList.remove('out');r.classList.add('on');if(!r.querySelector('.vmeter')){const m=el('span','vmeter');m.appendChild(el('i',''));r.appendChild(m);}}
   else{const r=speaking.get(id);if(r){r.remove();speaking.delete(id);}}}
  if(on)startMeter();else if(mode()!=='open')stopMeter();pushSpeaking();}
 // level: the mic track itself (Web Audio), every 40 ms (timers keep running behind the native game: the app turns
 // background throttling off); goes to the own row, to the browser engine's radio card and to the native one (x.onLevel)
 function startMeter(){if(meter||!mic?.track?.mediaStreamTrack)return;
  try{const ac=new AudioContext(),src=ac.createMediaStreamSource(new MediaStream([mic.track.mediaStreamTrack])),an=ac.createAnalyser();an.fftSize=512;src.connect(an);
   const buf=new Float32Array(an.fftSize);let smooth=0;
   meter={ac,timer:setInterval(()=>{an.getFloatTimeDomainData(buf);let sum=0;for(const v of buf)sum+=v*v;const rms=Math.sqrt(sum/buf.length);
    const lvl=Math.min(1,Math.sqrt(rms*6));smooth=lvl>smooth?lvl:smooth*.75+lvl*.25;
    // open mic: the level gate (on at OPEN_ON, held OPEN_HANG ms after the last loud frame so words do not flicker)
    if(mode()==='open'){const t=performance.now();if(smooth>=OPEN_ON)gateAt=t;const g=t-gateAt<OPEN_HANG;if(g!==gateOn){gateOn=g;openTalk();}}
    const r=room&&speaking.get(room.localParticipant.identity);r?.style.setProperty('--mic',smooth.toFixed(3));try{x.onLevel?.(Math.round(smooth*100));}catch{}},40)};}catch{meter=null;}}
 function stopMeter(){if(!meter)return;clearInterval(meter.timer);meter.ac.close().catch(()=>{});meter=null;try{x.onLevel?.(0);}catch{}}
 // --- which server, which team (the roster the game server sends every 2 s, as the kill feed does)
 async function resolve(){const a=x.address?.();if(a)return a;const n=key(x.native?.());if(!n)return '';
  try{const d=await api('servers');const of=s=>[s.nativeAddress,s.native,s.publicPort?location.hostname+':'+s.publicPort:''].map(v=>key(v));
   return (d.servers||[]).find(s=>of(s).includes(n))?.address||'';}catch{return '';}}
 async function refreshTeam(addr){if(Date.now()-teamAt<TEAM_MS)return;teamAt=Date.now();
  try{const d=await api('servers');const s=(d.servers||[]).find(v=>v.address===addr);const me=(s?.playerList||[]).find(p=>key(p.name)===key(x.me()?.username));
   team=me?(SHARED_KINDS.has(s?.kind)?'all':me.team===0||me.team===1?me.team:null):null;}catch{}}
 // --- the room
 async function connect(addr,tm){const tok=await api('voice/token',{server:addr});await loadLib();
  const dev=x.mic?.()||'';
  const r=new LK.Room({adaptiveStream:false,dynacast:false,audioCaptureDefaults:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(dev?{deviceId:dev}:{})},
   publishDefaults:{dtx:true,red:true,audioPreset:LK.AudioPresets?.speech}});
  r.on(LK.RoomEvent.TrackSubscribed,(track,pub,participant)=>{if(track.kind!=='audio')return;const a=track.attach();a.dataset.sid=track.sid;a.dataset.who=String(meta(participant).name||participant?.identity||'').toLowerCase();a.muted=isMuted(a.dataset.who);audioBox.appendChild(a);const sink=x.sink?.();if(sink&&a.setSinkId)a.setSinkId(sink).catch(()=>{});});
  r.on(LK.RoomEvent.TrackUnsubscribed,(track)=>{if(track.kind==='audio')track.detach().forEach(e=>e.remove());});
  r.on(LK.RoomEvent.ActiveSpeakersChanged,onSpeakers);
  r.localParticipant.on(LK.ParticipantEvent.IsSpeakingChanged,sp=>{if(room===r&&mode()==='open'){lkSpeak=!!sp;openTalk();}});
  r.on(LK.RoomEvent.Disconnected,()=>{if(room===r){room=null;mic=null;clearRows();if(state!=='off')setState('joining');}});
  await r.connect(tok.url,tok.token);room=r;address=addr;team=tm;canTalk=!!tok.canTalk;expires=tok.expires||0;
  if(!canTalk)return setState('staffmute');
  try{await r.localParticipant.setMicrophoneEnabled(true);mic=r.localParticipant.getTrackPublication(LK.Track.Source.Microphone)||null;}
  catch(e){mic=null;return setState('denied');}
  if(mode()==='ptt'&&!down)await mic?.track?.mute();applyMic();}
 function applyMic(){if(!room||!canTalk)return;if(!mic?.track){setState('denied');return;}
  const open=mode()==='open'||down;clearTimeout(tailTimer);tailTimer=0;
  if(open)mic.track.unmute().catch(()=>{});else tailTimer=setTimeout(()=>{tailTimer=0;if(!(mode()==='open'||down))mic?.track?.mute().catch(()=>{});},TAIL_MS);
  if(mode()==='open')startMeter();
  setState(mode()==='open'?'open':down?'talking':'hold');}
 // push-to-talk edge: UI + talking report at once, the mic follows (applyMic)
 function ptt(on){on=!!on;if(!room||mode()!=='ptt'||on===down)return;down=on;applyMic();if(canTalk&&mic?.track){setSelf(on);setTalk(on);}}
 async function disconnect(){setTalk(false);tick&&clearInterval(tick);tick=0;const r=room;room=null;mic=null;down=false;clearRows();if(r)try{await r.disconnect();}catch{}
  clearTimeout(tailTimer);tailTimer=0;if(audioBox)audioBox.replaceChildren();setState(x.inGame?.()&&mode()!=='off'?'idle':'off');}
 // --- the loop: every 2 s while the player is in a game with voice on
 async function step(){if(busy)return;busy=true;try{
   if(!x.inGame?.()||mode()==='off'){if(room||state!=='off')await disconnect();return;}
   ensureUi();const addr=await resolve();if(!addr){if(room)await disconnect();setState('joining');return;}
   await refreshTeam(addr);
   if(team==null){if(room)await disconnect();setState('noteam');return;}
   if(room&&(address!==addr||room._aacTeam!==team)){await disconnect();}
   if(!room){setState('joining');try{await connect(addr,team);room&&(room._aacTeam=team);}catch(e){const s=e?.status;setState(s===403?'noteam':'error',{msg:e?.data?.error||e?.message||''});}}
   else applyMic();
   if(room)syncMutes();
  }catch{}finally{busy=false;}}
 function start(){if(tick)return;ensureUi();tick=setInterval(step,2000);step();}
 function stop(){disconnect();}
 // --- push-to-talk on the page (browser engine; the game canvas does not stop the events), not while typing in a field;
 // capture phase so the key / button is seen before anything else on the page
 const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable;
 document.addEventListener('keydown',ev=>{if(ev.repeat||!matchesKey(ev,pttKey())||typing())return;ptt(true);},true);
 document.addEventListener('keyup',ev=>{if(matchesKey(ev,pttKey()))ptt(false);},true);
 document.addEventListener('mousedown',ev=>{if(matchesMouse(ev,pttKey())&&!typing())ptt(true);},true);
 document.addEventListener('mouseup',ev=>{if(matchesMouse(ev,pttKey()))ptt(false);},true);
 window.addEventListener('blur',()=>ptt(false));
 // desktop app with the original ArmyOps.exe in front: the helper reports the key's down / up (aao285-run.cs --ptt <vk>)
 try{window.aao285Desktop?.onPtt?.(on=>ptt(on));}catch{}
 // Score page card "Mute voice": this client stops hearing that player for the match (the game's own 'mute' is admin-only).
 // Owner 15 Nov 2026 (native game too): the game's Score page sends the mutes through its server to the backend; this
 // client reads them every 2 s (GET /api/voice/mutes: names + "all voice off") and keeps those players silent.
 const mutedNames=new Set();let srvMuted=new Set(),muteAll=false;
 function isMuted(name){const k=String(name||'').toLowerCase();if(!k||k===String(x.me()?.username||'').toLowerCase())return false;return muteAll||mutedNames.has(k)||srvMuted.has(k);}
 function applyMutes(){for(const a of audioBox?.querySelectorAll?.('audio')||[])a.muted=isMuted(a.dataset.who);}
 async function syncMutes(){try{const d=await api('voice/mutes');srvMuted=new Set((d?.names||[]).map(n=>String(n).toLowerCase()));muteAll=!!d?.all;applyMutes();}catch{}}
 function setPlayerMuted(name,on){const k=String(name||'').toLowerCase();if(!k)return;if(on)mutedNames.add(k);else{mutedNames.delete(k);srvMuted.delete(k);}applyMutes();}
 function setMuteAll(on){muteAll=!!on;applyMutes();}
 // preview for tests and screenshots: fake talkers [{name,cc,team,rank}] (no audio, no room)
 function preview(ps){ensureUi();onSpeakers((ps||[]).map((m,i)=>({identity:'preview'+i,name:m.name,audioLevel:.2,metadata:JSON.stringify(m)})));}
 return {start,stop,step,setPlayerMuted,setMuteAll,isMuted,preview,settingsChanged(){if(room){const m=mode();if(m==='off')disconnect();else{if(m!=='ptt'){down=false;}gateOn=false;lkSpeak=false;if(m!=='open'||!down)setSelf(false);if(m!=='open')stopMeter();setTalk(false);applyMic();}}else if(x.inGame?.()&&mode()!=='off')start();},get connected(){return !!room;},get state(){return state;}};}
// Microphones for Settings > Audio: names appear after the first permission (enumerateDevices), the id is saved per account.
export async function listMicrophones(){try{return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default');}catch{return [];}}
