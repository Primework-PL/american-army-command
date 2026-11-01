// America's Army Command launcher: account service, server list, settings with per-player ini files, and the game view.
// Look and copy follow design/ (source of truth: design/README.md); UI text comes from strings.json (EN default, PL second).
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const STRINGS=await (await fetch(new URL('strings.json',import.meta.url))).json();
// Texts the launcher needs that are not on the design screens (messages and states).
const EXTRA={
 ranking:{en:'Ranking',pl:'Ranking'},honor:{en:'Honor',pl:'Honor'},
 honorN:{en:'Honor {n}',pl:'Honor {n}'},memberSince:{en:'Member since {d}',pl:'Gracz od {d}'},
 helpBody:{en:'<p>Click <b>Play online</b>, sign in or create an account, pick a server and join.</p><p>In game: Enter skips the intro, a second Enter skips the soldiers screen. Click the game to capture the mouse, Esc releases it.</p>',
  pl:'<p>Kliknij <b>Graj online</b>, zaloguj się albo załóż konto, wybierz serwer i dołącz.</p><p>W grze: Enter pomija intro, drugi Enter pomija ekran z żołnierzami. Kliknij w grę, aby przechwycić mysz, Esc ją zwalnia.</p>'},
 supportBody:{en:'Project support is not set up yet. The link will appear here.',pl:'Wsparcie projektu nie jest jeszcze uruchomione. Link pojawi się tutaj.'},
 discordBody:{en:'The community Discord server is not connected yet. The link will appear here.',pl:'Serwer Discord społeczności nie jest jeszcze podłączony. Link pojawi się tutaj.'},
 registerFailed:{en:'Registration failed',pl:'Nie udało się założyć konta'},
 create_account_and_play:{en:'Create account and play',pl:'Załóż konto i graj'},
 create_a_player_account:{en:'Create a player account',pl:'Załóż konto gracza'},
 noServer:{en:'No servers right now.',pl:'Brak serwerów.'},noFriends:{en:'No friends yet.',pl:'Nie masz jeszcze znajomych.'},
 online:{en:'Online',pl:'Online'},offline:{en:'Offline',pl:'Offline'},remove:{en:'Remove',pl:'Usuń'},
 loadingFiles:{en:'Downloading game files',pl:'Pobieranie plików gry'},startingEngine:{en:'Starting the game engine',pl:'Uruchamianie silnika gry'},
 ready:{en:'Game running',pl:'Gra działa'},stopped:{en:'Game stopped',pl:'Gra zatrzymana'},files:{en:'files',pl:'plików'},downloaded:{en:'downloaded',pl:'pobrano'},
 noIsolation:{en:'The server does not send COOP/COEP headers. Run serve-isolated.py.',pl:'Serwer nie wysyła nagłówków COOP/COEP. Uruchom serve-isolated.py.'},
 enterHint:{en:'Enter skips the intro',pl:'Enter pomija intro'},enterHint2:{en:'Enter goes to the menu',pl:'Enter przechodzi do menu'}};
let lang=localStorage.getItem('aaLang')||'en',me=null,servers=[],selectedServer=null;
const t=(k,vars)=>{const e=STRINGS[k]||EXTRA[k];let v=e?(e[lang]??e.en):k;if(vars)for(const [a,b] of Object.entries(vars))v=v.replace('{'+a+'}',b);return v;};
function applyLanguage(){document.documentElement.lang=lang;$$('#language [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
 $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));$$('[data-i18n-html]').forEach(el=>el.innerHTML=t(el.dataset.i18nHtml));setAuthMode(authMode);renderMe();renderServers();}

async function api(path,body){const r=await fetch('/api/'+path,body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({error:'HTTP '+r.status}));if(!r.ok)throw Object.assign(new Error(data.error||'HTTP '+r.status),{status:r.status});return data;}
// Avatar: the uploaded picture, otherwise the first letter on olive (design).
function paintAvatar(el,user){el.textContent='';if(user?.avatar){const i=document.createElement('img');i.alt='';i.src=user.avatar;el.appendChild(i);}else el.textContent=(user?.username||'?').slice(0,1).toUpperCase();}
// Polish needs the genitive month ("od listopada 2026"): format with a day, then drop it.
const monthYear=ts=>lang==='pl'?new Date(ts*1000).toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'}).replace(/^\d+\s+/,''):new Date(ts*1000).toLocaleDateString('en-US',{month:'long',year:'numeric'});

