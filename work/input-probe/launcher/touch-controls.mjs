// Touch controls for phones and tablets (owner 4 Nov: play AA on a phone with the controls players know from mobile
// shooters). Our own scheme and our own icons; every button presses the game's default binding from User.ini /
// KeyBindings.ini of 2.8.5, so nothing in the engine changes:
//   W/A/S/D move, Alt = Sprint ("tap while moving forward"), Space jump, C crouch, X prone, Q/E lean, R reload, F use,
//   1 swap weapon, 8 pistol, 2 frag / 4 flashbang / 3 smoke, Backslash = AltFire (fire mode), F1 score (hold),
//   F3 team, F4 radar size, Escape menu, H Hooah, Z enemy spotted, U report in, M medic, left mouse fire,
//   right mouse zoom (sights). Radio phrases without a key go through the console ("p:CommoSendMessage n", the
//   commands behind the VRCommo* aliases); chat is "p:Say" / "p:TeamSay".
// Left half: floating stick (appears under the thumb; pushed past the top edge = sprint, let go there = sprint lock).
// Right half: drag to look (own speed while aiming; optional gyro). Fire and Aim also look while held.
// Layout (position, size, opacity, shown) is edited on the HUD itself; presets for 2, 3 and 4 fingers.
// Pointer events with capture, one listener set on the root; look moves are summed and sent once per frame.
// Phones and tablets get the mobile performance profile and the trimmed Settings (launcher.js MOBILE); ?mobile=1 forces it.
export function isMobileDevice(){const q=new URLSearchParams(location.search).get('mobile');if(q==='1')return true;if(q==='0')return false;
 const touch=matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0;return touch&&(Math.min(screen.width,screen.height)<=900||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));}
export function wantsTouchControls(){return new URLSearchParams(location.search).get('touch')==='1'||(matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0);}

