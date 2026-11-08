// Team voice chat (docs/VOICE-PLAN.md, phase P1): one LiveKit room per server and team. Our backend decides who may
// talk where (POST /api/voice/token: the player must be on that server, on team 0/1, not voice-muted); the launcher
// only connects with the token it gets. Push-to-talk on V (or an open mic), a speaking list at the left edge of the
// game (flag + name + pulsing speaker), a small chip with your own mic state. Voice is off until the player turns it
// on in Settings > Audio. The LiveKit browser SDK (Apache-2.0) is loaded from launcher/vendor/ the first time voice
// is needed, so players who never use it do not download it. In the Windows / Mac app the launcher window stays open
// behind the native game: voice works there too, the speaking list does not (P2: overlay window).
const LIB='vendor/livekit-client-2.23.0.umd.js',KEY='KeyV',SHOW_MS=1500,TEAM_MS=3000;
export function initVoice(x){
 const {el,api,t}=x;
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('voice.css',import.meta.url).href;document.head.appendChild(l);}
 let LK=null,lib=null,room=null,mic=null,address='',team=null,teamAt=0,tick=0,busy=false,down=false,chip=null,list=null,audioBox=null;
 let state='off',canTalk=true,speaking=new Map(),fadeTimers=new Map(),expires=0;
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
  chip.textContent=k?t(k,extra||{}):'';}
 function meta(p){try{return JSON.parse(p.metadata||'{}');}catch{return {};}}
 // radio card (owner, 8 Nov 2026): left edge (owner 14:40), radio icon + flag + rank insignia + name per talker
 const RADIO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="5.5" y="6.5" width="11" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="8" y="9" width="6" height="4" rx=".8" fill="currentColor"/><path d="M8.5 16h5M8.5 18.5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path class="vwave" d="M19 9.5c1.2 1.4 1.2 4.6 0 6M21.2 7.6c2.2 2.6 2.2 7.8 0 10.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
 function row(p){const m=meta(p),id=p.identity;let r=speaking.get(id);if(!r){r=el('div','vrow'+(p===room?.localParticipant?' me':'')+(m.team===1?' t1':' t0'));
   const ic=el('span','vradio');ic.innerHTML=RADIO;r.appendChild(ic);
   if(m.cc&&x.flagImg)r.appendChild(x.flagImg(String(m.cc).toLowerCase(),''));
   if(m.rank?.icon&&/^[a-z0-9_-]+$/i.test(m.rank.icon)){const i=el('img','vrank');i.src='launcher/assets/ranks/'+m.rank.icon+'.svg';i.alt=String(m.rank.abbr||'');i.title=String(m.rank.name||'');r.appendChild(i);}
   r.appendChild(el('span','vname',m.name||p.name||id));list.appendChild(r);speaking.set(id,r);}return r;}
 function onSpeakers(ps){const now=new Set(ps.map(p=>p.identity));
  try{x.onSpeaking?.(ps.filter(p=>!mutedNames.has(String(meta(p).name||p.name||'').toLowerCase())).map(p=>meta(p).name||p.name||p.identity));}catch{}
  for(const p of ps){if(mutedNames.has(String(meta(p).name||p.name||'').toLowerCase()))continue;const r=row(p);r.classList.add('on');r.style.setProperty('--lvl',String(Math.min(1,(p.audioLevel||0)*4+.3)));clearTimeout(fadeTimers.get(p.identity));}
  for(const [id,r] of speaking){if(now.has(id))continue;if(fadeTimers.has(id))continue;
   fadeTimers.set(id,setTimeout(()=>{r.classList.remove('on');r.classList.add('out');setTimeout(()=>{r.remove();speaking.delete(id);fadeTimers.delete(id);},300);},SHOW_MS));}}
 // own talking state for the game server (native ArmyOps.exe players see the speaker / radio card from it): sent on
 // change and repeated every 3 s while talking (the backend forgets a report after 6 s)
 let talkOn=false,talkTimer=0;
 function sendTalk(on){if(!address)return;api('voice/talking',{server:address,on}).catch(()=>{});}
 function setTalk(on){on=!!on;if(on===talkOn)return;talkOn=on;clearInterval(talkTimer);talkTimer=0;sendTalk(on);if(on)talkTimer=setInterval(()=>sendTalk(true),3000);}
 function clearRows(){try{x.onSpeaking?.([]);}catch{}for(const tm of fadeTimers.values())clearTimeout(tm);fadeTimers.clear();for(const r of speaking.values())r.remove();speaking.clear();}
 // --- which server, which team (the roster the game server sends every 2 s, as the kill feed does)
 async function resolve(){const a=x.address?.();if(a)return a;const n=key(x.native?.());if(!n)return '';
  try{const d=await api('servers');const of=s=>[s.nativeAddress,s.native,s.publicPort?location.hostname+':'+s.publicPort:''].map(v=>key(v));
   return (d.servers||[]).find(s=>of(s).includes(n))?.address||'';}catch{return '';}}
 async function refreshTeam(addr){if(Date.now()-teamAt<TEAM_MS)return;teamAt=Date.now();
  try{const d=await api('servers');const s=(d.servers||[]).find(v=>v.address===addr);const me=(s?.playerList||[]).find(p=>key(p.name)===key(x.me()?.username));
   team=me&&(me.team===0||me.team===1)?me.team:null;}catch{}}
 // --- the room
 async function connect(addr,tm){const tok=await api('voice/token',{server:addr});await loadLib();
  const dev=x.mic?.()||'';
  const r=new LK.Room({adaptiveStream:false,dynacast:false,audioCaptureDefaults:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(dev?{deviceId:dev}:{})},
   publishDefaults:{dtx:true,red:true,audioPreset:LK.AudioPresets?.speech}});
  r.on(LK.RoomEvent.TrackSubscribed,(track,pub,participant)=>{if(track.kind!=='audio')return;const a=track.attach();a.dataset.sid=track.sid;a.dataset.who=String(meta(participant).name||participant?.identity||'').toLowerCase();a.muted=mutedNames.has(a.dataset.who);audioBox.appendChild(a);const sink=x.sink?.();if(sink&&a.setSinkId)a.setSinkId(sink).catch(()=>{});});
  r.on(LK.RoomEvent.TrackUnsubscribed,(track)=>{if(track.kind==='audio')track.detach().forEach(e=>e.remove());});
  r.on(LK.RoomEvent.ActiveSpeakersChanged,onSpeakers);
  r.localParticipant.on(LK.ParticipantEvent.IsSpeakingChanged,sp=>{if(room===r)setTalk(sp);});
  r.on(LK.RoomEvent.Disconnected,()=>{if(room===r){room=null;mic=null;clearRows();if(state!=='off')setState('joining');}});
  await r.connect(tok.url,tok.token);room=r;address=addr;team=tm;canTalk=!!tok.canTalk;expires=tok.expires||0;
  if(!canTalk)return setState('staffmute');
  try{await r.localParticipant.setMicrophoneEnabled(true);mic=r.localParticipant.getTrackPublication(LK.Track.Source.Microphone)||null;}
  catch(e){mic=null;return setState('denied');}
  if(mode()==='ptt'&&!down)await mic?.track?.mute();applyMic();}
 function applyMic(){if(!room||!canTalk)return;if(!mic?.track){setState('denied');return;}
  const open=mode()==='open'||down;if(open)mic.track.unmute().catch(()=>{});else mic.track.mute().catch(()=>{});
  setState(mode()==='open'?'open':down?'talking':'hold');}
 async function disconnect(){setTalk(false);tick&&clearInterval(tick);tick=0;const r=room;room=null;mic=null;down=false;clearRows();if(r)try{await r.disconnect();}catch{}
  if(audioBox)audioBox.replaceChildren();setState(x.inGame?.()&&mode()!=='off'?'idle':'off');}
 // --- the loop: every 2 s while the player is in a game with voice on
 async function step(){if(busy)return;busy=true;try{
   if(!x.inGame?.()||mode()==='off'){if(room||state!=='off')await disconnect();return;}
   ensureUi();const addr=await resolve();if(!addr){if(room)await disconnect();setState('joining');return;}
   await refreshTeam(addr);
   if(team==null){if(room)await disconnect();setState('noteam');return;}
   if(room&&(address!==addr||room._aacTeam!==team)){await disconnect();}
   if(!room){setState('joining');try{await connect(addr,team);room&&(room._aacTeam=team);}catch(e){const s=e?.status;setState(s===403?'noteam':'error',{msg:e?.data?.error||e?.message||''});}}
   else applyMic();
  }catch{}finally{busy=false;}}
 function start(){if(tick)return;ensureUi();tick=setInterval(step,2000);step();}
 function stop(){disconnect();}
 // --- push-to-talk: V on the page (the game canvas does not stop the event), ignored while typing in a field
 const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable;
 document.addEventListener('keydown',ev=>{if(ev.code!==KEY||ev.repeat||typing()||!room||mode()!=='ptt')return;down=true;applyMic();});
 document.addEventListener('keyup',ev=>{if(ev.code!==KEY||!down)return;down=false;applyMic();});
 window.addEventListener('blur',()=>{if(down){down=false;applyMic();}});
 // desktop app with the original ArmyOps.exe in front: the helper reports V down / up (desktop/native/aao285-run.cs --ptt)
 try{window.aao285Desktop?.onPtt?.(on=>{if(!room||mode()!=='ptt'||on===down)return;down=on;applyMic();});}catch{}
 // Score page card "Mute voice": this client stops hearing that player for the match (the game's own 'mute' is admin-only).
 const mutedNames=new Set();
 function setPlayerMuted(name,on){const k=String(name||'').toLowerCase();if(!k)return;if(on)mutedNames.add(k);else mutedNames.delete(k);for(const a of audioBox?.querySelectorAll?.('audio')||[])if(a.dataset.who===k)a.muted=on;}
 // preview for tests and screenshots: fake talkers [{name,cc,team,rank}] (no audio, no room)
 function preview(ps){ensureUi();onSpeakers((ps||[]).map((m,i)=>({identity:'preview'+i,name:m.name,audioLevel:.2,metadata:JSON.stringify(m)})));}
 return {start,stop,step,setPlayerMuted,preview,settingsChanged(){if(room){const m=mode();if(m==='off')disconnect();else applyMic();}else if(x.inGame?.()&&mode()!=='off')start();},get connected(){return !!room;},get state(){return state;}};}
// Microphones for Settings > Audio: names appear after the first permission (enumerateDevices), the id is saved per account.
export async function listMicrophones(){try{return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default');}catch{return [];}}