async function refreshMe(){try{me=await api('me');}catch{me=null;}
 if(me?.settings?.language&&me.settings.language!==lang){lang=me.settings.language;localStorage.setItem('aaLang',lang);applyLanguage();}else renderMe();}
function renderMe(){$('#guest').classList.toggle('hidden',!!me);$('#account').classList.toggle('hidden',!me);if(!me)return $('#userMenu').classList.add('hidden');
 for(const el of [$('#userAvatar'),$('#menuAvatar')])paintAvatar(el,me);
 $('#userName').textContent=me.username;$('#menuName').textContent=me.username;$('#userHonor').textContent=t('honorN',{n:me.stats?.honor??0});
 $('#menuSince').textContent=t('memberSince',{d:monthYear(me.created)});}
async function refreshServers(){try{const d=await api('servers');servers=d.servers;$('#onlineCount').textContent=d.online;}catch{servers=[];}
 if(!selectedServer&&servers[0])selectedServer=servers[0].id;renderServers();}
function renderServers(){const home=servers[0];if(home){$('#homeServerMap').textContent=home.map;$('#homeServerName').textContent=home.name;$('#homeServerPlayers').textContent=home.players+' / '+home.maxPlayers;}
 const box=$('#serverList');if(!box)return;box.innerHTML='';if(!servers.length){box.textContent=t('noServer');return;}
 for(const s of servers){const b=document.createElement('button');b.type='button';b.className='server-card'+(s.id===selectedServer?' selected':'');
  b.innerHTML='<span class="row"><span class="label"></span><span class="tag tag-official"></span></span><span class="map"></span><span class="meta"></span>';
  b.querySelector('.label').textContent=s.name;b.querySelector('.tag').textContent=t('official');b.querySelector('.map').textContent=s.map;b.querySelector('.meta').textContent=s.players+' / '+s.maxPlayers+' '+t('players');
  b.onclick=()=>{selectedServer=s.id;renderServers();};box.appendChild(b);}}

// Modals: each window sits in an overlay with id <window>Overlay; the photo is dimmed while one is open.
const overlays=()=>$$('.overlay');
function open(id){overlays().forEach(m=>m.classList.add('hidden'));$('#userMenu').classList.add('hidden');const m=$('#'+id+'Overlay');if(!m)return;
 if(id==='settings')loadSettingsForm();if(id==='profile')renderProfile();if(id==='friends')renderFriends();if(id==='auth')resetAuthError();
 m.classList.remove('hidden');document.body.classList.add('dimmed');(m.querySelector('input:not([type=checkbox]):not([type=file]),select,textarea')||m.querySelector('button'))?.focus();}
function closeAll(){overlays().forEach(m=>m.classList.add('hidden'));document.body.classList.remove('dimmed');}
document.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){e.preventDefault();if(['profile','friends','settings'].includes(o.dataset.open)&&!me){afterAuth=o.dataset.open;return open('auth');}open(o.dataset.open);return;}
 if(e.target.closest('[data-close]'))closeAll();if(e.target.classList.contains('overlay')&&!gameRunning)closeAll();
 if(!e.target.closest('#userMenu')&&!e.target.closest('#userButton'))$('#userMenu').classList.add('hidden');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!gameRunning){closeAll();$('#userMenu').classList.add('hidden');}});
$('#userButton').onclick=()=>{const m=$('#userMenu');m.classList.toggle('hidden');$('#userButton').setAttribute('aria-expanded',String(!m.classList.contains('hidden')));};
$$('#language [data-lang]').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;localStorage.setItem('aaLang',lang);applyLanguage();if(me)api('settings',{language:lang}).catch(()=>{});});
$('#homeServer').onclick=()=>$('#playOnline').click();

