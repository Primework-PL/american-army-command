// America's Army browser launcher: our account service, settings with per-player ini files, and the game view.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const T={
 pl:{signIn:'Zaloguj się',register:'Załóż konto',signedInAs:'Zalogowano jako',profile:'Profil',friends:'Znajomi',settings:'Ustawienia',changeAvatar:'Zmień zdjęcie profilowe',logout:'Wyloguj się',
  tagline:"Zagraj w America's Army 2.8.5 ze znajomymi — bez instalacji, prosto w przeglądarce.",playOnline:'GRAJ ONLINE',support:'Wesprzyj',help:'Pomoc',playersOnline:'graczy online',back:'Wstecz',play:'Graj',cancel:'Anuluj',
  accountTitle:"Konto America's Army",username:'Nazwa gracza',email:'E-mail (opcjonalnie)',password:'Hasło',accountNote:'Konta działają na naszym serwerze. americasarmy.com nie jest używane.',
  resolution:'Rozdzielczość gry',resolutionNote:'Zapisywana w ArmyOps.ini gry (WindowedViewportX/Y, FullscreenViewportX/Y). Obraz jest skalowany do okna przeglądarki.',displayMode:'Tryb wyświetlania',window:'W oknie przeglądarki',fullscreen:'Pełny ekran',
  fps:'Liczba klatek na sekundę',fpsAuto:'Bez limitu (domyślnie)',textures:'Jakość tekstur',high:'Normalna (domyślnie)',medium:'Niższa',low:'Niska',texturesNote:'Ustawia TextureDetail* w ArmyOps.ini, jak opcje w oryginalnej grze.',
  iniFiles:'Własne pliki konfiguracyjne',iniImport:'Wczytaj z pliku…',iniDefault:'Wstaw domyślny',iniClear:'Wyczyść',iniNote:'Pliki są zapisywane na Twoim koncie i wczytywane przy każdym uruchomieniu gry. Własny ArmyOps.ini ma pierwszeństwo przed rozdzielczością i jakością tekstur powyżej.',
  restore:'Przywróć domyślne',done:'Gotowe',rounds:'Rozegrane rundy',honor:'Honor',kills:'Eliminacje',lastPlayed:'Ostatnia gra',statsNote:'Statystyki będą zapisywane, gdy ruszy rozgrywka na serwerze testowym.',
  add:'Dodaj',close:'Zamknij',exit:'Wyjdź',enterHint:'Enter — pomiń intro',enterHint2:'Enter — przejdź do menu',memberSince:'Gracz od',noFriends:'Nie masz jeszcze znajomych.',online:'online',offline:'offline',remove:'Usuń',
  supportBody:'Wsparcie projektu nie jest jeszcze uruchomione. Link pojawi się tutaj.',discordBody:'Serwer Discord społeczności nie jest jeszcze podłączony. Link pojawi się tutaj.',
  helpBody:'<li>Kliknij <b>Graj online</b>, zaloguj się lub załóż konto i wybierz serwer.</li><li>W grze: <b>Enter</b> pomija intro, drugi <b>Enter</b> pomija ekran z żołnierzami.</li><li>Pełny ekran: przycisk w prawym górnym rogu gry albo w Ustawieniach.</li><li>Własne ArmyOps.ini i User.ini wklejasz w Ustawieniach — zapamiętujemy je na Twoim koncie.</li>',
  loadingFiles:'Pobieranie plików gry',startingEngine:'Uruchamianie silnika gry',ready:'Gra działa',stopped:'Gra zatrzymana',players:'graczy',test:'TEST',noServer:'Brak serwerów',files:'plików',downloaded:'pobrano',noIsolation:'Serwer nie wysyła nagłówków COOP/COEP. Uruchom serve-isolated.py.'},
 en:{signIn:'Sign in',register:'Create account',signedInAs:'Signed in as',profile:'Profile',friends:'Friends',settings:'Settings',changeAvatar:'Change profile picture',logout:'Sign out',
  tagline:"Play America's Army 2.8.5 with friends — no install, right in your browser.",playOnline:'PLAY ONLINE',support:'Support',help:'Help',playersOnline:'players online',back:'Back',play:'Play',cancel:'Cancel',
  accountTitle:"America's Army account",username:'Player name',email:'E-mail (optional)',password:'Password',accountNote:'Accounts run on our own server. americasarmy.com is not used.',
  resolution:'Game resolution',resolutionNote:"Saved in the game's ArmyOps.ini (WindowedViewportX/Y, FullscreenViewportX/Y). The picture is scaled to the browser window.",displayMode:'Display mode',window:'Browser window',fullscreen:'Fullscreen',
  fps:'Frame rate',fpsAuto:'Unlimited (default)',textures:'Texture quality',high:'Normal (default)',medium:'Lower',low:'Low',texturesNote:'Sets TextureDetail* in ArmyOps.ini, like the original game options.',
  iniFiles:'Custom configuration files',iniImport:'Load from file…',iniDefault:'Insert default',iniClear:'Clear',iniNote:'Files are saved on your account and loaded every time the game starts. A custom ArmyOps.ini overrides the resolution and texture options above.',
  restore:'Restore defaults',done:'Done',rounds:'Rounds played',honor:'Honor',kills:'Kills',lastPlayed:'Last played',statsNote:'Statistics will be recorded once play on the test server is live.',
  add:'Add',close:'Close',exit:'Exit',enterHint:'Enter — skip intro',enterHint2:'Enter — go to the menu',memberSince:'Player since',noFriends:'No friends yet.',online:'online',offline:'offline',remove:'Remove',
  supportBody:'Project support is not set up yet. The link will appear here.',discordBody:'The community Discord server is not connected yet. The link will appear here.',
  helpBody:'<li>Click <b>Play online</b>, sign in or create an account and choose a server.</li><li>In game: <b>Enter</b> skips the intro, a second <b>Enter</b> skips the soldiers screen.</li><li>Fullscreen: button in the top-right corner of the game, or in Settings.</li><li>Paste your own ArmyOps.ini and User.ini in Settings — we keep them on your account.</li>',
  loadingFiles:'Downloading game files',startingEngine:'Starting the game engine',ready:'Game running',stopped:'Game stopped',players:'players',test:'TEST',noServer:'No servers',files:'files',downloaded:'downloaded',noIsolation:'The server does not send COOP/COEP headers. Run serve-isolated.py.'}};