const P=(d,extra='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`;
// Simple line icons drawn for AAO285 (gold on dark, see .touch-ui in app.css).
export const ICONS={
 fire:P('<circle cx="12" cy="12" r="7.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'),
 ads:P('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>'),
 crouch:P('<circle cx="13" cy="4.5" r="2"/><path d="M12.5 7.5 10 12l4 2.5-1 6M10 12l-3 1.5 1 4.5M12 9l3.5 2"/>'),
 prone:P('<circle cx="19" cy="12" r="2"/><path d="M16.5 13H9l-5 2.5M11 13l-2.5-3M3 18.5h18"/>'),
 jump:P('<path d="M6 12.5 12 6.5l6 6M6 18 12 12l6 6"/>'),
 reload:P('<path d="M19 8a7.5 7.5 0 1 0 1 6"/><path d="M19.5 3.5V8H15"/>'),
 use:P('<path d="M8 11.5V5.5a1.5 1.5 0 0 1 3 0v5M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10.5V5.5a1.5 1.5 0 0 1 3 0v7c0 4.5-2.5 8-6.5 8-2.5 0-4-1.3-5.5-3.5L3.5 13a1.5 1.5 0 0 1 2.4-1.8L8 13.5"/>'),
 rifle:P('<path d="M2.5 10.5h13l2-1.5h4v3h-3l-1 1.5h-3.5l-1 3.5h-2.5l.5-3.5H6l-1.5 2.5H2.5z"/>'),
 pistol:P('<path d="M4 7.5h15v3.5h-7.5l-1 2.5H9l-1.5 5H4l2-7.5H4z"/><path d="M10.5 11v2.5"/>'),
 grenade:P('<ellipse cx="11" cy="14.5" rx="5.5" ry="6"/><path d="M9 8.5V6.5h4v2M13 6.5l4.5-2.5M8 13h6M8 16h6"/>'),
 leanL:P('<path d="M14 21V11l-3-6"/><circle cx="10" cy="3.5" r="1.6"/><path d="M8 13H3m0 0 2.5-2.5M3 13l2.5 2.5"/>'),
 leanR:P('<path d="M10 21V11l3-6"/><circle cx="14" cy="3.5" r="1.6"/><path d="M16 13h5m0 0-2.5-2.5M21 13l-2.5 2.5"/>'),
 firemode:P('<path d="M6 19V9l1.5-3L9 9v10zM10.5 19V9L12 6l1.5 3v10zM15 19V9l1.5-3L18 9v10z"/>'),
 score:P('<path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 4v16"/>'),
 map:P('<circle cx="12" cy="12" r="8.5"/><path d="m12 5.5 2.5 6.5L12 18.5 9.5 12z"/><path d="M12 5.5 14.5 12h-5z" fill="currentColor"/>'),
 radio:P('<rect x="6" y="7.5" width="12" height="13" rx="2"/><path d="M9 7.5 15 3M9 11.5h6M9 14.5h6M9 17.5h3"/>'),
 team:P('<circle cx="8.5" cy="7.5" r="2.5"/><circle cx="16" cy="8.5" r="2"/><path d="M3.5 19c.5-4 2.5-6 5-6s4.5 2 5 6M13.5 14.5c.8-1 1.6-1.5 2.5-1.5 2 0 3.6 1.8 4 5"/>'),
 menu:P('<path d="M4 7h16M4 12h16M4 17h16"/>'),
 sprint:P('<path d="M6 13 12 7l6 6M6 19l6-6 6 6"/>'),
 lock:P('<rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>')};

// Every control: id, what it presses, base size (px at 390 px screen height), icon, label key.
// act: {key:<KeyboardEvent.code>} or {mouse:<0 left | 2 right>}; held as long as the finger is on it.
export const CONTROLS=[
 {id:'stick',kind:'stick',size:150,label:'tcStick'},
 {id:'fire',act:{mouse:0},look:true,size:92,icon:'fire',label:'touchFire',cls:'tc-fire'},
 {id:'fireL',act:{mouse:0},look:true,size:66,icon:'fire',label:'tcFireLeft',cls:'tc-fire'},
 {id:'ads',act:{mouse:2},look:true,ads:true,size:64,icon:'ads',label:'touchAim'},
 {id:'crouch',act:{key:'KeyC'},size:56,icon:'crouch',label:'touchCrouch'},
 {id:'prone',act:{key:'KeyX'},size:56,icon:'prone',label:'touchProne'},
 {id:'jump',act:{key:'Space'},size:56,icon:'jump',label:'touchJump'},
 {id:'reload',act:{key:'KeyR'},size:52,icon:'reload',label:'touchReload'},
 {id:'use',act:{key:'KeyF'},size:50,icon:'use',label:'touchUse'},
 {id:'grenade',kind:'grenade',size:54,icon:'grenade',label:'tcGrenade'},
 {id:'weapon',act:{key:'Digit1'},size:50,icon:'rifle',label:'tcWeapon'},
 {id:'pistol',act:{key:'Digit8'},size:44,icon:'pistol',label:'tcPistol'},
 {id:'leanL',act:{key:'KeyQ'},size:46,icon:'leanL',label:'tcLeanL'},
 {id:'leanR',act:{key:'KeyE'},size:46,icon:'leanR',label:'tcLeanR'},
 {id:'firemode',act:{key:'Backslash'},size:42,icon:'firemode',label:'tcFireMode'},
 {id:'score',act:{key:'F1'},size:38,icon:'score',label:'touchScore'},
 {id:'map',act:{key:'F4'},size:38,icon:'map',label:'tcMap'},
 {id:'radio',kind:'radio',size:40,icon:'radio',label:'tcRadio'},
 {id:'team',act:{key:'F3'},size:38,icon:'team',label:'tcTeam'},
 {id:'menu',act:{key:'Escape'},size:38,icon:'menu',label:'touchMenu'}];
const BY_ID=Object.fromEntries(CONTROLS.map(c=>[c.id,c]));
// Grenade picker: [id, key (User.ini 2 = GrenadeFrag, 4 = GrenadeFlash, 3 = GrenadeSmoke), label].
export const GRENADES=[['frag','Digit2','tcFrag'],['flash','Digit4','tcFlash'],['smoke','Digit3','tcSmoke']];
// Radio quick list: [label, {key} | {exec}]. Hooah/Z/U/M are bound keys; the rest are the VRCommo* messages.
export const RADIO=[['tcR_hooah',{key:'KeyH'}],['tcR_enemy',{key:'KeyZ'}],['tcR_report',{key:'KeyU'}],['tcR_medic',{key:'KeyM'}],
 ['tcR_roger',{exec:'p:CommoSendMessage 8'}],['tcR_negative',{exec:'p:CommoSendMessage 9'}],['tcR_moveout',{exec:'p:CommoSendMessage 1'}],
 ['tcR_cover',{exec:'p:CommoSendMessage 3'}],['tcR_takecover',{exec:'p:CommoSendMessage 5'}],['tcR_secure',{exec:'p:CommoSendMessage 7'}],
 ['tcR_fragout',{exec:'p:CommoSendMessage 28'}]];
export const TOUCH_TEXT_KEYS=[...new Set([...CONTROLS.map(c=>c.label),...GRENADES.map(g=>g[2]),...RADIO.map(r=>r[0]),'tcChat','tcTeamChat','tcSend',
 'tcEditHint','tcPreset2','tcPreset3','tcPreset4','tcReset','tcSave','tcCancel','tcSize','tcOpacity','tcShown','tcLookSens','tcAimSens','tcGyro',
 'tcGyroOff','tcGyroAim','tcGyroAlways','tcGyroSens','tcHaptics','tcFeel','tcSprintLock','tcGyroDenied','touchRotate','tcMenuMode'])];

// Presets: x/y = centre as a share of the HUD box, h = hidden. Thumbs only / left index fires / both index fingers.
const L=(x,y,h)=>h?{x,y,h:true}:{x,y};
const BASE={stick:L(.17,.68),fire:L(.865,.64),fireL:L(.09,.34,1),ads:L(.715,.8),crouch:L(.81,.9),prone:L(.935,.88),jump:L(.955,.4),
 reload:L(.74,.55),use:L(.63,.66),grenade:L(.84,.38),weapon:L(.47,.9),pistol:L(.55,.9),leanL:L(.08,.3),leanR:L(.17,.3),firemode:L(.72,.38),
 score:L(.11,.08),map:L(.955,.08),radio:L(.885,.08),team:L(.18,.08),menu:L(.04,.08)};
export const PRESETS={
 two:BASE,
 three:{...BASE,fireL:L(.085,.36),leanL:L(.23,.16),leanR:L(.31,.16)},
 claw:{...BASE,fireL:L(.08,.32),leanL:L(.2,.15),leanR:L(.28,.15),ads:L(.93,.27),jump:L(.81,.15),crouch:L(.74,.86),prone:L(.93,.9),grenade:L(.62,.42),firemode:L(.71,.3),reload:L(.73,.6)}};
export const DEFAULT_OPTS={look:1,aim:.65,gyro:'off',gyroSens:1,haptics:true};
const num=(v,lo,hi,d)=>typeof v==='number'&&isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
// Saved layout -> complete layout (unknown ids and bad values dropped; missing controls from the preset).
export function normalizeLayout(saved){const s=saved&&typeof saved==='object'?saved:{};const preset=PRESETS[s.preset]?s.preset:'three';const base=PRESETS[preset];const c={};
 for(const k of CONTROLS){const d=base[k.id],v=s.c&&typeof s.c[k.id]==='object'?s.c[k.id]:{};c[k.id]={x:num(v.x,0,1,d.x),y:num(v.y,0,1,d.y),s:num(v.s,.5,1.8,1),o:num(v.o,.15,1,.85),h:typeof v.h==='boolean'?v.h:!!d.h};}
 const o=s.opts&&typeof s.opts==='object'?s.opts:{};
 return {v:1,preset,c,opts:{look:num(o.look,.2,3,DEFAULT_OPTS.look),aim:num(o.aim,.1,3,DEFAULT_OPTS.aim),gyro:['off','aim','always'].includes(o.gyro)?o.gyro:'off',gyroSens:num(o.gyroSens,.2,3,1),haptics:typeof o.haptics==='boolean'?o.haptics:true}};}
export const presetLayout=(name,opts)=>normalizeLayout({preset:name,opts});

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};