// Auth (design 02 register, 03 sign-in error)
let authMode='login',afterAuth=null;
function setAuthMode(mode){authMode=mode;$$('#auth [role=tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===mode)));
 $$('#auth .reg-only').forEach(el=>el.classList.toggle('hidden',mode!=='register'));$$('#auth .login-only').forEach(el=>el.classList.toggle('hidden',mode==='register'));
 $('#authTitle').textContent=t(mode==='login'?'sign_in_to_play':'create_a_player_account');$('#authSubmit').textContent=t(mode==='login'?'sign_in_and_play':'create_account_and_play');
 $('#authPass').autocomplete=mode==='login'?'current-password':'new-password';$('#authPass').placeholder=mode==='register'?t('at_least_8_characters'):'';
 $('#authName').placeholder=mode==='register'?t('e_g_sierra_7'):'';}
function resetAuthError(){$('#authAlert').classList.add('hidden');$('#authForm').classList.remove('error');}
$$('#auth [role=tab]').forEach(b=>b.onclick=()=>{setAuthMode(b.dataset.tab);resetAuthError();});
$('#authForm').onsubmit=async e=>{e.preventDefault();const f=e.target;resetAuthError();
 try{await api(authMode,{username:f.username.value.trim(),password:f.password.value,email:f.email.value.trim()});f.password.value='';await refreshMe();const next=afterAuth;afterAuth=null;open(next||'play');refreshServers();}
 catch(err){$('#authAlert .t').textContent=t(authMode==='login'?'sign_in_failed':'registerFailed');
  $('#authError').textContent=err.status===401?t('wrong_player_name_or_password_check_your_details'):err.message;$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');}};
async function doLogout(){await api('logout',{}).catch(()=>{});me=null;await refreshMe();closeAll();}
$('#logout').onclick=doLogout;$('#playLogout').onclick=doLogout;

// Avatar
$('#avatarPick').onclick=()=>{$('#userMenu').classList.add('hidden');$('#avatarFile').click();};
$('#avatarFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 const img=await createImageBitmap(file);const c=document.createElement('canvas');c.width=c.height=256;const s=Math.min(img.width,img.height);c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,256,256);
 try{await api('avatar',{avatar:c.toDataURL('image/jpeg',.85)});await refreshMe();}catch(err){console.warn(err);}};

// Profile and friends
function renderProfile(){if(!me)return;paintAvatar($('#profileAvatar'),me);$('#profileName').textContent=me.username;
 $('#profileSince').textContent=t('memberSince',{d:monthYear(me.created)});
 $('#statRounds').textContent=me.stats.rounds;$('#statHonor').textContent=me.stats.honor;$('#statKills').textContent=me.stats.kills;$('#statLast').textContent=me.stats.lastPlayed?new Date(me.stats.lastPlayed*1000).toLocaleDateString(lang):'–';}
async function renderFriends(){const list=$('#friendList');list.innerHTML='';if(!me)return;if(!me.friends.length){const li=document.createElement('li');li.textContent=t('noFriends');list.appendChild(li);return;}
 for(const name of me.friends){const li=document.createElement('li');const label=document.createElement('span');label.textContent=name;li.appendChild(label);
  api('profile/'+encodeURIComponent(name)).then(p=>{label.textContent=name+' · '+t(p.online?'online':'offline');}).catch(()=>{});
  const rm=document.createElement('button');rm.textContent=t('remove');rm.onclick=async()=>{await api('friends/remove',{username:name});await refreshMe();renderFriends();};li.appendChild(rm);list.appendChild(li);}}
$('#friendForm').onsubmit=async e=>{e.preventDefault();$('#friendError').textContent='';try{await api('friends/add',{username:e.target.username.value.trim()});e.target.reset();await refreshMe();renderFriends();}catch(err){$('#friendError').textContent=err.message;}};

// Settings
const DEFAULTS={resolution:'1024x768',displayMode:'window',fpsLimit:'auto',textureQuality:'high'};
let iniDraft={},iniTab='ArmyOps.ini';
function localSettings(){return me?.settings||{...DEFAULTS,...JSON.parse(localStorage.getItem('aaSettings')||'{}')};}
function loadSettingsForm(){const s={...DEFAULTS,...localSettings()};for(const k of Object.keys(DEFAULTS))$('#'+k).value=s[k];iniDraft={...(s.ini||{})};showIni('ArmyOps.ini');$('#settingsError').textContent='';}
function showIni(name){if(iniTab)iniDraft[iniTab]=$('#iniText').value;iniTab=name;$('#iniText').value=iniDraft[name]||'';$$('.ini-tabs [data-ini]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.ini===name)));}
$$('.ini-tabs [data-ini]').forEach(b=>b.onclick=()=>showIni(b.dataset.ini));
$('#iniImport').onclick=()=>$('#iniFile').click();
$('#iniFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)$('#iniText').value=await f.text();};
$('#iniDefault').onclick=async()=>{const r=await fetch(iniTab==='ArmyOps.ini'?'/Default.ini':'/User.ini');$('#iniText').value=await r.text();};
$('#iniClear').onclick=()=>{$('#iniText').value='';};
$('#settingsReset').onclick=()=>{for(const [k,v] of Object.entries(DEFAULTS))$('#'+k).value=v;iniDraft={};$('#iniText').value='';};
$('#settingsSave').onclick=async()=>{iniDraft[iniTab]=$('#iniText').value;const s={};for(const k of Object.keys(DEFAULTS))s[k]=$('#'+k).value;s.ini=Object.fromEntries(Object.entries(iniDraft).filter(([,v])=>v.trim()));
 try{if(me){await api('settings',s);await refreshMe();}else localStorage.setItem('aaSettings',JSON.stringify(s));closeAll();}catch(err){$('#settingsError').textContent=err.message;}};

// Ini files handed to the game: a custom ArmyOps.ini wins; otherwise the launcher options are written into the original Default.ini keys.
const TEXTURE_LEVEL={high:null,medium:'Lower',low:'Low'};
// The launcher signs the player in on our account service; the original game then continues through its own LAN PLAY
// path (americasarmy.com login servers no longer exist). [AGP.HumanController] gets the player's name so the original
// pre-login page shows it and the profile file becomes save\<name>.dat; no password and no auto-login are stored.
function lanUserIni(text,name){const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');text=re.test(text)?text.replace(re,k+'='+v):text.replace(/^\[AGP\.HumanController\]\s*$/m,'$&\n'+k+'='+v);};
 set('sSavedUserName',name);set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');return text;}
async function iniOverrides(s){const out={};
 if(me){const base=s.ini?.['User.ini']||await (await fetch('/User.ini')).text();out['User.ini']=lanUserIni(base,me.username);}
 else if(s.ini?.['User.ini'])out['User.ini']=s.ini['User.ini'];
 if(s.ini?.['ArmyOps.ini']){out['ArmyOps.ini']=s.ini['ArmyOps.ini'];return out;}
 const [w,h]=(s.resolution||'1024x768').split('x');const level=TEXTURE_LEVEL[s.textureQuality||'high'];if(s.resolution==='1024x768'&&!level)return out;
 let text=await (await fetch('/Default.ini')).text();
 for(const key of ['WindowedViewportX','FullscreenViewportX','MenuViewportX'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+w);
 for(const key of ['WindowedViewportY','FullscreenViewportY','MenuViewportY'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+h);
 if(level)text=text.replace(/^(TextureDetail(?!Lightmap)\w*)=.*$/mg,'$1='+level);
 out['ArmyOps.ini']=text;return out;}

// Play flow
$('#playOnline').onclick=()=>{if(!me){afterAuth='play';return open('auth');}refreshServers();open('play');};
$('#playBack').onclick=closeAll;
let worker=null,gameRunning=false,gameSize={width:1024,height:768},enterCount=0;
$('#playGo').onclick=async()=>{if(!selectedServer)return;const s={...DEFAULTS,...localSettings()};
 if(!crossOriginIsolated){$('#progress').classList.remove('hidden');$('#progressText').textContent=t('noIsolation');return;}
 $('#playGo').disabled=true;$('#progress').classList.remove('hidden');$('#progressText').textContent=t('loadingFiles');
 const expected=Number(localStorage.getItem('aaLoadBytes'))||0;let bytes=0;
 if(s.displayMode==='fullscreen')$('#game').requestFullscreen?.().catch(()=>{});
 const ini=await iniOverrides(s);
 const sens=Number(/^MenuMouseSens=([0-9.]+)/m.exec(ini['User.ini']||'')?.[1]);if(sens>0)menuMouseSens=sens;
 const canvas=$('#screen');const offscreen=canvas.transferControlToOffscreen();
 worker=new Worker(new URL('../gpu-init-worker.mjs',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{
  if(data.status==='LOG'){(window.aaLog||=[]).push(data.line);if(window.aaLog.length>2000)window.aaLog.shift();if(/^AAPreLoginPage\.Opened\(\)/.test(data.line))lanPlay();return;}
  if(data.status==='FILES'){bytes=data.bytes;$('#progressDetail').textContent=data.files+' '+t('files')+', '+t('downloaded')+' '+(bytes/1048576).toFixed(1)+' MB';
   $('#progressBar').style.width=(expected?Math.min(96,bytes/expected*100):Math.min(90,10+data.files))+'%';return;}
  if(data.status==='RUNNING'){$('#progressText').textContent=t('startingEngine');return;}
  if(data.status==='SIZE'){gameSize={width:data.width,height:data.height};showGame();return;}
  if(data.status==='LIVE'){if(!gameRunning)showGame();if(bytes)localStorage.setItem('aaLoadBytes',String(bytes));$('#gameStatus').textContent=t('ready')+(data.ticksPerSecond?' · '+data.ticksPerSecond+' fps':'');return;}
  if(data.status==='LIVE_STOPPED'||data.status==='FAIL'){$('#gameStatus').textContent=t('stopped')+': '+String(data.error||'').slice(0,120);$('#progressText').textContent=t('stopped')+': '+String(data.error||'').slice(0,200);}
 };
 worker.postMessage({canvas:offscreen,live:true,map:'',ini,fpsLimit:s.fpsLimit==='auto'?0:Number(s.fpsLimit)},[offscreen]);
 presence('game');};
// The player is already signed in by the launcher, so the original pre-login page continues through its own LAN PLAY
// button. The menu cursor follows mouse deltas: push it into the top-left corner (it clamps there), then move it onto
// the button (AAPreLoginPage LAN PLAY at 709,341 in the 1024x768 menu) and click in separate frames.
let lanPlayed=false,menuMouseSens=1.25;const LAN_PLAY={x:709,y:341};
async function lanPlay(){if(lanPlayed||!worker)return;lanPlayed=true;const wait=ms=>new Promise(r=>setTimeout(r,ms));
 await wait(1500);send({kind:'move',dx:-4000,dy:-4000,x:0,y:0});await wait(300);
 // The menu cursor moves by delta*MenuMouseSens (User.ini, default 1.25).
 send({kind:'move',dx:Math.round(LAN_PLAY.x/menuMouseSens),dy:Math.round(LAN_PLAY.y/menuMouseSens),x:LAN_PLAY.x,y:LAN_PLAY.y});await wait(400);
 send({kind:'button',button:0,down:true});await wait(250);send({kind:'button',button:0,down:false});}
function showGame(){if(gameRunning)return;gameRunning=true;closeAll();$('#home').classList.add('hidden');$('#game').classList.remove('hidden');$('#screen').focus();
 $('#gameHint').textContent=t('enterHint');}
$('#exitGame').onclick=()=>{location.reload();};
$('#fullscreenBtn').onclick=()=>{document.fullscreenElement?document.exitFullscreen():$('#game').requestFullscreen?.();$('#screen').focus();};

// Input to the original game window
const screen=$('#screen');const send=m=>worker&&worker.postMessage(m);
screen.addEventListener('keydown',ev=>{if(ev.metaKey)return;ev.preventDefault();send({kind:'key',code:ev.code,down:true,repeat:ev.repeat});
 if(ev.code==='Enter'&&!ev.repeat&&enterCount<2){enterCount++;$('#gameHint').textContent=t('enterHint2');if(enterCount>=2)$('#gameHint').classList.add('hidden');}});
screen.addEventListener('keyup',ev=>{ev.preventDefault();send({kind:'key',code:ev.code,down:false});});
const toGame=ev=>{const r=screen.getBoundingClientRect();return {x:(ev.clientX-r.left)*gameSize.width/r.width,y:(ev.clientY-r.top)*gameSize.height/r.height};};
screen.addEventListener('mousemove',ev=>{const p=toGame(ev);send({kind:'move',dx:ev.movementX,dy:ev.movementY,x:p.x,y:p.y});});
screen.addEventListener('mousedown',ev=>{screen.focus();ev.preventDefault();send({kind:'button',button:ev.button,down:true});});
screen.addEventListener('mouseup',ev=>{ev.preventDefault();send({kind:'button',button:ev.button,down:false});});
screen.addEventListener('contextmenu',ev=>ev.preventDefault());
screen.addEventListener('wheel',ev=>{ev.preventDefault();send({kind:'wheel',delta:ev.deltaY<0?120:-120});},{passive:false});

// Presence: real online count from heartbeats.
let where='launcher';function presence(w){if(w)where=w;if(me)api('presence',{where}).then(d=>{$('#onlineCount').textContent=d.online;}).catch(()=>{});}
setInterval(()=>{presence();if(!gameRunning)refreshServers();},30000);

applyLanguage();await refreshMe();await refreshServers();presence();