let lang=localStorage.getItem('aaLang')||'pl',me=null,servers=[],selectedServer=null;
const t=k=>(T[lang]&&T[lang][k])||T.pl[k]||k;
function applyLanguage(){document.documentElement.lang=lang;$('#language').value=lang;$('#flag').textContent=lang==='pl'?'🇵🇱':'🇬🇧';
 $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));$$('[data-i18n-html]').forEach(el=>el.innerHTML=t(el.dataset.i18nHtml));renderServers();}

async function api(path,body){const r=await fetch('/api/'+path,body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({error:'HTTP '+r.status}));if(!r.ok)throw Object.assign(new Error(data.error||'HTTP '+r.status),{status:r.status});return data;}
const placeholderAvatar='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2b3036"/><circle cx="32" cy="24" r="11" fill="none" stroke="#c9d1d9" stroke-width="4"/><path d="M14 54c2-11 10-16 18-16s16 5 18 16" fill="none" stroke="#c9d1d9" stroke-width="4"/></svg>');

async function refreshMe(){try{me=await api('me');}catch{me=null;}
 $('#guest').classList.toggle('hidden',!!me);$('#account').classList.toggle('hidden',!me);
 if(me){if(me.settings?.language&&me.settings.language!==lang){lang=me.settings.language;localStorage.setItem('aaLang',lang);applyLanguage();}
  for(const el of [$('#userAvatar'),$('#menuAvatar')])el.src=me.avatar||placeholderAvatar;$('#userName').textContent=me.username;$('#menuName').textContent=me.username;$$('.who').forEach(el=>el.textContent=me.username);}}
