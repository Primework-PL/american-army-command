// Music control + launcher music (owner, 9 Nov 2026).
// - Sign-in screen: "Army.wav ... automatycznie sie wlaczala jak ktos odpali launcher ale tylko Launcher windows, ten
//   przegladarkowy nie, i zeby byl glosniczek do wyciszania z suwaczkiem" + "i zapetl ja plynnie".
// - Signed in: "awesome_music_army_main.wav to jest muzyka ktora ma dzialac w tle w samym launcherze ... od razu po
//   zalogowaniu bedzie ta muzyczka": the launcher crossfades to it when the player signs in (and back on sign-out).
// Both only in the Windows desktop app (window.aao285Desktop, platform win32); the browser launcher and the Mac app never
// load them.
// - "jak sie zaczna jakies muzyczki to powinien sie pojawic glosniczek z regulacja": the speaker + slider in the top bar
//   control EVERY launcher music. In the Windows app it is always there; elsewhere it appears while a music plays (the
//   matchmaking tracks of matchmaking.mjs register themselves with attach()) and hides again when they stop.
// Speaker button = mute, slider = volume; both kept per device in localStorage aaMusic.
// The launcher tracks fade out while a game runs (native ArmyOps.exe states, or body.playing for the built-in engine) or
// while matchmaking plays its own tracks (duck).
// Seamless loops through Web Audio over the exact length of the original WAV (an <audio loop> leaves a gap, and MP3 adds
// encoder padding): Army.wav = 3 024 000 frames (30 bars at 105 BPM), awesome_music_army_main.wav = 4 057 200 frames
// (92.000 s). skip = the encoder delay of our MP3s (lameenc, 44.1 kHz): the decoded audio is 1105 frames later
// than in the WAV (cross-correlated against both WAVs, 9 Nov). Re-measure when a
// file is re-encoded.
// Signed in since 9 Nov 2026 (owner: "jednak wstaw ta muzyke do launchera"): "Legionnaire (2022 Remaster)" by Scott Buckley,
// CC BY 4.0 (scottbuckley.com.au; credited in Help and on the speaker). A complete piece, not a loop cut: it plays to its end
// and starts again (no frames = the whole decoded file). launcher-main.mp3 stays in assets for a switch back.
const KEY='aaMusic',FADE=1.2,XFADE=2.5,RATE=44100;
const TRACKS={gate:{file:'assets/audio/menu-army.mp3',frames:3024000,skip:1105},hub:{file:'assets/audio/launcher-legionnaire.mp3'}};
const CREDIT='Music: "Legionnaire" by Scott Buckley (CC BY 4.0)';
const read=()=>{try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return {vol:Number.isFinite(s.vol)?Math.max(0,Math.min(1,s.vol)):.4,muted:!!s.muted};}catch{return {vol:.4,muted:false};}};
const GAME_ON=new Set(['starting','connecting','loading','joined','playing']),GAME_OFF=new Set(['closed','failed','pac-ban']);