export function attachTouchControls({host,send,exec=()=>{},t=k=>k,layout,onSave,menuTap,fullscreen=true}){
 let L=normalizeLayout(layout),draft=null,mode='play',adsOn=false,grenade='frag',sprintLock=false,selected=null;
 const root=el('div','touch-ui');root.dataset.mode='play';root.setAttribute('aria-hidden','true');
 const btn={};
 // Stick: idle base at its layout place; on touch it jumps under the thumb.
 const stick=el('div','tc-stick');stick.dataset.c='stick';const knob=el('div','tc-knob'),sprint=el('div','tc-sprint');sprint.innerHTML=ICONS.sprint;stick.append(knob,sprint);
 const lockBadge=el('div','tc-lock hidden');lockBadge.innerHTML=ICONS.lock;stick.append(lockBadge);root.append(stick);btn.stick=stick;
 for(const c of CONTROLS){if(c.kind==='stick')continue;const b=el('div','tc'+(c.cls?' '+c.cls:''));b.dataset.c=c.id;b.innerHTML=ICONS[c.icon];
  if(c.kind==='grenade'){const g=el('span','tc-badge');b.append(g);}
  const lab=el('span','tc-label',t(c.label));b.append(lab);root.append(b);btn[c.id]=b;}
 // Grenade picker (opens on hold or slide up from the grenade button).
 const gpick=el('div','tc-gpick hidden');for(const [id,,label] of GRENADES){const o=el('div','tc-gopt');o.dataset.g=id;o.innerHTML=ICONS.grenade;o.append(el('span','tc-label',t(label)));gpick.append(o);}root.append(gpick);
 // Radio quick list and chat.
 const radio=el('div','tc-pop tc-radio hidden');const list=el('div','tc-rlist');
 for(const [label,a] of RADIO){const b=el('button','tc-ritem',t(label));b.type='button';b.onclick=()=>{fireAct(a);closeRadio();};list.append(b);}
 const chat=el('form','tc-chat');const inp=el('input','input');inp.maxLength=120;inp.enterKeyHint='send';inp.autocomplete='off';inp.placeholder=t('tcChat');
 const team=el('label','tc-teamchat');const tc=el('input');tc.type='checkbox';team.append(tc,el('span','',t('tcTeamChat')));
 const sendB=el('button','btn btn-primary',t('tcSend'));sendB.type='submit';chat.append(inp,team,sendB);
 chat.onsubmit=e=>{e.preventDefault();const v=inp.value.replace(/[\r\n"]/g,' ').trim();if(v)exec((tc.checked?'p:TeamSay ':'p:Say ')+v);inp.value='';inp.blur();closeRadio();};
 radio.append(list,chat);root.append(radio);
 const menuHint=el('div','tc-menuhint',t('tcMenuMode'));root.append(menuHint);
 const rotate=el('div','touch-rotate',t('touchRotate'));root.append(rotate);
 host.appendChild(root);

 // Inputs to the game, counted (Fire and left Fire press the same button).
 const held=new Map();
 const input=(a,down)=>{const id=a.key?'k'+a.key:'m'+a.mouse;const n=held.get(id)||0;
  if(down){held.set(id,n+1);if(n===0)a.key?send({kind:'key',code:a.key,down:true,repeat:false}):send({kind:'button',button:a.mouse,down:true});}
  else if(n>0){held.set(id,n-1);if(n===1)a.key?send({kind:'key',code:a.key,down:false}):send({kind:'button',button:a.mouse,down:false});}};
 const tap=code=>{input({key:code},true);setTimeout(()=>input({key:code},false),60);};
 function fireAct(a){if(a.exec)exec(a.exec);else tap(a.key);vib(10);}
 const vib=ms=>{if(L.opts.haptics)try{navigator.vibrate?.(ms);}catch{}};

 // Geometry: recomputed on resize only (no layout per frame).
 let W=1,H=1,scale=1,rootX=0,rootY=0;
 const sizeOf=id=>Math.round(BY_ID[id].size*(cur().c[id].s)*scale);
 const cur=()=>draft||L;
 function place(id){const c=cur().c[id],e=btn[id],s=sizeOf(id);e.style.width=e.style.height=s+'px';
  e.style.left=Math.round(c.x*W-s/2)+'px';e.style.top=Math.round(c.y*H-s/2)+'px';e.style.opacity=String(c.o);
  e.classList.toggle('tc-hidden',!!c.h);if(id==='stick')resetStick();}
 function layoutAll(){const r=root.getBoundingClientRect();W=r.width||1;H=r.height||1;rootX=r.left;rootY=r.top;scale=Math.min(1.5,Math.max(.75,H/390));for(const id in btn)place(id);
  if(btn.grenade)btn.grenade.querySelector('.tc-badge').textContent=t(GRENADES.find(g=>g[0]===grenade)[2]).slice(0,1);}
 const ro=new ResizeObserver(layoutAll);ro.observe(root);

 // Stick
 let stickPtr=null,sx=0,sy=0;const stickKeys={KeyW:false,KeyS:false,KeyA:false,KeyD:false};let sprintArmed=false;
 const setKey=(code,on)=>{if(stickKeys[code]===on)return;stickKeys[code]=on;input({key:code},on);};
 function resetStick(){stick.style.transform='';knob.style.transform='';stick.classList.remove('active','armed');lockBadge.classList.toggle('hidden',!sprintLock);}
 function setMove(dx,dy){const R=sizeOf('stick')/2,r=Math.hypot(dx,dy),n=Math.min(1,r/R),dead=.2,ax=r?dx/r:0,ay=r?dy/r:0;
  setKey('KeyW',n>dead&&ay<-.38);setKey('KeyS',n>dead&&ay>.38);setKey('KeyA',n>dead&&ax<-.38);setKey('KeyD',n>dead&&ax>.38);
  const armed=dy<-R*1.2&&Math.abs(dx)<R*.9;if(armed&&!sprintArmed){tap('AltLeft');vib(15);}sprintArmed=armed;stick.classList.toggle('armed',armed);
  const k=Math.min(r,R);knob.style.transform=`translate(${r?ax*k:0}px,${r?ay*k:0}px)`;}
 function stickDown(ev){if(sprintLock){sprintLock=false;lockBadge.classList.add('hidden');}
  const R=sizeOf('stick')/2;sx=Math.min(W*.48-R,Math.max(R,ev.clientX-rootX));sy=Math.min(H-R,Math.max(R*1.2,ev.clientY-rootY));
  const c=cur().c.stick;stick.style.transform=`translate(${Math.round(sx-c.x*W)}px,${Math.round(sy-c.y*H)}px)`;stick.classList.add('active');
  stickPtr=ev.pointerId;setMove(ev.clientX-rootX-sx,ev.clientY-rootY-sy);}
 function stickUp(){stickPtr=null;if(sprintArmed){sprintLock=true;sprintArmed=false;setKey('KeyS',false);setKey('KeyA',false);setKey('KeyD',false);setKey('KeyW',true);vib(25);}
  else for(const k in stickKeys)setKey(k,false);resetStick();}

 // Look: deltas summed, sent once per animation frame.
 let accX=0,accY=0,raf=0;const looks=new Map();
 const lookGain=()=>2*(adsOn?L.opts.aim:L.opts.look);
 function addLook(dx,dy){accX+=dx;accY+=dy;if(!raf)raf=requestAnimationFrame(flush);}
 function flush(){raf=0;const dx=Math.trunc(accX),dy=Math.trunc(accY);accX-=dx;accY-=dy;if(dx||dy)send({kind:'move',dx,dy,x:512,y:384});}
 const lookMove=(p,ev)=>{const g=lookGain();addLook((ev.clientX-p.lx)*g,(ev.clientY-p.ly)*g);p.lx=ev.clientX;p.ly=ev.clientY;};

 // Gyro (optional): rotation rate around the screen's vertical / horizontal axis -> mouse counts.
 let gyroLast=0,gyroOn=false;
 function onMotion(e){const rr=e.rotationRate;const now=performance.now();const dt=Math.min(.1,(now-gyroLast)/1000);gyroLast=now;
  if(!rr||mode!=='play'||!(L.opts.gyro==='always'||(L.opts.gyro==='aim'&&adsOn))||!(dt>0))return;
  const ang=(screen.orientation?.angle??window.orientation??90)%360,sgn=ang===270||ang===-90?-1:1,k=10*L.opts.gyroSens*dt;
  addLook(-sgn*(rr.beta||0)*k,sgn*(rr.gamma||0)*k);}
 async function enableGyro(){if(gyroOn||L.opts.gyro==='off')return true;
  try{if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission){if(await DeviceMotionEvent.requestPermission()!=='granted')return false;}}catch{return false;}
  if(typeof DeviceMotionEvent==='undefined')return false;window.addEventListener('devicemotion',onMotion);gyroOn=true;return true;}

 // Grenade
 let gren=null;
 function grenOpen(){gren.open=true;const b=btn.grenade.getBoundingClientRect();gpick.classList.remove('hidden');
  gpick.style.left=Math.round(Math.min(W-170,Math.max(0,b.left-rootX+b.width/2-85)))+'px';gpick.style.top=Math.round(Math.max(0,b.top-rootY-70))+'px';
  gren.rects=[...gpick.children].map(o=>[o.dataset.g,o.getBoundingClientRect()]);vib(12);}
 function grenPick(x,y){const hit=gren.rects?.find(([,r])=>x>=r.left-6&&x<=r.right+6&&y>=r.top-10&&y<=r.bottom+10);for(const o of gpick.children)o.classList.toggle('on',!!hit&&o.dataset.g===hit[0]);return hit?.[0];}
 const equipGrenade=()=>{tap(GRENADES.find(g=>g[0]===grenade)[1]);vib(10);};
 function closeRadio(){radio.classList.add('hidden');btn.radio.classList.remove('on');}

 // Pointers
 const ptrs=new Map();
 let fsTry=0;
 function wantFullscreen(){if(!fullscreen||document.fullscreenElement||!document.documentElement.requestFullscreen||Date.now()-fsTry<4000)return;fsTry=Date.now();
  document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{});}
 function down(ev){if(ev.target.closest('.tc-pop,.tc-editor'))return;ev.preventDefault();
  if(!radio.classList.contains('hidden')&&!ev.target.closest('[data-c="radio"]'))closeRadio();
  wantFullscreen();if(L.opts.gyro!=='off'&&!gyroOn)enableGyro();
  try{root.setPointerCapture(ev.pointerId);}catch{}
  const b=ev.target.closest('[data-c]'),x=ev.clientX-rootX;
  if(mode==='edit')return editDown(ev,b);
  if(mode==='menu'){ptrs.set(ev.pointerId,{kind:'menu',x0:ev.clientX,y0:ev.clientY,t0:performance.now(),b:b?.dataset.c==='menu'?b:null});if(b?.dataset.c==='menu')b.classList.add('on');return;}
  const id=b&&b.dataset.c!=='stick'?b.dataset.c:null;
  if(id){const c=BY_ID[id],p={kind:'btn',id,lx:ev.clientX,ly:ev.clientY};ptrs.set(ev.pointerId,p);b.classList.add('on');
   if(c.kind==='grenade'){gren={x0:ev.clientX,y0:ev.clientY,open:false,timer:setTimeout(grenOpen,350)};return;}
   if(c.kind==='radio'){const open=radio.classList.contains('hidden');radio.classList.toggle('hidden',!open);vib(8);return;}
   if(c.ads){adsOn=!adsOn;btn.ads.classList.toggle('ads',adsOn);}
   input(c.act,true);vib(c.act.mouse===0?6:10);return;}
  if(stickPtr===null&&x<W*.48){ptrs.set(ev.pointerId,{kind:'stick'});return stickDown(ev);}
  ptrs.set(ev.pointerId,{kind:'look',lx:ev.clientX,ly:ev.clientY});}
 function move(ev){const p=ptrs.get(ev.pointerId);if(!p)return;ev.preventDefault();
  if(p.kind==='edit')return editMove(p,ev);
  if(p.kind==='stick')return setMove(ev.clientX-rootX-sx,ev.clientY-rootY-sy);
  if(p.kind==='look')return lookMove(p,ev);
  if(p.kind==='btn'){const c=BY_ID[p.id];if(c.look)return lookMove(p,ev);
   if(c.kind==='grenade'&&gren){if(!gren.open&&gren.y0-ev.clientY>28){clearTimeout(gren.timer);grenOpen();}if(gren.open)grenPick(ev.clientX,ev.clientY);}}}
 function up(ev){const p=ptrs.get(ev.pointerId);if(!p)return;ptrs.delete(ev.pointerId);
  if(p.kind==='edit')return editUp(p);
  if(p.kind==='stick')return stickUp();
  if(p.kind==='menu'){p.b?.classList.remove('on');if(p.b){tap('Escape');return;}
   if(ev.type==='pointerup'&&Math.hypot(ev.clientX-p.x0,ev.clientY-p.y0)<14&&performance.now()-p.t0<700)menuTap?.(ev.clientX,ev.clientY);return;}
  if(p.kind==='btn'){const c=BY_ID[p.id];btn[p.id].classList.remove('on');
   if(c.kind==='grenade'&&gren){clearTimeout(gren.timer);if(gren.open){const g=grenPick(ev.clientX,ev.clientY);gpick.classList.add('hidden');if(g){grenade=g;layoutAll();equipGrenade();}}else equipGrenade();gren=null;return;}
   if(c.kind==='radio'){btn.radio.classList.toggle('on',!radio.classList.contains('hidden'));return;}
   input(c.act,false);}}
 root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',up);root.addEventListener('pointercancel',up);
 root.addEventListener('lostpointercapture',ev=>{if(ptrs.has(ev.pointerId))up(ev);});
 // No browser gestures: pinch / double-tap zoom, pull-to-refresh, long-press menus, text selection.
 const stop=e=>{if(!e.target.closest?.('.tc-pop,.tc-editor'))e.preventDefault();};
 const touchStop=e=>{if(!e.target.closest?.('.tc-pop,.tc-editor'))e.preventDefault();};
 root.addEventListener('touchstart',touchStop,{passive:false});root.addEventListener('touchmove',touchStop,{passive:false});
 root.addEventListener('contextmenu',stop);root.addEventListener('selectstart',stop);root.addEventListener('dblclick',stop);
 for(const g of ['gesturestart','gesturechange'])document.addEventListener(g,stop,{passive:false});
 document.documentElement.classList.add('touch-lock');
 const vp=document.querySelector('meta[name=viewport]'),vpWas=vp?.content;if(vp)vp.content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';

 function releaseAll(){for(const [id,p] of ptrs){if(p.kind==='btn'){btn[p.id].classList.remove('on');const c=BY_ID[p.id];if(c.act)input(c.act,false);}}ptrs.clear();
  if(gren){clearTimeout(gren.timer);gren=null;gpick.classList.add('hidden');}stickPtr=null;sprintArmed=false;sprintLock=false;for(const k in stickKeys)setKey(k,false);resetStick();closeRadio();}

 // HUD editor: drag to move, tap to select (size, opacity, shown), presets, sensitivity; Save keeps it.
 let ed=null;
 function editDown(ev,b){if(!b)return selectCtl(null);const id=b.dataset.c;selectCtl(id);const c=draft.c[id];
  ptrs.set(ev.pointerId,{kind:'edit',id,dx:c.x*W-(ev.clientX-rootX),dy:c.y*H-(ev.clientY-rootY)});}
 function editMove(p,ev){const s=sizeOf(p.id)/2,c=draft.c[p.id];
  c.x=Math.min(1-s/W,Math.max(s/W,(ev.clientX-rootX+p.dx)/W));c.y=Math.min(1-s/H,Math.max(s/H,(ev.clientY-rootY+p.dy)/H));
  c.x=Math.round(c.x*1000)/1000;c.y=Math.round(c.y*1000)/1000;place(p.id);}
 function editUp(){}
 function selectCtl(id){selected=id;for(const k in btn)btn[k].classList.toggle('sel',k===id);if(ed)ed.paint();}
 function buildEditor(){const box=el('div','tc-editor');const top=el('div','tc-erow');
  const mk=(label,fn,cls='btn btn-ghost')=>{const b=el('button',cls,t(label));b.type='button';b.onclick=fn;return b;};
  const presets=[['two','tcPreset2'],['three','tcPreset3'],['claw','tcPreset4']].map(([p,l])=>{const b=mk(l,()=>{draft={...presetLayout(p,draft.opts)};layoutAll();ed.paint();});b.dataset.p=p;return b;});
  top.append(...presets,mk('tcReset',()=>{draft=presetLayout(draft.preset,DEFAULT_OPTS);layoutAll();ed.paint();}),mk('tcFeel',()=>{feel.classList.toggle('hidden');}),
   mk('tcCancel',()=>closeEditor(false)),mk('tcSave',()=>closeEditor(true),'btn btn-primary'));
  const hint=el('p','tc-ehint',t('tcEditHint'));
  const range=(label,min,max,step,get,set)=>{const w=el('label','tc-erange');const i=el('input');i.type='range';i.min=min;i.max=max;i.step=step;const v=el('span','mono');
   i.oninput=()=>{set(Number(i.value));v.textContent=Number(i.value).toFixed(2);};w.append(el('span','',t(label)),i,v);w.sync=()=>{i.value=get();v.textContent=Number(get()).toFixed(2);};return w;};
  const sel=el('div','tc-erow tc-esel');const name=el('span','tc-ename');
  const size=range('tcSize',.5,1.8,.05,()=>draft.c[selected]?.s??1,v=>{if(selected){draft.c[selected].s=v;place(selected);}});
  const op=range('tcOpacity',.15,1,.05,()=>draft.c[selected]?.o??.85,v=>{if(selected){draft.c[selected].o=v;place(selected);}});
  const shown=el('label','check');const sc=el('input');sc.type='checkbox';sc.onchange=()=>{if(selected){draft.c[selected].h=!sc.checked;place(selected);}};shown.append(sc,el('span','',t('tcShown')));
  sel.append(name,size,op,shown);
  const feel=el('div','tc-erow tc-efeel hidden');
  const look=range('tcLookSens',.2,3,.05,()=>draft.opts.look,v=>{draft.opts.look=v;}),aim=range('tcAimSens',.1,3,.05,()=>draft.opts.aim,v=>{draft.opts.aim=v;});
  const gyro=el('label','tc-erange');const gs=el('select','input');for(const [v,l] of [['off','tcGyroOff'],['aim','tcGyroAim'],['always','tcGyroAlways']]){const o=el('option','',t(l));o.value=v;gs.append(o);}
  const gnote=el('span','tc-enote');gs.onchange=async()=>{draft.opts.gyro=gs.value;gnote.textContent='';if(gs.value!=='off'){const was=L.opts.gyro;L.opts.gyro=gs.value;const ok=await enableGyro();L.opts.gyro=was;if(!ok)gnote.textContent=t('tcGyroDenied');}};
  gyro.append(el('span','',t('tcGyro')),gs,gnote);
  const gsens=range('tcGyroSens',.2,3,.05,()=>draft.opts.gyroSens,v=>{draft.opts.gyroSens=v;});
  const hap=el('label','check');const hc=el('input');hc.type='checkbox';hc.onchange=()=>{draft.opts.haptics=hc.checked;};hap.append(hc,el('span','',t('tcHaptics')));
  feel.append(look,aim,gyro,gsens,hap);
  box.append(top,hint,sel,feel);root.append(box);
  return {box,paint(){for(const b of presets)b.classList.toggle('btn-outline',b.dataset.p===draft.preset);
   sel.classList.toggle('hidden',!selected);if(selected){name.textContent=t(BY_ID[selected].label);size.sync();op.sync();sc.checked=!draft.c[selected].h;}
   look.sync();aim.sync();gsens.sync();gs.value=draft.opts.gyro;hc.checked=draft.opts.haptics;}};}
 let editDone=null;
 function edit({onClose}={}){if(mode==='edit')return;releaseAll();editDone=onClose||null;draft=JSON.parse(JSON.stringify(L));mode='edit';root.dataset.mode='edit';
  if(!ed)ed=buildEditor();ed.box.classList.remove('hidden');selected=null;layoutAll();selectCtl(null);}
 function closeEditor(save){if(mode!=='edit')return;if(save){L=normalizeLayout(draft);onSave?.(JSON.parse(JSON.stringify(L)));}draft=null;mode=menuOn?'menu':'play';root.dataset.mode=mode;
  ed.box.classList.add('hidden');selectCtl(null);layoutAll();if(L.opts.gyro!=='off')enableGyro();const cb=editDone;editDone=null;cb?.(save);}
 let menuOn=false;
 function setMenu(on){menuOn=!!on;if(mode==='edit')return;const m=menuOn?'menu':'play';if(m===mode)return;releaseAll();if(menuOn&&adsOn){adsOn=false;btn.ads.classList.remove('ads');}mode=m;root.dataset.mode=m;}
 layoutAll();
 return {root,edit,setMenu,
  setLayout(l){L=normalizeLayout(l);if(mode!=='edit')layoutAll();},layout:()=>JSON.parse(JSON.stringify(L)),
  state:()=>({mode,adsOn,grenade,sprintLock,held:Object.fromEntries([...held].filter(([,n])=>n>0)),W,H}),
  remove(){releaseAll();ro.disconnect();cancelAnimationFrame(raf);window.removeEventListener('devicemotion',onMotion);
   for(const g of ['gesturestart','gesturechange'])document.removeEventListener(g,stop);document.documentElement.classList.remove('touch-lock');if(vp&&vpWas)vp.content=vpWas;root.remove();}};
}
