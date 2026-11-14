// Key bindings of the original game in the launcher (owner, 15 Nov 2026: "w controls ustawiac klawisze ... ustawienia z
// gry maja byc synchroniczne z launcherem i na odwrot"). What the game uses = User.ini [Engine.Input] of the account
// (else the 2.8.5 DefUser.ini defaults below) with the player's launcher changes on top (settings.keyBinds: only the
// keys changed here, {UserIniKey: command or ''}). At the start the app writes those rows into the game's own User.ini
// (the rest of the file stays the player's); a binding changed later in the game's menu or a pasted User.ini wins
// (launcher.js prunes / clears keyBinds), so the two never fight.
import {fromKeyEvent,keyLabel,engineName} from './pttkey.mjs';

// The actions offered (command as written in [Engine.Input]); English / Polish names, other languages use English
export const KB_ACTIONS=[
 ['MoveForward','Move forward','Do przodu'],['MoveBackward','Move back','Do tyłu'],['StrafeLeft','Strafe left','W lewo'],['StrafeRight','Strafe right','W prawo'],
 ['Jump','Jump','Skok'],['Crouching','Crouch','Kucnij'],['Crawling','Prone','Połóż się'],['Sprint','Sprint','Sprint'],['FastMove','Walk / run','Chód / bieg'],
 ['LeanLeft','Lean left','Wychyl w lewo'],['LeanRight','Lean right','Wychyl w prawo'],
 ['Fire','Fire','Strzał'],['Zoom','Aim / sights','Celowanie'],['SupportedFire','Supported fire','Strzał z podparcia'],['Reload','Reload','Przeładuj'],
 ['Fixjam','Fix jam','Usuń zacięcie'],['SwapHands','Primary weapon','Broń główna'],['Pistol','Pistol','Pistolet'],
 ['GrenadeFrag','Frag grenade','Granat odłamkowy'],['GrenadeSmoke','Smoke grenade','Granat dymny'],['GrenadeFlash','Flashbang','Granat hukowy'],
 ['ThrowWeapon','Drop weapon','Wyrzuć broń'],['Action','Use / action','Użyj'],['HealSelf','Heal self','Opatrz się'],['CallMedic','Call medic','Wezwij medyka'],
 ['ESSObjectiveReport','Report object (ES2)','Zgłoś obiekt (ES2)'],['ReportIn','Report in','Melduj'],['EnemySpotted','Enemy spotted','Wróg w zasięgu'],
 ['Binoculars','Binoculars','Lornetka'],['NV','Night vision','Noktowizja'],['ZeroRange','Zero range','Zerowanie'],
 ['Talk','Chat (all)','Czat (wszyscy)'],['TeamTalk','Chat (team)','Czat (drużyna)'],['ScoreToggle','Score table','Tabela wyników'],['CommoCycle','Radio channel','Kanał radia']];

// 2.8.5 DefUser.ini [Engine.Input] rows for the keys a player rebinds (key -> command)
export const KB_DEFAULTS={W:'MoveForward',S:'MoveBackward',A:'StrafeLeft',D:'StrafeRight',Space:'Jump',C:'Crouching',X:'Crawling',Alt:'Sprint',
 Shift:'FastMove',Q:'LeanLeft',E:'LeanRight',LeftMouse:'Fire',RightMouse:'Zoom',G:'SupportedFire',Mouse4:'SupportedFire',R:'Reload',J:'Fixjam',
 '1':'SwapHands','8':'Pistol','2':'GrenadeFrag','3':'GrenadeSmoke','4':'GrenadeFlash',Backspace:'ThrowWeapon',F:'Action',I:'HealSelf',M:'CallMedic',
 P:'ESSObjectiveReport',U:'ReportIn',Z:'EnemySpotted',B:'Binoculars',V:'NV',N:'ZeroRange',T:'Talk',Y:'TeamTalk',F1:'ScoreToggle',Tab:'CommoCycle',
 MiddleMouse:'AltFire',MouseWheelUp:'Zoomin',MouseWheelDown:'Zoomout',Ctrl:'VoiceTalk',H:'Hooah',K:'SetSeatbelt',L:'Suppressor',O:'SetSquadTarget'};

// side buttons reach 2.8.5's input as UnknownC1 / UnknownC2 (pttkey.mjs): shown as Mouse 4 / 5
const FROM_ENGINE={UnknownC1:'Mouse4',UnknownC2:'Mouse5'};
const SHOW_EXTRA={LeftMouse:'Mouse 1',MouseWheelUp:'Wheel up',MouseWheelDown:'Wheel down'};
export const kbLabel=k=>{k=FROM_ENGINE[k]||k;return SHOW_EXTRA[k]||keyLabel(k)||k;};