export function initMenuMusic({desktop=window.aao285Desktop}={}){
 const box=document.getElementById('music');if(!box)return null;
 const AC=window.AudioContext||window.webkitAudioContext;
 const menuOn=!!(AC&&desktop?.isDesktop&&desktop.platform==='win32');
 const btn=box.querySelector('.music-toggle'),slider=box.querySelector('.music-vol');
 let {vol,muted}=read(),nativeOn=false,builtinOn=false,ducked=false,suspendTimer=0;
 const level=()=>muted?0:vol;
 // other music (matchmaking's tracks): its gain node follows the speaker; k scales it against the menu level
 const extra=new Set();
 const show=()=>{box.hidden=!(menuOn||extra.size>0);};
 const applyExtra=sec=>{for(const e of extra){try{e.gain.gain.setTargetAtTime(Math.min(1,level()*e.k),e.ctx.currentTime,sec);}catch{}}};
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({vol,muted}));}catch{}};
 const paint=()=>{const off=muted||vol===0;box.classList.toggle('off',off);btn.setAttribute('aria-pressed',String(off));
  slider.value=String(Math.round(vol*100));slider.style.setProperty('--fill',Math.round(vol*100)+'%');};
 // launcher tracks (Windows app only): master gain = speaker / game / duck; each track its own gain for the crossfade
 let ctx=null,master=null,want='';const tr={};
 const target=()=>muted||nativeOn||builtinOn||ducked?0:vol;
 const which=()=>document.body.classList.contains('signed-in')?'hub':'gate';
 const load=k=>{const t=tr[k];if(t.loading)return t.loading;
  t.loading=fetch(new URL(TRACKS[k].file,import.meta.url)).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();})
   .then(b=>ctx.decodeAudioData(b)).then(b=>{t.buffer=b;return b;}).catch(e=>{console.warn('[music]',k,e.message);t.loading=null;throw e;});return t.loading;};
 const startTrack=k=>{const t=tr[k],T=TRACKS[k];if(t.node||!t.buffer)return;const n=ctx.createBufferSource();n.buffer=t.buffer;n.loop=true;
  n.loopStart=T.frames?T.skip/RATE:0;n.loopEnd=T.frames?Math.min(t.buffer.duration,(T.skip+T.frames)/RATE):t.buffer.duration;n.connect(t.gain);n.start(0,n.loopStart);t.node=n;};
 const stopTrack=(k,at)=>{const t=tr[k];if(!t.node)return;const n=t.node;t.node=null;try{n.stop(at);}catch{}};
 // the track for the current screen fades in, the other one fades out (and stops, so it starts from its beginning next time)
 const pick=(sec=XFADE)=>{if(!ctx)return;const k=which();if(k===want)return;want=k;const now=ctx.currentTime;
  for(const o of Object.keys(TRACKS))if(o!==k){const g=tr[o].gain.gain;g.cancelScheduledValues(now);g.setValueAtTime(g.value,now);g.linearRampToValueAtTime(0,now+sec);stopTrack(o,now+sec+.05);}
  load(k).then(()=>{if(want!==k)return;startTrack(k);const t=ctx.currentTime,g=tr[k].gain.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(1,t+sec);fade();}).catch(()=>{});};
 // ramps the master to the target; at 0 the context is suspended (nothing decoded or mixed while muted / in game)
 const fade=(sec=FADE)=>{if(!ctx)return;const to=target(),t=ctx.currentTime,g=master.gain;clearTimeout(suspendTimer);
  g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(to,t+Math.max(.01,sec));
  if(to>0){if(ctx.state!=='running')ctx.resume().catch(()=>{});}
  else suspendTimer=setTimeout(()=>{if(!target()&&ctx.state==='running')ctx.suspend().catch(()=>{});},sec*1000+100);};
 btn.addEventListener('click',()=>{if(vol===0){vol=.4;muted=false;}else muted=!muted;save();paint();fade(muted?.25:.6);applyExtra(muted?.08:.2);});
 slider.addEventListener('input',()=>{vol=Math.max(0,Math.min(1,Number(slider.value)/100));if(vol>0)muted=false;save();paint();fade(.12);applyExtra(.04);});
 paint();show();
 // the licence asks for the credit where the music is heard (also in Help): under the speaker's own tooltip
 if(menuOn)btn.addEventListener('mouseenter',()=>{btn.title=(btn.getAttribute('aria-label')||'')+'\n'+CREDIT;});
 if(menuOn){
  ctx=new AC({latencyHint:'playback'});master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  for(const k of Object.keys(TRACKS)){const g=ctx.createGain();g.gain.value=0;g.connect(master);tr[k]={gain:g,node:null,buffer:null,loading:null};}
  // first start; if Chromium still wants a gesture, the first click or key anywhere resumes it
  const onGesture=()=>{if(target()&&ctx.state!=='running')ctx.resume().catch(()=>{});};
  window.addEventListener('pointerdown',onGesture,true);window.addEventListener('keydown',onGesture,true);
  // the native game and the built-in engine report separately, so one ending never restarts music over the other
  let inGame=false;const game=()=>{const on=nativeOn||builtinOn;if(on===inGame)return;inGame=on;fade(on?.5:FADE);};
  desktop.onNative?.(s=>{const st=s?.state;if(GAME_ON.has(st))nativeOn=true;else if(GAME_OFF.has(st))nativeOn=false;game();});
  // body classes: playing (built-in engine), signed-in (sign-in screen -> launcher track)
  new MutationObserver(()=>{builtinOn=document.body.classList.contains('playing');game();pick();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  pick(.8);}
 return {
  // matchmaking's own tracks play: the launcher music steps aside meanwhile
  duck(on){on=!!on;if(on===ducked)return;ducked=on;fade(on?.3:FADE);},
  // another music starts: its gain follows the speaker (level x k) and the speaker shows while it plays; call the returned
  // function when it stops
  attach(actx,g,k=1){const e={ctx:actx,gain:g,k};extra.add(e);try{g.gain.cancelScheduledValues(actx.currentTime);g.gain.setValueAtTime(0,actx.currentTime);}catch{}
   applyExtra(.06);show();return ()=>{if(extra.delete(e))show();};},
  level,
  state:()=>({menu:menuOn,track:want,ducked,vol,muted,extra:extra.size,shown:!box.hidden,context:ctx?.state||'',master:master?.gain.value??0,
   tracks:Object.fromEntries(Object.entries(tr).map(([k,t])=>[k,{gain:+t.gain.gain.value.toFixed(3),playing:!!t.node,frames:t.buffer?.length||0,loop:t.node?[t.node.loopStart,t.node.loopEnd]:null}])),time:ctx?.currentTime||0})};
}