async function refreshServers(){try{const d=await api('servers');servers=d.servers;$('#onlineCount').textContent=d.online;}catch{servers=[];}if(!selectedServer&&servers[0])selectedServer=servers[0].id;renderServers();}
function renderServers(){const box=$('#serverList');if(!box)return;box.innerHTML='';if(!servers.length){box.textContent=t('noServer');return;}
 for(const s of servers){const b=document.createElement('button');b.type='button';b.className='server'+(s.id===selectedServer?' selected':'');
  b.innerHTML='<span class="radio"></span><span><b></b><span class="muted small"></span></span><span class="muted"></span>';
  b.querySelector('b').textContent=s.name+'  ·  '+t('test');b.querySelector('.small').textContent=s.map+' — '+s.note;b.lastChild.textContent=s.players+' / '+s.maxPlayers+' '+t('players');
  b.onclick=()=>{selectedServer=s.id;renderServers();};box.appendChild(b);}}

// Modals
function open(id){$$('.modal').forEach(m=>m.classList.add('hidden'));$('#userMenu').classList.add('hidden');const m=$('#'+id);if(!m)return;
 if(id==='settings')loadSettingsForm();if(id==='profile')renderProfile();if(id==='friends')renderFriends();m.classList.remove('hidden');m.querySelector('input,select,button')?.focus();}
function closeAll(){$$('.modal').forEach(m=>m.classList.add('hidden'));}
document.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){e.preventDefault();if(['profile','friends','settings'].includes(o.dataset.open)&&!me){afterAuth=o.dataset.open;return open('auth');}open(o.dataset.open);}
 if(e.target.closest('[data-close]'))closeAll();if(e.target.classList.contains('modal')&&!gameRunning)closeAll();
 if(!e.target.closest('#account'))$('#userMenu').classList.add('hidden');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!gameRunning)closeAll();});
$('#userButton').onclick=()=>{const m=$('#userMenu');m.classList.toggle('hidden');$('#userButton').setAttribute('aria-expanded',String(!m.classList.contains('hidden')));};
$('#language').onchange=async e=>{lang=e.target.value;localStorage.setItem('aaLang',lang);applyLanguage();if(me)api('settings',{language:lang}).catch(()=>{});};

// Auth
let authMode='login',afterAuth=null;
$$('#auth .tab').forEach(b=>b.onclick=()=>{authMode=b.dataset.tab;$$('#auth .tab').forEach(x=>x.classList.toggle('active',x===b));$('.reg-only').classList.toggle('hidden',authMode!=='register');
 $('#authSubmit').textContent=t(authMode==='login'?'signIn':'register');$('#authForm').password.autocomplete=authMode==='login'?'current-password':'new-password';$('#authError').textContent='';});
$('#authForm').onsubmit=async e=>{e.preventDefault();const f=e.target;$('#authError').textContent='';
 try{await api(authMode,{username:f.username.value.trim(),password:f.password.value,email:f.email.value.trim()});f.password.value='';await refreshMe();const next=afterAuth;afterAuth=null;open(next||'play');refreshServers();}
 catch(err){$('#authError').textContent=err.message;}};
async function doLogout(){await api('logout',{}).catch(()=>{});me=null;await refreshMe();closeAll();}
$('#logout').onclick=doLogout;$('#playLogout').onclick=doLogout;

// Avatar
$('#avatarPick').onclick=()=>$('#avatarFile').click();
$('#avatarFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 const img=await createImageBitmap(file);const c=document.createElement('canvas');c.width=c.height=256;const s=Math.min(img.width,img.height);c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,256,256);
 try{await api('avatar',{avatar:c.toDataURL('image/jpeg',.85)});await refreshMe();}catch(err){alertBox(err.message);}};
function alertBox(text){$('#authError').textContent=text;}

// Profile and friends
function renderProfile(){if(!me)return;$('#profileAvatar').src=me.avatar||placeholderAvatar;$('#profileName').textContent=me.username;
 $('#profileSince').textContent=t('memberSince')+' '+new Date(me.created*1000).toLocaleDateString(lang);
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
function showIni(name){if(iniTab)iniDraft[iniTab]=$('#iniText').value;iniTab=name;$('#iniText').value=iniDraft[name]||'';$$('.ini-tabs .tab').forEach(b=>b.classList.toggle('active',b.dataset.ini===name));}
$$('.ini-tabs .tab').forEach(b=>b.onclick=()=>showIni(b.dataset.ini));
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