// [Engine.Input] of a User.ini -> {key: command}; null when the file has no such section (then the defaults count)
export function parseInput(userIni){const m=/^\[Engine\.Input\][ \t]*\r?$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(String(userIni||''));if(!m)return null;
 const out={};for(const line of m[1].split(/\r?\n/)){const x=/^([A-Za-z0-9]+)=(.*)$/.exec(line.trim());if(x&&!/^Aliases$/i.test(x[1]))out[x[1]]=x[2].trim();}return out;}
// What the game will use: the file (or the defaults) with the launcher's changes on top
export function effective(userIni,overrides){return {...(parseInput(userIni)||KB_DEFAULTS),...(overrides||{})};}
export function keysFor(map,cmd){const c=cmd.toLowerCase();return Object.keys(map).filter(k=>String(map[k]).trim().toLowerCase()===c);}
// key -> command; the command's other keys are cleared (one key per action), the key's old command loses it
export function rebind(userIni,overrides,cmd,key){const o={...(overrides||{})},map=effective(userIni,o);
 for(const k of keysFor(map,cmd))if(k!==key)o[k]='';o[key]=cmd;return o;}
// the launcher's changes that the game's file no longer holds (changed in the game's menu since) are dropped
export function pruneToIni(userIni,overrides){const f=parseInput(userIni);if(!f)return overrides||{};const o={};
 for(const [k,v] of Object.entries(overrides||{}))if((f[k]??'')===v)o[k]=v;return o;}

// the Settings row: one line per action, its key(s), click = press a key / mouse button (Esc cancels, Delete clears)
export function renderKeybinds(box,{t,lang,getUserIni,get,set}){
 const name=a=>(lang()==='pl'?a[2]:a[1]);let waiting=null;
 const paint=()=>{const map=effective(getUserIni(),get());box.replaceChildren();
  const tb=document.createElement('div');tb.className='kb-grid';
  for(const a of KB_ACTIONS){const row=document.createElement('div');row.className='kb-row';const l=document.createElement('span');l.className='kb-name';l.textContent=name(a);
   const b=document.createElement('button');b.type='button';b.className='btn btn-outline keycap kb-key';const ks=keysFor(map,a[0]);
   b.textContent=ks.length?ks.map(kbLabel).join(' / '):'—';b.title=t('kbClick');b.onclick=()=>capture(a,b);row.append(l,b);tb.appendChild(row);}
  const foot=document.createElement('div');foot.className='kb-foot';const r=document.createElement('button');r.type='button';r.className='btn btn-outline';r.textContent=t('kbReset');
  r.onclick=()=>{const cur=effective(getUserIni(),get()),o={};for(const [k,v] of Object.entries(KB_DEFAULTS))if(cur[k]!==v)o[k]=v;for(const a of KB_ACTIONS)for(const k of keysFor(cur,a[0]))if(KB_DEFAULTS[k]!==a[0]&&!(k in o))o[k]='';set({...get(),...o});paint();};
  const note=document.createElement('p');note.className='set-note';note.textContent=t('kbNote');foot.append(r,note);box.append(tb,foot);};
 function capture(a,b){waiting?.();b.classList.add('wait');b.textContent=t('voiceKeyPress');
  const done=key=>{document.removeEventListener('keydown',kd,true);document.removeEventListener('mousedown',md,true);document.removeEventListener('wheel',wh,true);document.removeEventListener('contextmenu',cm,true);waiting=null;
   if(key===null){const o={...get()};for(const k of keysFor(effective(getUserIni(),o),a[0]))o[k]='';set(o);}else if(key)set(rebind(getUserIni(),get(),a[0],key));paint();};
  const kd=ev=>{ev.preventDefault();ev.stopPropagation();if(ev.code==='Escape')return done('');if(ev.code==='Delete')return done(null);const k=fromKeyEvent(ev);if(k)done(engineName(k));};
  const md=ev=>{ev.preventDefault();ev.stopPropagation();const k=['LeftMouse','MiddleMouse','RightMouse','UnknownC1','UnknownC2'][ev.button];if(k)done(k);};
  const wh=ev=>{ev.preventDefault();ev.stopPropagation();done(ev.deltaY<0?'MouseWheelUp':'MouseWheelDown');};
  const cm=ev=>ev.preventDefault();
  setTimeout(()=>{document.addEventListener('keydown',kd,true);document.addEventListener('mousedown',md,true);document.addEventListener('wheel',wh,{capture:true,passive:false});document.addEventListener('contextmenu',cm,true);waiting=()=>done('');},0);}
 paint();return {paint};}
