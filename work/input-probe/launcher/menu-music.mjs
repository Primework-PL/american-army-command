// Menu music (owner, 9 Nov 2026: "Army.wav ... automatycznie sie wlaczala jak ktos odpali launcher ale tylko Launcher
// windows, ten przegladarkowy nie, i zeby byl glosniczek do wyciszania z suwaczkiem" + "i zapetl ja plynnie").
// Only in the Windows desktop app (window.aao285Desktop, platform win32): the browser launcher and the Mac app stay silent
// and never load the file. Starts by itself when the page opens (Electron allows autoplay; a first click/key is the
// fallback), fades out while a game runs (native ArmyOps.exe states, or body.playing for the built-in engine) and back
// in when it closes. Speaker button = mute, slider = volume; both kept per device in localStorage aaMusic.
// Seamless loop: Army.wav is exactly 30 bars (3 024 000 frames at 44.1 kHz = 68.571 s, 105 BPM), so the decoded buffer
// loops sample-exact through Web Audio over that length (an <audio loop> leaves a gap, and MP3 adds encoder padding);
// the track's own quiet intro / decaying tail meet at the loop point.
// SKIP: the encoder delay of menu-army.mp3 (lameenc 160 kb/s from Army.wav): the decoded file's first sound is 1109
// frames later than in the WAV (measured 9 Nov), so the loop starts there. Re-measure when the MP3 is re-encoded.
const KEY='aaMusic',FADE=1.2,LOOP_FRAMES=3024000,RATE=44100,SKIP=1109;
const read=()=>{try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return {vol:Number.isFinite(s.vol)?Math.max(0,Math.min(1,s.vol)):.4,muted:!!s.muted};}catch{return {vol:.4,muted:false};}};
const GAME_ON=new Set(['starting','connecting','loading','joined','playing']),GAME_OFF=new Set(['closed','failed','pac-ban']);

export function initMenuMusic({desktop=window.aao285Desktop,src=new URL('assets/audio/menu-army.mp3',import.meta.url).href}={}){
 const box=document.getElementById('music');
 if(!desktop?.isDesktop||desktop.platform!=='win32'||!box)return null;
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 const btn=box.querySelector('.music-toggle'),slider=box.querySelector('.music-vol');
 let {vol,muted}=read(),nativeOn=false,builtinOn=false,ducked=false,node=null,buffer=null,suspendTimer=0;
 const ctx=new AC({latencyHint:'playback'}),gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);
 const target=()=>muted||nativeOn||builtinOn||ducked?0:vol;
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({vol,muted}));}catch{}};
 const paint=()=>{const off=muted||vol===0;box.classList.toggle('off',off);btn.setAttribute('aria-pressed',String(off));
  slider.value=String(Math.round(vol*100));slider.style.setProperty('--fill',Math.round(vol*100)+'%');};
 // one looping source for the whole session: exactly the 30 bars, after the MP3 encoder delay
 const start=()=>{if(node||!buffer)return;node=ctx.createBufferSource();node.buffer=buffer;node.loop=true;
  node.loopStart=SKIP/RATE;node.loopEnd=Math.min(buffer.duration,(SKIP+LOOP_FRAMES)/RATE);node.connect(gain);node.start(0,node.loopStart);};
 // ramps the gain to the target; at 0 the context is suspended (nothing decoded or mixed while muted / in game)
 const fade=(sec=FADE)=>{const to=target(),t=ctx.currentTime,g=gain.gain;clearTimeout(suspendTimer);
  g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(to,t+Math.max(.01,sec));
  if(to>0){start();if(ctx.state!=='running')ctx.resume().catch(()=>{});}
  else suspendTimer=setTimeout(()=>{if(!target()&&ctx.state==='running')ctx.suspend().catch(()=>{});},sec*1000+100);};
 // first start; if Chromium still wants a gesture, the first click or key anywhere resumes it
 const onGesture=()=>{if(target()&&ctx.state!=='running')ctx.resume().catch(()=>{});};
 window.addEventListener('pointerdown',onGesture,true);window.addEventListener('keydown',onGesture,true);
 btn.addEventListener('click',()=>{if(vol===0){vol=.4;muted=false;}else muted=!muted;save();paint();fade(muted?.25:.6);});
 slider.addEventListener('input',()=>{vol=Math.max(0,Math.min(1,Number(slider.value)/100));if(vol>0)muted=false;save();paint();fade(.12);});
 // the native game and the built-in engine report separately, so one ending never restarts music over the other
 let inGame=false;const game=()=>{const on=nativeOn||builtinOn;if(on===inGame)return;inGame=on;fade(on?.5:FADE);};
 desktop.onNative?.(s=>{const st=s?.state;if(GAME_ON.has(st))nativeOn=true;else if(GAME_OFF.has(st))nativeOn=false;game();});
 new MutationObserver(()=>{builtinOn=document.body.classList.contains('playing');game();}).observe(document.body,{attributes:true,attributeFilter:['class']});
 box.hidden=false;paint();
 fetch(src).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b))
  .then(b=>{buffer=b;fade();}).catch(e=>{console.warn('[music]',e.message);box.hidden=true;});
 // matchmaking's Match found window plays its own track; the menu music steps aside meanwhile
 return {duck(on){on=!!on;if(on===ducked)return;ducked=on;fade(on?.3:FADE);},state:()=>({ducked,vol,muted,inGame,context:ctx.state,gain:gain.gain.value,frames:buffer?.length||0,rate:buffer?.sampleRate||0,
  loop:node?[node.loopStart,node.loopEnd]:null,time:ctx.currentTime})};
}
