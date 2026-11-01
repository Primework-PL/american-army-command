// America's Army Command launcher: account service, server list, settings with per-player ini files, and the game view.
// Look and copy follow design/ (source of truth: design/README.md); UI text comes from strings.json (EN default, PL second).
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
// Owner placeholders from design/README.md section 8. Replace them here when the real values exist; a value that still
// contains [BRACKETS] is shown as text and its button stays disabled.
const PROJECT_LINKS={
 supportGoal:'[AMOUNT]€',              // Support modal: this month's goal
 supportUrl:'[SUPPORT_URL]',           // Support the project: donation page
 discordInvite:'discord.gg/[INVITE]',  // Discord modal: invite shown and opened
};
const STRINGS=await (await fetch(new URL('strings.json',import.meta.url))).json();
// Texts the launcher needs that are not on the design screens (messages and states).
const EXTRA={
 ranking:{en:'Ranking',pl:'Ranking'},honor:{en:'Honor',pl:'Honor'},
 honorN:{en:'Honor {n}',pl:'Honor {n}'},memberSince:{en:'Member since {d}',pl:'Gracz od {d}'},
 friendsOnline:{en:'{n} of {total} online',pl:'{n} z {total} online'},onlineInGame:{en:'Online · in game',pl:'Online · w grze'},
 onlineLauncher:{en:'Online · in the launcher',pl:'Online · w launcherze'},lastSeen:{en:'Offline · last seen {t}',pl:'Offline · ostatnio {t}'},
 noSuchPlayer:{en:'There is no player with this name.',pl:'Nie ma gracza o tej nazwie.'},cantAddSelf:{en:'You cannot add yourself.',pl:'Nie możesz dodać siebie.'},
 alreadyFriend:{en:'Already on your friends list.',pl:'Ten gracz jest już na liście znajomych.'},notSetUp:{en:'Not set up yet',pl:'Jeszcze nieustawione'},
 rendererInfo:{en:'The game draws with WebGL2 today. WebGPU follows once the renderer supports it.',pl:'Gra rysuje dziś przez WebGL2. WebGPU dojdzie, gdy obsłuży go renderer.'},
 resolutionHint:{en:'Size the game renders at (viewport keys in ArmyOps.ini). Lower values give more FPS on weaker hardware.',pl:'Rozmiar obrazu, w którym gra renderuje (klucze viewport w ArmyOps.ini). Niższe wartości dają więcej FPS na słabszym sprzęcie.'},
 resolutionDefault:{en:'1024 × 768 (default)',pl:'1024 × 768 (domyślnie)'},gammaLabel:{en:'Gamma',pl:'Gamma'},Stereo:{en:'Stereo',pl:'Stereo'},Standard:{en:'Standard',pl:'Standard'},
 sampleRateAuto:{en:'Automatic',pl:'Automatycznie'},sampleRateAutoN:{en:'Automatic ({r} Hz)',pl:'Automatycznie ({r} Hz)'},showDevices:{en:'Show devices',pl:'Pokaż urządzenia'},
 detectedAudio:{en:'Detected: {c} channels, {r} Hz',pl:'Wykryto: {c} kanały, {r} Hz'},channelsRate:{en:'{c} channels, {r} Hz',pl:'{c} kanały, {r} Hz'},
 launcherH:{en:'Launcher',pl:'Launcher'},fpsBarLabel:{en:'FPS in the top bar',pl:'FPS w górnym pasku'},fpsBarHint:{en:'Shows FPS in the top bar while playing.',pl:'Pokazuje FPS w górnym pasku podczas gry.'},
 iniClear:{en:'Clear',pl:'Wyczyść'},iniEmptyNote:{en:'An empty file means the game uses its original file with the options from the other tabs.',pl:'Pusty plik oznacza, że gra używa oryginalnego pliku z opcjami z pozostałych zakładek.'},
 optionsTagged:{en:'Options tagged',pl:'Opcje oznaczone'},iniSync:{en:"Files are saved to {name}'s account and loaded on any computer after sign-in.",pl:'Pliki zapisują się na koncie {name} i wczytują na każdym komputerze po zalogowaniu.'},
 iniSaved:{en:'Saved with Save below',pl:'Zapisywane przyciskiem Zapisz'},iniContents:{en:'{f} contents',pl:'Zawartość {f}'},iniMissing:{en:'The original {f} is not available on this server.',pl:'Oryginalny {f} nie jest dostępny na tym serwerze.'},
 lastStart:{en:'{n} MB at the last start',pl:'{n} MB przy ostatnim starcie'},filesOnDemand:{en:'Files download when the game needs them',pl:'Pliki pobierają się, gdy gra ich potrzebuje'},
 someFeaturesChrome:{en:'Some options need Chrome or Edge',pl:'Część opcji wymaga Chrome lub Edge'},storageOf:{en:'{u} of {q} available',pl:'{u} z {q} dostępnych'},
 deleted:{en:'Deleted',pl:'Usunięto'},copied:{en:'Copied',pl:'Skopiowano'},copyFailed:{en:'Copy failed',pl:'Nie skopiowano'},
 registerFailed:{en:'Registration failed',pl:'Nie udało się założyć konta'},
 create_account_and_play:{en:'Create account and play',pl:'Załóż konto i graj'},
 create_a_player_account:{en:'Create a player account',pl:'Załóż konto gracza'},
 noServer:{en:'No servers right now.',pl:'Brak serwerów.'},noFriends:{en:'No friends yet. Add a player by name to see when they are online.',pl:'Nie masz jeszcze znajomych. Dodaj gracza po nazwie, aby widzieć, kiedy jest online.'},
 online:{en:'Online',pl:'Online'},offline:{en:'Offline',pl:'Offline'},remove:{en:'Remove',pl:'Usuń'},
 firstStart:{en:'First start',pl:'Pierwszy start'},startingEngine:{en:'Starting the game engine',pl:'Uruchamianie silnika gry'},
 ready:{en:'Game running',pl:'Gra działa'},stopped:{en:'Game stopped',pl:'Gra zatrzymana'},
 noIsolation:{en:'The server does not send COOP/COEP headers. Run serve-isolated.py.',pl:'Serwer nie wysyła nagłówków COOP/COEP. Uruchom serve-isolated.py.'},
 server:{en:'Server',pl:'Serwer'},ping:{en:'Ping',pl:'Ping'},kia:{en:'KIA',pl:'KIA'},test:{en:'Test',pl:'Test'},demo:{en:'Demo',pl:'Demo'},
 modeStandard:{en:'Standard',pl:'Standard'},modeCOOP:{en:'COOP',pl:'COOP'},
 demoServer:{en:'Sample server from the design. Joining opens when the multiplayer servers run.',pl:'Przykładowy serwer z projektu. Dołączanie ruszy, gdy wystartują serwery gry.'},
 enterPassword:{en:'Enter the server password.',pl:'Wpisz hasło serwera.'},
 orSignInWith:{en:'Or sign in with',pl:'Albo zaloguj się przez'},
 setupTitle:{en:'Set up your profile',pl:'Ustaw swój profil'},setupFailed:{en:'Profile not saved',pl:'Nie zapisano profilu'},saveAndPlay:{en:'Save and play',pl:'Zapisz i graj'},
 setupNote:{en:'Signed in with {p}{e}. Pick the name you will play under and your country. This starts your personnel jacket: the name shows in game, in the ranking and on your profile.',
  pl:'Zalogowano przez {p}{e}. Wybierz nazwę, pod którą będziesz grać, i swój kraj. Od tego zaczyna się Twoja teczka: nazwa jest widoczna w grze, w rankingu i na profilu.'},
 this_is_your_name_in_game_3_to_20_characters:{en:'This is your name in game. 4 to 19 characters, no spaces. Clan tags like =PL= or [SF] are fine.',pl:'To Twoja nazwa w grze. Od 4 do 19 znaków, bez spacji. Tagi klanowe, np. =PL= albo [SF], są dozwolone.'},
 nameRule:{en:'Player name: 4 to 19 characters, letters, digits and _ . - = [ ] { } ( ) | ^ ~ ! * +, no spaces.',pl:'Nazwa gracza: od 4 do 19 znaków, litery, cyfry i _ . - = [ ] { } ( ) | ^ ~ ! * +, bez spacji.'},
 nameTaken:{en:'This player name is already taken.',pl:'Ta nazwa gracza jest już zajęta.'},
 chooseCountry:{en:'Choose a country',pl:'Wybierz kraj'},countryRequired:{en:'Choose your country.',pl:'Wybierz swój kraj.'},
 oauth_not_configured:{en:'Sign-in with this service is not set up on this server yet.',pl:'Logowanie przez ten serwis nie jest jeszcze skonfigurowane na tym serwerze.'},
 oauth_cancelled:{en:'Sign-in was cancelled.',pl:'Logowanie zostało anulowane.'},
 oauth_state:{en:'Sign-in expired. Try again.',pl:'Logowanie wygasło. Spróbuj ponownie.'},
 oauth_failed:{en:'The service did not confirm the sign-in. Try again.',pl:'Serwis nie potwierdził logowania. Spróbuj ponownie.'},
 mouseHint:{en:'Click the screen to capture the mouse. <b>Esc</b> releases it.',pl:'Kliknij w ekran, aby przechwycić mysz. <b>Esc</b> ją zwalnia.'},
 enterHint:{en:'Enter skips the intro',pl:'Enter pomija intro'},enterHint2:{en:'Enter goes to the menu',pl:'Enter przechodzi do menu'}};
let lang=localStorage.getItem('aaLang')||'en',me=null,servers=[],selectedServer=null,online=0,friendsInGame=0;
// Example servers and players from the design screens (owner's choice until the multiplayer servers run), tagged Demo.
const SAMPLES=await (await fetch(new URL('design-samples.json',import.meta.url))).json().catch(()=>({servers:[]}));
const t=(k,vars)=>{const e=EXTRA[k]||STRINGS[k];let v=e?(e[lang]??e.en):k;if(vars)for(const [a,b] of Object.entries(vars))v=v.replace('{'+a+'}',b);return v;};
function applyLanguage(){document.documentElement.lang=lang;$$('#language [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
 $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));$$('[data-i18n-html]').forEach(el=>el.innerHTML=t(el.dataset.i18nHtml));
 $$('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder);el.setAttribute('aria-label',el.placeholder);});$$('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));setAuthMode(authMode);renderMe();renderServers();}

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
// Server browser (design 05). Real servers come from /api/servers; the design's example servers follow, tagged Demo.
const MAP_THUMBS=new Set(['urban-assault','pipeline']);const slug=m=>m.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const PH_TONES=['#2b3138','#2a2f37','#352e23','#2b3440','#30332b','#2e2a33'];
const placeholder=m=>{const w=m.split(/\s+/).filter(x=>x!=='SF');return (w.length>1?w[0][0]+w[1][0]:w[0].slice(0,2)).toUpperCase();};
const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(c.toUpperCase());}catch{return c.toUpperCase();}};
const sbFilter={type:'all',q:'',map:'',hideEmpty:false,hideFull:false};
function demoServers(){const real=new Set(servers.filter(s=>!s.demo).map(s=>s.name));
 return (SAMPLES.servers||[]).filter(s=>!real.has(s.name)).map(s=>{const d=SAMPLES.serverDetail?.server===s.name?SAMPLES.serverDetail:null;
  return {id:'demo:'+s.name,name:s.name,map:s.map,mode:s.mode,country:s.country,official:s.tags.includes('official'),test:s.tags.includes('test'),password:s.tags.includes('password'),
   players:s.players,maxPlayers:s.maxPlayers,ping:s.ping,thumb:s.thumb,demo:true,address:d?.address,round:d?.round,timeLeft:d?.timeLeft,playerList:d?.players,morePlayers:d?.morePlayers};});}
async function refreshServers(){const t0=performance.now();let real=[];
 try{const d=await api('servers');const rtt=Math.round(performance.now()-t0);real=d.servers.map(s=>({...s,ping:s.ping??rtt,thumb:MAP_THUMBS.has(slug(s.map))?slug(s.map):null}));online=d.online;$('#onlineCount').textContent=d.online;}catch{}
 servers=real;servers=[...real,...demoServers()];
 if(!servers.some(s=>s.id===selectedServer))selectedServer=servers[0]?.id??null;
 renderServers();refreshFriendsInGame();}
async function refreshFriendsInGame(){if(!me?.friends?.length){friendsInGame=0;return renderHeader();}
 const ps=await Promise.all(me.friends.map(n=>api('profile/'+encodeURIComponent(n)).catch(()=>null)));friendsInGame=ps.filter(p=>p?.inGame).length;renderHeader();}
function renderHeader(){$('#sbOnline').textContent=online;$('#sbServers').textContent=servers.length;$('#sbFriends').textContent=friendsInGame;}
function visibleServers(){const q=sbFilter.q.trim().toLowerCase();return servers.filter(s=>
 (sbFilter.type==='all'||(sbFilter.type==='official')===!!s.official)&&(!q||s.name.toLowerCase().includes(q)||s.map.toLowerCase().includes(q))&&
 (!sbFilter.map||s.map===sbFilter.map)&&!(sbFilter.hideEmpty&&s.players===0)&&!(sbFilter.hideFull&&s.players>=s.maxPlayers));}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function flagImg(c,alt=''){const i=el('img','flag');i.src='launcher/assets/flags/'+c+'.svg';i.alt=alt;return i;}
function thumbEl(s){const th=el('span','thumb');th.setAttribute('aria-hidden','true');
 if(s.thumb){const i=el('img');i.src='launcher/assets/maps/'+s.thumb+'.jpg';i.alt='';th.appendChild(i);}
 else{th.style.background=PH_TONES[[...s.map].reduce((a,c)=>a+c.charCodeAt(0),0)%PH_TONES.length];th.appendChild(el('span','ph',placeholder(s.map)));}return th;}
const pingClass=p=>p<60?'good':p<150?'mid':'bad';
function serverTags(s){const out=[];if(s.test)out.push(['tag-test','test']);if(s.official)out.push(['tag-official','official']);if(s.password)out.push(['tag-password','password']);if(s.demo)out.push(['tag-demo','demo']);return out;}
function renderServers(){const home=servers.find(s=>!s.demo);if(home){$('#homeServerMap').textContent=home.map;$('#homeServerName').textContent=home.name;$('#homeServerPlayers').textContent=home.players+' / '+home.maxPlayers;}
 const box=$('#serverList');if(!box)return;renderHeader();renderMapOptions();box.innerHTML='';const list=visibleServers();
 if(!list.length)box.appendChild(el('div','empty',t(servers.length?'no_server_matches_the_filters':'noServer')));
 for(const s of list){const b=el('button','srow');b.type='button';b.setAttribute('role','row');b.setAttribute('aria-selected',String(s.id===selectedServer));
  const who=el('span','who'),line=el('span','line');line.appendChild(el('span','sname',s.name));
  for(const [cls,k] of serverTags(s))line.appendChild(el('span','tag '+cls,t(k)));
  who.append(line,el('span','sub',t('mode'+s.mode)+' · '+countryName(s.country)));
  const full=s.players>=s.maxPlayers,fill=el('span','fill'),meter=el('span','meter'+(full?' full':'')),bar=el('span');
  bar.style.width=Math.round(Math.min(1,s.players/s.maxPlayers)*100)+'%';meter.appendChild(bar);fill.append(el('span','mono',s.players+' / '+s.maxPlayers),meter);
  b.append(thumbEl(s),flagImg(s.country,countryName(s.country)),who,el('span','smap',s.map),fill,el('span','ping '+pingClass(s.ping),String(s.ping)));
  b.onclick=()=>{selectedServer=s.id;renderServers();};b.ondblclick=()=>{selectedServer=s.id;renderServers();if(!$('#playGo').disabled)$('#playGo').click();};
  box.appendChild(b);}
 renderDetail();}
function renderMapOptions(){const sel=$('#sbMap');const maps=[...new Set(servers.map(s=>s.map))].sort();const cur=sbFilter.map;
 sel.innerHTML='';sel.appendChild(Object.assign(el('option','',t('all_maps')),{value:''}));for(const m of maps)sel.appendChild(Object.assign(el('option','',m),{value:m}));
 sel.value=maps.includes(cur)?cur:'';sbFilter.map=sel.value;}
function renderDetail(){const s=servers.find(x=>x.id===selectedServer);$('#serverDetail').classList.toggle('hidden',!s);if(!s)return;
 const mapBox=$('#sdMap');mapBox.querySelector('img')?.remove();mapBox.style.background='';
 if(s.thumb){const i=el('img');i.src='launcher/assets/maps/'+s.thumb+'.jpg';i.alt=t('map_thumbnail')+' '+s.map;mapBox.prepend(i);}
 else mapBox.style.background=PH_TONES[[...s.map].reduce((a,c)=>a+c.charCodeAt(0),0)%PH_TONES.length];
 $('#sdMapName').textContent=s.map;const flag=$('#sdFlag');flag.src='launcher/assets/flags/'+s.country+'.svg';flag.alt=countryName(s.country);
 $('#sdName').textContent=s.name;$('#sdAddr').textContent=s.address||'';$('#sdAddr').classList.toggle('hidden',!s.address);
 $('#sdPlayers').textContent=s.players+' / '+s.maxPlayers;$('#sdRound').textContent=s.round||'-';$('#sdTime').textContent=s.timeLeft||'-';
 const full=s.players>=s.maxPlayers,st=$('#sdStatus');
 [st.textContent,st.className]=s.demo?[t('demoServer'),'detail-status info']:full?[t('server_full'),'detail-status bad']:s.password?[t('password_required'),'detail-status warn']:[t('ready_to_join'),'detail-status'];
 const pl=$('#sdPlayerList');pl.innerHTML='';
 if(s.playerList?.length){const h=el('div','prow head');h.setAttribute('aria-hidden','true');h.append(el('span'),el('span','label',t('player')),el('span','label r',t('honor')),el('span','label r',t('kills')),el('span','label r',t('kia')));pl.appendChild(h);
  for(const p of s.playerList){const r=el('div','prow');r.append(flagImg(p.country),el('span','pn',p.name),el('span','mono h',String(p.honor)),el('span','mono k',String(p.kills)),el('span','mono d',String(p.kia)));pl.appendChild(r);}
  if(s.morePlayers)pl.appendChild(el('span','more',t('and_x_more_players').replace('{{sel.more}}',s.morePlayers)));}
 else if(s.players===0)pl.appendChild(el('span','empty',t('server_is_empty_be_the_first_to_start_a_round')));
 $('#sdPasswordField').classList.toggle('hidden',!s.password||s.demo);
 $('#srvSpec').disabled=!me?.admin;
 $('#playGo').disabled=s.demo||full||running;}
let running=false;
$$('#play .seg [data-type]').forEach(b=>b.onclick=()=>{sbFilter.type=b.dataset.type;$$('#play .seg [data-type]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderServers();});
$('#sbSearch').oninput=e=>{sbFilter.q=e.target.value;renderServers();};
$('#sbMap').onchange=e=>{sbFilter.map=e.target.value;renderServers();};
$('#hideEmpty').onchange=e=>{sbFilter.hideEmpty=e.target.checked;renderServers();};
$('#hideFull').onchange=e=>{sbFilter.hideFull=e.target.checked;renderServers();};
$('#sbRefresh').onclick=()=>refreshServers();
$('#serverList').addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();const rows=$$('#serverList .srow');const i=rows.findIndex(r=>r===document.activeElement);
 const n=rows[Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)))];if(n){n.click();$$('#serverList .srow')[rows.indexOf(n)]?.focus();}});

// Countries for the profile: ISO codes with names in the current language; the default guess comes from the browser.
const NAME_RE=/^[A-Za-z0-9_.\-=\[\]{}()|^~!*+]{4,19}$/;
const NOT_COUNTRIES=new Set(['EU','EZ','UN','QO','XA','XB','ZZ','AC','CP','DG','EA','IC','TA','CQ']);
function fillCountries(sel,value,required){let names;try{names=new Intl.DisplayNames([lang],{type:'region',fallback:'none'});}catch{return;}
 const list=[];for(let a=65;a<91;a++)for(let b=65;b<91;b++){const c=String.fromCharCode(a,b);if(NOT_COUNTRIES.has(c))continue;const n=names.of(c);if(n&&n!==c)list.push([c.toLowerCase(),n]);}
 list.sort((x,y)=>x[1].localeCompare(y[1],lang));const cur=value??sel.value;sel.innerHTML='';
 sel.appendChild(Object.assign(document.createElement('option'),{value:'',textContent:t('chooseCountry'),disabled:!!required}));
 for(const [c,n] of list)sel.appendChild(Object.assign(document.createElement('option'),{value:c,textContent:n}));sel.value=cur||'';}
const browserCountry=()=>(navigator.languages||[navigator.language]).map(l=>/-([A-Za-z]{2})$/.exec(l||'')?.[1]?.toLowerCase()).find(Boolean)||'';
const nameError=(err)=>err.status===409?t('nameTaken'):/Nazwa gracza/.test(err.message)?t('nameRule'):err.message;

// Sign in with Google / Discord: the server answers with a session (known account) or a pending sign-up,
// which opens the profile setup (player name + country) before anything else.
let pendingInfo=null;
async function checkOAuthReturn(){const q=new URLSearchParams(location.search);const err=q.get('oauth_error');
 if(err){history.replaceState(null,'',location.pathname);open('auth');
  $('#authAlert .t').textContent=t('sign_in_failed');$('#authError').textContent=t(['not_configured','cancelled','state'].includes(err)?'oauth_'+err:'oauth_failed');$('#authAlert').classList.remove('hidden');return;}
 if(me)return;try{pendingInfo=await api('oauth/pending');}catch{pendingInfo=null;return;}openSetup();}
function openSetup(){if(!pendingInfo)return;open('setup');const p=pendingInfo.provider==='google'?'Google':'Discord';
 $('#setupNote').textContent=t('setupNote',{p,e:pendingInfo.email?' ('+pendingInfo.email+')':''});
 const f=$('#setupForm');if(!f.username.value)f.username.value=pendingInfo.suggestedName||'';fillCountries(f.country,f.country.value||browserCountry(),true);
 $('#setupAlert').classList.add('hidden');f.classList.remove('error');f.username.focus();}
$('#setupForm').onsubmit=async e=>{e.preventDefault();const f=e.target,fail=m=>{$('#setupError').textContent=m;$('#setupAlert').classList.remove('hidden');f.classList.add('error');};
 const name=f.username.value.trim();if(!NAME_RE.test(name))return fail(t('nameRule'));if(!f.country.value)return fail(t('countryRequired'));
 try{await api('oauth/complete',{username:name,country:f.country.value});await api('settings',{language:lang}).catch(()=>{});pendingInfo=null;await refreshMe();open('play');refreshServers();}
 catch(err){fail(err.status===401?t('oauth_state'):nameError(err));}};
$('#setupCancel').onclick=()=>{pendingInfo=null;closeAll();};

// Modals: each window sits in an overlay with id <window>Overlay; the photo is dimmed while one is open.
const overlays=()=>$$('.overlay');
function open(id){overlays().forEach(m=>m.classList.add('hidden'));$('#userMenu').classList.add('hidden');const m=$('#'+id+'Overlay');if(!m)return;
 if(id==='settings')loadSettingsForm();if(id==='profile')renderProfile();if(id==='friends'){$('#friendError').classList.add('hidden');$('#friendForm').classList.remove('error');renderFriends();}if(id==='supportModal'||id==='discordModal')renderLinks();if(id==='auth')resetAuthError();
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
 $('#authName').placeholder=mode==='register'?t('e_g_sierra_7'):'';
 if(mode==='register'){const c=$('#authCountry');fillCountries(c,c.value||browserCountry(),false);}}
function resetAuthError(){$('#authAlert').classList.add('hidden');$('#authForm').classList.remove('error');}
$$('#auth [role=tab]').forEach(b=>b.onclick=()=>{setAuthMode(b.dataset.tab);resetAuthError();});
$('#authForm').onsubmit=async e=>{e.preventDefault();const f=e.target;resetAuthError();
 if(authMode==='register'&&!NAME_RE.test(f.username.value.trim())){$('#authAlert .t').textContent=t('registerFailed');$('#authError').textContent=t('nameRule');$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');return;}
 try{await api(authMode,{username:f.username.value.trim(),password:f.password.value,email:f.email.value.trim(),country:f.country.value||undefined});f.password.value='';
  if(authMode==='register')await api('settings',{language:lang}).catch(()=>{});// a new account keeps the language picked in the launcher
  await refreshMe();const next=afterAuth;afterAuth=null;open(next||'play');refreshServers();}
 catch(err){$('#authAlert .t').textContent=t(authMode==='login'?'sign_in_failed':'registerFailed');
  $('#authError').textContent=err.status===401?t('wrong_player_name_or_password_check_your_details'):authMode==='register'?nameError(err):err.message;$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');}};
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
const isPlaceholder=v=>/\[[A-Z_]+\]/.test(v);
function renderLinks(){$('#supportGoal').textContent=PROJECT_LINKS.supportGoal;$('#discordInvite').textContent=PROJECT_LINKS.discordInvite;
 for(const [id,url] of [['#supportLink',PROJECT_LINKS.supportUrl],['#discordLink',PROJECT_LINKS.discordInvite]]){const a=$(id),off=isPlaceholder(url);
  if(off){a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.title=t('notSetUp');}else{a.href=/^https?:/.test(url)?url:'https://'+url;a.removeAttribute('aria-disabled');a.title='';}}}
// Friends (design modal-friends): state from /api/profile/<name> (online, inGame, lastSeen); Join opens the server browser.
const ago=ts=>{const s=Math.max(0,Date.now()/1000-ts),rtf=new Intl.RelativeTimeFormat(lang,{numeric:'auto',style:'short'});
 return s<3600?rtf.format(-Math.max(1,Math.round(s/60)),'minute'):s<86400?rtf.format(-Math.round(s/3600),'hour'):rtf.format(-Math.round(s/86400),'day');};
async function renderFriends(){const list=$('#friendList');if(!me)return;
 if(!me.friends.length){list.replaceChildren(el('p','empty-state',t('noFriends')));$('#friendCount').textContent='';return;}
 const ps=await Promise.all(me.friends.map(n=>api('profile/'+encodeURIComponent(n)).catch(()=>({username:n}))));
 $('#friendCount').textContent=t('friendsOnline',{n:ps.filter(p=>p.online).length,total:ps.length});
 // Online first (in game, then launcher), then by name.
 ps.sort((a,b)=>(+!!b.inGame-+!!a.inGame)||(+!!b.online-+!!a.online)||a.username.localeCompare(b.username));
 list.replaceChildren(...ps.map(p=>{const row=el('div','friend'+(p.inGame?' game':p.online?' on':''));const av=el('span','avatar');av.setAttribute('aria-hidden','true');paintAvatar(av,p);
  const who=el('div','who');who.append(el('span','n',p.username),el('span','s',p.inGame?t('onlineInGame'):p.online?t('onlineLauncher'):p.lastSeen?t('lastSeen',{t:ago(p.lastSeen)}):t('offline')));
  row.append(av,who);
  if(p.inGame){const j=el('button','btn btn-row',t('join'));j.type='button';j.onclick=()=>{open('play');refreshServers();};row.appendChild(j);}
  const rm=el('button','btn btn-outline',t('remove'));rm.type='button';rm.setAttribute('aria-label',t('remove_x_from_friends').replace('{{f.name}}',p.username));
  rm.onclick=async()=>{rm.disabled=true;await api('friends/remove',{username:p.username}).catch(()=>{});await refreshMe();renderFriends();};row.appendChild(rm);return row;}));}
$('#friendForm').onsubmit=async e=>{e.preventDefault();const f=e.target,err=$('#friendError'),name=f.username.value.trim();err.classList.add('hidden');f.classList.remove('error');if(!name)return f.username.focus();
 const fail=m=>{err.textContent=m;err.classList.remove('hidden');f.classList.add('error');};
 if(me.friends.some(x=>x.toLowerCase()===name.toLowerCase()))return fail(t('alreadyFriend'));
 try{await api('friends/add',{username:name});f.reset();await refreshMe();renderFriends();}catch(x){fail(x.status===404?t('noSuchPlayer'):x.status===400?t('cantAddSelf'):x.message);}};

// Settings (design settings-*.html, README section 6). Saved to the account (POST /api/settings) and handed to the game
// through iniOverrides(). Only options the original game or the browser can really apply are shown.
const DEFAULTS={resolution:'1024x768',displayMode:'window',fpsLimit:'auto',textureQuality:'high',brightness:1,contrast:1,gamma:1,
 audioDevice:'',speakerLayout:'stereo',sampleRate:'auto',audioLatency:'balanced',masterVolume:1,effectsVolume:1,musicVolume:1,muteInBackground:true,
 mouseSensitivity:3,invertMouse:false,rawMouse:true,lockKeys:true,serverRefresh:'1',fpsBar:true,networkSpeed:'standard'};
const LAUNCHER_VERSION='0.1';
const CAN_SINK=typeof AudioContext!=='undefined'&&'setSinkId' in AudioContext.prototype;
const CAN_KB_LOCK=!!navigator.keyboard?.lock;
const fix=(d)=>v=>Number(v).toFixed(d),pct=v=>Math.round(v*100)+'%';
// Row types: select, seg (segmented buttons), range, check, info, device (sound card picker). Labels are strings.json/EXTRA keys.
const SETTINGS_TABS=[
 {id:'video',label:'video',groups:[
  {h:'display',rows:[
   {k:'renderer',type:'info',label:'graphics_engine',hint:'rendererInfo'},
   {k:'displayMode',type:'seg',label:'display_mode',hint:'fullscreen_turns_on_when_you_click_play_the_brow',opts:[['window','window'],['fullscreen','fullscreen']]},
   {k:'resolution',type:'select',label:'render_resolution',hint:'resolutionHint',opts:[['800x600','800 × 600'],['1024x768','resolutionDefault'],['1280x960','1280 × 960'],['1280x1024','1280 × 1024'],['1600x1200','1600 × 1200'],['1280x720','1280 × 720'],['1600x900','1600 × 900'],['1920x1080','1920 × 1080'],['ini','from_armyops_ini']]},
   {k:'fpsLimit',type:'select',label:'frame_limit',hint:'the_browser_can_t_show_more_frames_than_your_mon',opts:[['auto','match_display_default'],['30','30 FPS'],['60','60 FPS'],['90','90 FPS'],['120','120 FPS'],['144','144 FPS']]}]},
  {h:'quality',rows:[
   {k:'textureQuality',type:'seg',label:'texture_quality',hint:'low_and_medium_load_smaller_textures_which_saves',opts:[['low','low'],['medium','medium'],['high','high']]}]},
  {h:'video',rows:[
   {k:'brightness',type:'range',label:'brightness',hint:'helps_on_dark_maps_and_night_missions',min:.5,max:1.5,step:.05,fmt:fix(2)},
   {k:'contrast',type:'range',label:'contrast',hint:'how_punchy_the_in_game_image_looks',min:.5,max:1.5,step:.05,fmt:fix(2)},
   {k:'gamma',type:'range',label:'gammaLabel',hint:'only_affects_the_game_window_not_your_monitor_se',min:.5,max:2.5,step:.05,fmt:fix(2)}]}]},
 {id:'audio',label:'audio',groups:[
  {h:'device',rows:[
   ...(CAN_SINK?[{k:'audioDevice',type:'device',label:'sound_card',hint:'pick_the_device_the_game_plays_on_the_list_needs',chrome:true}]:[]),
   {k:'speakerLayout',type:'seg',label:'speaker_layout',hint:'4_0_and_5_1_work_when_the_card_reports_that_many',opts:[['stereo','Stereo'],['hrtf','3d_phones'],['quad','4.0'],['surround51','5.1']]},
   {k:'sampleRate',type:'select',label:'sample_rate',hint:'change_only_if_you_hear_crackling_or_sound_plays',opts:[['auto','sampleRateAuto'],['44100','44,100 Hz'],['48000','48,000 Hz']]},
   {k:'audioLatency',type:'seg',label:'audio_latency',hint:'low_reacts_faster_but_may_crackle_on_weaker_hard',opts:[['low','low'],['balanced','balanced']]}]},
  {h:'volume',rows:[
   {k:'masterVolume',type:'range',label:'master_volume',hint:'above_1_0_sound_is_amplified_like_in_the_old_lau',min:0,max:2,step:.1,fmt:fix(1)},
   {k:'effectsVolume',type:'range',label:'effects_and_weapons',hint:'shots_footsteps_explosions_and_radio_calls',min:0,max:1,step:.05,fmt:pct},
   {k:'musicVolume',type:'range',label:'music',hint:'music_in_menus_and_loading_screens',min:0,max:1,step:.05,fmt:pct},
   {k:'muteInBackground',type:'check',label:'mute_in_background',hint:'when_you_switch_browser_tabs_or_minimize_the_win'}]}]},
 {id:'controls',label:'controls',groups:[
  {h:'mouse',rows:[
   {k:'mouseSensitivity',type:'range',label:'mouse_sensitivity',hint:'the_mousesensitivity_value_from_user_ini',min:.5,max:10,step:.1,fmt:fix(1)},
   {k:'invertMouse',type:'check',label:'invert_y_axis',hint:'moving_the_mouse_up_looks_down'},
   {k:'rawMouse',type:'check',label:'raw_mouse_input',hint:'skips_system_mouse_acceleration_so_aim_is_more_p',chrome:true},
   {k:'lockKeys',type:'check',label:'lock_browser_shortcuts',hint:'in_fullscreen_ctrl_w_ctrl_t_and_similar_shortcut',chrome:true}]}]},
 {id:'game',label:'game_network',groups:[
  {h:'launcherH',rows:[
   {k:'serverRefresh',type:'select',label:'refresh_server_list',hint:'how_often_the_launcher_fetches_a_new_list_of_ser',opts:[['1','every_minute'],['2','every_2_minutes'],['5','every_5_minutes'],['manual','manual_only']]},
   {k:'fpsBar',type:'check',label:'fpsBarLabel',hint:'fpsBarHint'}]},
  {h:'network',rows:[
   {k:'networkSpeed',type:'seg',label:'network_speed',hint:'high_sends_more_updates_per_second_pick_it_on_a_',opts:[['standard','Standard'],['high','high']],note:v=>'ConfiguredInternetSpeed='+(v==='high'?20000:10000)}]}]},
 {id:'ini',label:'ini_files'},{id:'files',label:'game_files'}];
const ROW_BY_KEY={};
function i18nEl(tag,cls,key){const e=el(tag,cls,t(key));e.dataset.i18n=key;return e;}
function buildSettings(){const nav=$('#settingsNav'),panels=$('#settingsPanels');
 for(const tab of SETTINGS_TABS){const b=i18nEl('button','btn',tab.label);b.type='button';b.setAttribute('role','tab');b.dataset.tab=tab.id;b.onclick=()=>showSettingsTab(tab.id);nav.appendChild(b);
  if(!tab.groups)continue;const panel=el('div','settings-panel hidden');panel.id='setPanel-'+tab.id;panel.setAttribute('role','tabpanel');
  for(const g of tab.groups){panel.appendChild(i18nEl('h3','set-h',g.h));const box=el('div','set-group');
   for(const r of g.rows){ROW_BY_KEY[r.k]=r;const row=el('div','srow-set');row.dataset.key=r.k;const text=el('div','set-text'),title=el('div','set-title');
    const lab=i18nEl(r.type==='select'||r.type==='range'||r.type==='device'?'label':'span','set-label',r.label);if(lab.tagName==='LABEL')lab.htmlFor=r.k;title.appendChild(lab);
    if(r.chrome)title.appendChild(i18nEl('span','tag tag-chrome','chrome_and_edge'));text.append(title,i18nEl('span','set-hint',r.hint));
    const c=el('div','set-control');
    if(r.type==='select'||r.type==='device'){const s=el('select','input');s.id=r.k;for(const [v,l] of r.opts||[['','system_default']]){const o=i18nEl('option','',l);o.value=v;s.appendChild(o);}c.appendChild(s);
     if(r.type==='device'){const sub=el('div','set-sub');const det=el('span','mono');det.id='audioDetected';const test=i18nEl('button','btn btn-outline','test_sound');test.type='button';test.id='audioTest';
      const allow=i18nEl('button','btn btn-outline hidden','showDevices');allow.type='button';allow.id='audioAllow';sub.append(det,allow,test);c.appendChild(sub);}}
    else if(r.type==='seg'){const s=el('div','seg seg-wide');s.id=r.k;s.setAttribute('role','group');s.setAttribute('aria-label',t(r.label));
     for(const [v,l] of r.opts){const o=i18nEl('button','btn',l);o.type='button';o.dataset.v=v;o.setAttribute('aria-pressed','false');o.onclick=()=>{setField(r.k,v);};s.appendChild(o);}c.appendChild(s);
     if(r.note){const n=el('p','set-note');n.id=r.k+'Note';c.appendChild(n);}}
    else if(r.type==='range'){const w=el('div','range'),i=el('input');i.type='range';i.id=r.k;i.min=r.min;i.max=r.max;i.step=r.step;const v=el('span','mono');v.id=r.k+'Value';i.oninput=()=>{v.textContent=r.fmt(i.value);};w.append(i,v);c.appendChild(w);}
    else if(r.type==='check'){const l=el('label','check'),i=el('input'),s=el('span');i.type='checkbox';i.id=r.k;i.setAttribute('aria-label',t(r.label));i.onchange=()=>{s.textContent=t(i.checked?'on':'off');};l.append(i,s);c.appendChild(l);}
    else if(r.type==='info'){const v=el('span','set-value');v.id=r.k;c.appendChild(v);}
    row.append(text,c);box.appendChild(row);}
   panel.appendChild(box);}
  panels.insertBefore(panel,$('#setPanel-ini'));}
 if(CAN_SINK){$('#audioDevice').onchange=()=>probeAudioDevice();$('#audioTest').onclick=testSound;$('#audioAllow').onclick=allowDeviceList;}}
function getField(k){const e=$('#'+k),r=ROW_BY_KEY[k];if(!e)return DEFAULTS[k];if(r.type==='seg')return e.querySelector('[aria-pressed="true"]')?.dataset.v??DEFAULTS[k];
 if(r.type==='check')return e.checked;if(r.type==='range')return Number(e.value);return e.value;}
function setField(k,v){const e=$('#'+k),r=ROW_BY_KEY[k];if(!e||!r)return;
 if(r.type==='seg'){const btns=[...e.querySelectorAll('button')];if(!btns.some(b=>b.dataset.v===v&&!b.disabled))v=DEFAULTS[k];btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));if(r.note)$('#'+k+'Note').textContent=r.note(v);}
 else if(r.type==='check'){e.checked=!!v;e.onchange();}
 else if(r.type==='range'){e.value=v;e.oninput();}
 else if(r.type==='select'||r.type==='device'){if(![...e.options].some(o=>o.value===String(v)))v=r.type==='device'?'':DEFAULTS[k];e.value=String(v);}}
const FIELD_KEYS=Object.keys(DEFAULTS);
let settingsTab='video';
function showSettingsTab(id){settingsTab=id;$$('#settingsNav [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===id)));
 $$('#settingsPanels .settings-panel').forEach(p=>p.classList.toggle('hidden',p.id!=='setPanel-'+id));if(id==='files')renderGameFiles();}

let iniDraft={},iniTab='ArmyOps.ini';
function localSettings(){return {...DEFAULTS,...(me?.settings||JSON.parse(localStorage.getItem('aaSettings')||'{}'))};}
async function loadSettingsForm(){const s=localSettings();for(const k of FIELD_KEYS)setField(k,s[k]);iniDraft={...(s.ini||{})};iniTab=null;showIni('ArmyOps.ini');$('#settingsError').textContent='';
 $('#iniSyncNote').textContent=t('iniSync',{name:me?.username||''});$('#iniSyncState').textContent=me?t('iniSaved'):'';
 $('#renderer').replaceChildren('WebGL2',...(gpuName?[el('small','',gpuName)]:[]));showSettingsTab(settingsTab);
 if(CAN_SINK){await listAudioDevices(s.audioDevice);probeAudioDevice();}else probeAudioDevice();}
function showIni(name){if(iniTab)iniDraft[iniTab]=$('#iniText').value;iniTab=name;$('#iniText').value=iniDraft[name]||'';$('#iniLabel').textContent=t('iniContents',{f:name});
 $$('.ini-tabs [data-ini]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ini===name)));}
$$('.ini-tabs [data-ini]').forEach(b=>b.onclick=()=>showIni(b.dataset.ini));
$('#iniImport').onclick=()=>$('#iniFile').click();
$('#iniFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)$('#iniText').value=await f.text();};
$('#iniExport').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#iniText').value],{type:'text/plain'}));a.download=iniTab;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('#iniDefault').onclick=async()=>{const r=await fetch(iniTab==='ArmyOps.ini'?'/Default.ini':'/User.ini');if(r.ok)$('#iniText').value=await r.text();else $('#settingsError').textContent=t('iniMissing',{f:iniTab});};
$('#iniClear').onclick=()=>{$('#iniText').value='';};
$('#settingsReset').onclick=()=>{for(const k of FIELD_KEYS)setField(k,DEFAULTS[k]);iniDraft={};$('#iniText').value='';};
$('#settingsSave').onclick=async()=>{iniDraft[iniTab]=$('#iniText').value;const s={};for(const k of FIELD_KEYS)s[k]=getField(k);s.ini=Object.fromEntries(Object.entries(iniDraft).filter(([,v])=>v.trim()));
 try{if(me){await api('settings',s);await refreshMe();}else localStorage.setItem('aaSettings',JSON.stringify(s));applyLiveSettings();closeAll();}catch(err){$('#settingsError').textContent=err.message;}};

// Sound card (owner request, README section 6): AudioContext.setSinkId in Chrome and Edge. Device names need a one-time
// permission; the speaker layout offers only as many channels as the chosen device reports (destination.maxChannelCount).
let audioProbe=null;
async function listAudioDevices(want){const sel=$('#audioDevice');let devs=[];try{devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default');}catch{}
 const named=devs.filter(d=>d.label);sel.replaceChildren(Object.assign(i18nEl('option','','system_default'),{value:''}));
 for(const d of named)sel.appendChild(Object.assign(el('option','',d.label),{value:d.deviceId}));
 $('#audioAllow').classList.toggle('hidden',named.length>0||!navigator.mediaDevices);setField('audioDevice',want??sel.value);}
async function allowDeviceList(){try{if(navigator.mediaDevices.selectAudioOutput){const d=await navigator.mediaDevices.selectAudioOutput();await listAudioDevices(d.deviceId);}
 else{const st=await navigator.mediaDevices.getUserMedia({audio:true});st.getTracks().forEach(x=>x.stop());await listAudioDevices(getField('audioDevice'));}probeAudioDevice();}catch{}}
function audioOptions(){const rate=getField('sampleRate');return {latencyHint:getField('audioLatency')==='low'?'interactive':'balanced',...(rate!=='auto'?{sampleRate:Number(rate)}:{})};}
async function openAudio(){const ctx=new AudioContext(audioOptions());const id=CAN_SINK?getField('audioDevice'):'';if(id)await ctx.setSinkId(id);return ctx;}
async function probeAudioDevice(){let ch=2,rate=0;try{audioProbe?.close();audioProbe=await openAudio();ch=audioProbe.destination.maxChannelCount||2;rate=audioProbe.sampleRate;}catch{}
 audioInfo={channels:ch,rate};if($('#audioDetected'))$('#audioDetected').textContent=rate?t('detectedAudio',{c:ch,r:nf(rate)}):'';
 const seg=$('#speakerLayout');for(const b of seg.querySelectorAll('button'))b.disabled=(b.dataset.v==='quad'&&ch<4)||(b.dataset.v==='surround51'&&ch<6);
 setField('speakerLayout',getField('speakerLayout'));
 const autoOpt=$('#sampleRate option[value="auto"]');if(autoOpt&&rate)autoOpt.textContent=t('sampleRateAutoN',{r:nf(rate)});}
let audioInfo={channels:0,rate:0};
async function testSound(){try{const ctx=await openAudio();const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=660;g.gain.value=0.15*getField('masterVolume')*getField('effectsVolume');
 o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.35);o.onended=()=>ctx.close();}catch(err){$('#settingsError').textContent=err.message;}}

// Game files tab: real status of this browser and the account server.
let gpuName='';
(async()=>{try{const gl=document.createElement('canvas').getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');gpuName=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';}catch{}
 // "ANGLE (Vendor, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)" -> "Apple M2 Pro"
 const m=/^ANGLE \((?:[^,]*), (.*?)(?:, [^,]*)?\)$/.exec(gpuName);if(m)gpuName=m[1].replace(/^ANGLE \w+ Renderer: /,'').replace(/ Direct3D.*$/,'').replace(/ \(0x[0-9A-Fa-f]+\)/,'');
 if(!gpuName&&navigator.gpu)try{const a=await navigator.gpu.requestAdapter();gpuName=a?.info?.description||a?.info?.vendor||'';}catch{}})();
function browserName(){const b=navigator.userAgentData?.brands?.find(x=>!/Not.?A.?Brand|Chromium/i.test(x.brand))||navigator.userAgentData?.brands?.find(x=>/Chromium/.test(x.brand));
 if(b)return b.brand.replace('Google ','')+' '+b.version;const m=/(Firefox|Version)\/(\d+)/.exec(navigator.userAgent);return m?(m[1]==='Version'?'Safari':m[1])+' '+m[2]:navigator.userAgent.slice(0,40);}
async function diagnostics(){const t0=performance.now();let server=false;try{await fetch('/api/servers',{cache:'no-store'});server=true;}catch{}const ping=Math.round(performance.now()-t0);
 const est=await navigator.storage?.estimate?.().catch(()=>null);const persisted=await navigator.storage?.persisted?.().catch(()=>false);
 return {launcher:LAUNCHER_VERSION,browser:browserName(),userAgent:navigator.userAgent,gpu:gpuName,renderer:'WebGL2',webgpu:!!navigator.gpu,crossOriginIsolated,
  audio:audioInfo,setSinkId:CAN_SINK,keyboardLock:CAN_KB_LOCK,server,ping,lastStartBytes:Number(localStorage.getItem('aaLoadBytes'))||0,
  storageUsed:est?.usage??null,storageQuota:est?.quota??null,persisted:!!persisted,display:window.screen.width+'x'+window.screen.height+'@'+devicePixelRatio};}
let lastDiag=null;
async function renderGameFiles(){const d=lastDiag=await diagnostics();const box=$('#statusTiles');
 const tile=(label,v,s,ok)=>{const x=el('div','tile');x.append(i18nEl('span','label',label),el('span','v',v),el('span','s'+(ok?' ok':''),s||''));return x;};
 const devLabel=CAN_SINK&&getField('audioDevice')?$('#audioDevice').selectedOptions[0]?.textContent:t('system_default');
 const allFeatures=CAN_SINK&&CAN_KB_LOCK;
 box.replaceChildren(
  tile('game',"America's Army 2.8.5",d.lastStartBytes?t('lastStart',{n:mb(d.lastStartBytes)}):t('filesOnDemand'),!!d.lastStartBytes),
  tile('account_server',t(d.server?'online':'offline'),d.server?d.ping+' ms':'',d.server),
  tile('launcher_version',LAUNCHER_VERSION,''),
  tile('graphics_engine','WebGL2',d.gpu),
  tile('audio',devLabel,d.audio.rate?t('channelsRate',{c:d.audio.channels,r:nf(d.audio.rate)}):''),
  tile('browser',d.browser,t(allFeatures?'all_features_available':'someFeaturesChrome'),allFeatures));
 if(d.storageQuota){const p=Math.max(1,Math.round(100*d.storageUsed/d.storageQuota));$('#storageBar').style.width=p+'%';$('#storageText').textContent=t('storageOf',{u:mb(d.storageUsed)+' MB',q:nf(d.storageQuota/1073741824,1)+' GB'});}
 const ps=$('#persistStorage');ps.checked=d.persisted;ps.disabled=d.persisted||!navigator.storage?.persist;$('#persistState').textContent=t(d.persisted?'on':'off');}
$('#persistStorage').onchange=async e=>{const ok=await navigator.storage.persist().catch(()=>false);e.target.checked=ok;e.target.disabled=ok;$('#persistState').textContent=t(ok?'on':'off');};
$('#deleteFiles').onclick=async()=>{try{for(const k of await caches.keys())await caches.delete(k);}catch{}
 try{const root=await navigator.storage.getDirectory();for await (const name of root.keys())await root.removeEntry(name,{recursive:true});}catch{}
 localStorage.removeItem('aaLoadBytes');$('#deleteFiles').textContent=t('deleted');setTimeout(()=>{$('#deleteFiles').textContent=t('delete_game_files');},2500);renderGameFiles();};
$('#copyDiag').onclick=async()=>{const d=lastDiag||await diagnostics();try{await navigator.clipboard.writeText(JSON.stringify(d,null,1));$('#copyDiag').textContent=t('copied');}catch{$('#copyDiag').textContent=t('copyFailed');}
 setTimeout(()=>{$('#copyDiag').textContent=t('copy_data');},2500);};

// Settings that act in the launcher itself: picture filters on the game window, FPS in the bar, server list refresh.
function applyLiveSettings(){const s=localSettings();const g=1/Number(s.gamma||1);for(const id of ['gammaR','gammaG','gammaB'])$('#'+id).setAttribute('exponent',String(g));
 $('#game').style.setProperty('--game-filter',`brightness(${s.brightness}) contrast(${s.contrast})${s.gamma!=1?' url(#gammaFilter)':''}`);
 clearInterval(serverTimer);serverTimer=0;if(s.serverRefresh!=='manual')serverTimer=setInterval(()=>{if(!gameRunning)refreshServers();},Number(s.serverRefresh||1)*60000);}
let serverTimer=0;

// Ini files handed to the game. The player's own ArmyOps.ini/User.ini (or the originals) are the base; options from the
// other tabs are written into their keys, and keys added by hand stay. "From ArmyOps.ini" leaves the resolution alone.
const TEXTURE_LEVEL={high:null,medium:'Lower',low:'Low'};
function setIniKey(text,section,key,value){const re=new RegExp('^'+key+'=.*$','m');if(re.test(text))return text.replace(re,key+'='+value);
 const head=new RegExp('^\\['+section.replace(/\./g,'\\.')+'\\]\\s*$','m');return head.test(text)?text.replace(head,'$&\n'+key+'='+value):text.replace(/\s*$/,'\n\n['+section+']\n'+key+'='+value+'\n');}
// The launcher signs the player in on our account service; the original game then continues through its own LAN PLAY
// path (americasarmy.com login servers no longer exist). [AGP.HumanController] gets the player's name so the original
// pre-login page shows it and the profile file becomes save\<name>.dat; no password and no auto-login are stored.
function lanUserIni(text,name){const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');text=re.test(text)?text.replace(re,k+'='+v):text.replace(/^\[AGP\.HumanController\]\s*$/m,'$&\n'+k+'='+v);};
 set('sSavedUserName',name);set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');return text;}
const fetchText=async u=>{try{const r=await fetch(u);return r.ok?await r.text():null;}catch{return null;}};
async function iniOverrides(s){const out={},D=DEFAULTS;
 // User.ini: player name, mouse and network options.
 const userChanged=s.mouseSensitivity!=D.mouseSensitivity||s.invertMouse!==D.invertMouse||s.networkSpeed!==D.networkSpeed;
 let user=s.ini?.['User.ini']||((me||userChanged)?await fetchText('/User.ini'):null);
 if(user!=null){if(me)user=lanUserIni(user,me.username);
  if(s.mouseSensitivity!=D.mouseSensitivity)user=setIniKey(user,'Engine.PlayerInput','MouseSensitivity',Number(s.mouseSensitivity).toFixed(6));
  if(s.invertMouse!==D.invertMouse)user=setIniKey(user,'Engine.PlayerInput','bInvertMouse',s.invertMouse?'True':'False');
  if(s.networkSpeed!==D.networkSpeed)user=setIniKey(user,'Engine.Player','ConfiguredInternetSpeed',s.networkSpeed==='high'?'20000':'10000');
  out['User.ini']=user;}
 // ArmyOps.ini: resolution, textures, volumes.
 const res=s.resolution||D.resolution,level=TEXTURE_LEVEL[s.textureQuality||'high'];
 const vol=s.masterVolume!=D.masterVolume||s.effectsVolume!=D.effectsVolume||s.musicVolume!=D.musicVolume;
 const armyChanged=(res!=='ini'&&res!==D.resolution)||level||vol||s.speakerLayout==='hrtf';
 if(!s.ini?.['ArmyOps.ini']&&!armyChanged)return out;
 let text=s.ini?.['ArmyOps.ini']||await fetchText('/Default.ini');if(text==null)return out;
 if(res!=='ini'&&res!==D.resolution){const [w,h]=res.split('x');
  for(const key of ['WindowedViewportX','FullscreenViewportX','MenuViewportX'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+w);
  for(const key of ['WindowedViewportY','FullscreenViewportY','MenuViewportY'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+h);}
 if(level)text=text.replace(/^(TextureDetail(?!Lightmap)\w*)=.*$/mg,'$1='+level);
 if(vol){text=setIniKey(text,'ALAudio.ALAudioSubsystem','SoundVolume',(s.masterVolume*s.effectsVolume).toFixed(6));text=setIniKey(text,'ALAudio.ALAudioSubsystem','MusicVolume',(s.masterVolume*s.musicVolume).toFixed(6));}
 if(s.speakerLayout==='hrtf')text=setIniKey(text,'ALAudio.ALAudioSubsystem','Use3DSound','True');
 out['ArmyOps.ini']=text;return out;}

// Play flow
$('#playOnline').onclick=()=>{if(!me){afterAuth='play';return open('auth');}refreshServers();open('play');};
$('#playBack').onclick=closeAll;
let worker=null,gameRunning=false,gameSize={width:1024,height:768},enterCount=0;
$('#playGo').onclick=async()=>{const srv=servers.find(x=>x.id===selectedServer);if(!srv||srv.demo||srv.players>=srv.maxPlayers)return;
 if(srv.password&&!$('#srvPassword').value){$('#sdStatus').textContent=t('enterPassword');$('#sdStatus').className='detail-status bad';$('#srvPassword').focus();return;}const s={...DEFAULTS,...localSettings()};
 if(!crossOriginIsolated){$('#sdStatus').textContent=t('noIsolation');$('#sdStatus').className='detail-status bad';return;}
 running=true;$('#playGo').disabled=true;
 if(s.displayMode==='fullscreen')$('#game').requestFullscreen?.().catch(()=>{});
 startDownload(srv);
 const ini=await iniOverrides(s);if(!running)return;
 const sens=Number(/^MenuMouseSens=([0-9.]+)/m.exec(ini['User.ini']||'')?.[1]);if(sens>0)menuMouseSens=sens;
 const offscreen=screen.transferControlToOffscreen();
 worker=new Worker(new URL('../gpu-init-worker.mjs',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{
  if(data.status==='LOG'){(window.aaLog||=[]).push(data.line);if(window.aaLog.length>2000)window.aaLog.shift();if(/^AAPreLoginPage\.Opened\(\)/.test(data.line))lanPlay();return;}
  if(data.status==='FILES'){dl.bytes=data.bytes;dl.file=data.name;dl.samples.push([performance.now(),data.bytes]);if(!gameRunning)renderDownload();return;}
  if(data.status==='EXEC'){(window.aaExec||=[]).push(data);return;}
  if(data.status==='RUNNING'){$('#progressText').textContent=t('startingEngine');return;}
  if(data.status==='SIZE'){gameSize={width:data.width,height:data.height};$('#screen').style.aspectRatio=data.width+'/'+data.height;showGame();return;}
  if(data.status==='LIVE'){if(!gameRunning)showGame();if(dl.bytes)localStorage.setItem('aaLoadBytes',String(dl.bytes));setGameStatus(data.ticksPerSecond);return;}
  if(data.status==='LIVE_STOPPED'||data.status==='FAIL'){const msg=t('stopped')+': '+String(data.error||'');$('#gameStatus').classList.add('stopped');$('#gameStatus').textContent=msg.slice(0,120);
   stopDownloadTimer();$('#progressText').textContent=t('stopped');$('#progressDetail').textContent=msg.slice(0,300);$('#progressDetail').classList.remove('hidden');}
 };
 // Development only: launcher.html?map=Urban_Assault?listen starts straight on a map instead of the original menu.
 const devMap=new URLSearchParams(location.search).get('map')||'';
 worker.postMessage({canvas:offscreen,live:true,map:devMap,ini,fpsLimit:s.fpsLimit==='auto'?0:Number(s.fpsLimit)},[offscreen]);
 presence('game');};

// Download panel (design 06). Files are fetched the first time the engine opens them, so the total is unknown up front:
// the bar is determinate only when the previous successful start recorded its size (localStorage aaLoadBytes).
const dl={bytes:0,file:'',samples:[],expected:0,timer:0};
const nf=(v,d=0)=>new Intl.NumberFormat(lang==='pl'?'pl-PL':'en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
const mb=b=>{const m=b/1048576;return nf(m,m<100?1:0);};
function startDownload(srv){Object.assign(dl,{bytes:0,file:'',samples:[[performance.now(),0]],expected:Number(localStorage.getItem('aaLoadBytes'))||0});
 closeAll();$('#home').classList.add('hidden');$('#download').classList.remove('hidden');
 $('#dlServer').textContent=srv.name+' · '+srv.map;$('#progressText').textContent=t('downloading_game_files');
 $('#progressDetail').classList.add('hidden');$('#progressTrack').classList.toggle('indeterminate',!dl.expected);
 stopDownloadTimer();dl.timer=setInterval(renderDownload,500);renderDownload();$('#dlCancel').focus();}
function stopDownloadTimer(){clearInterval(dl.timer);dl.timer=0;}
function renderDownload(){const now=performance.now();while(dl.samples.length>2&&now-dl.samples[1][0]>3000)dl.samples.shift();
 const [t0,b0]=dl.samples[0],span=(now-t0)/1000,speed=span>0.4?(dl.bytes-b0)/span:0;
 const track=$('#progressTrack');
 if(dl.expected){const pct=Math.min(99,Math.floor(dl.bytes/dl.expected*100));$('#dlPct').textContent=pct+'%';$('#progressBar').style.width=pct+'%';track.setAttribute('aria-valuenow',String(pct));
  $('#dlBytes').textContent=mb(dl.bytes)+' / '+mb(Math.max(dl.expected,dl.bytes))+' MB';
  const left=Math.max(0,dl.expected-dl.bytes);$('#dlLeft').textContent=speed>1024&&left?t('about')+Math.max(1,Math.round(left/speed))+' s':'-';}
 else{$('#dlPct').textContent='';track.removeAttribute('aria-valuenow');$('#dlBytes').textContent=mb(dl.bytes)+' MB';$('#dlLeft').textContent=t('firstStart');}
 $('#dlSpeed').textContent=nf(speed/1048576,1)+' MB/s';
 $('#dlFile').textContent=dl.file?String(dl.file).replace(/^(\.\.?\/)+/,'').replace(/^.*?\b(Maps|System|Textures|StaticMeshes|Sounds|Music|Animations|Karma|Help)\//i,'$1/'):'';}
// Cancel: stop the worker and go back to the server browser. The canvas was handed to the worker, so it is replaced.
$('#dlCancel').onclick=()=>{stopDownloadTimer();if(worker){worker.terminate();worker=null;}running=false;lanPlayed=false;enterCount=0;
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 const fresh=screen.cloneNode(false);screen.replaceWith(fresh);bindScreen(fresh);
 $('#download').classList.add('hidden');$('#home').classList.remove('hidden');presence('launcher');open('play');refreshServers();};
// The player is already signed in by the launcher, so the original pre-login page continues through its own LAN PLAY
// button. The menu cursor follows mouse deltas: push it into the top-left corner (it clamps there), then move it onto
// the button (AAPreLoginPage LAN PLAY at 709,341 in the 1024x768 menu) and click in separate frames.
let lanPlayed=false,menuMouseSens=1.25;const LAN_PLAY={x:709,y:341};
async function lanPlay(){if(lanPlayed||!worker)return;lanPlayed=true;const wait=ms=>new Promise(r=>setTimeout(r,ms));
 await wait(1500);send({kind:'move',dx:-4000,dy:-4000,x:0,y:0});await wait(300);
 // The menu cursor moves by delta*MenuMouseSens (User.ini, default 1.25).
 send({kind:'move',dx:Math.round(LAN_PLAY.x/menuMouseSens),dy:Math.round(LAN_PLAY.y/menuMouseSens),x:LAN_PLAY.x,y:LAN_PLAY.y});await wait(400);
 send({kind:'button',button:0,down:true});await wait(250);send({kind:'button',button:0,down:false});}
// Game bar (design 07): "Game running · N fps", server · map, Fullscreen, Exit.
function setGameStatus(fps){const st=$('#gameStatus');st.classList.remove('stopped');st.textContent=t('ready');
 if(fps&&localSettings().fpsBar!==false){st.append(' · ');const f=document.createElement('span');f.className='fps';f.textContent=fps+' fps';st.appendChild(f);}}
function showGame(){if(gameRunning)return;gameRunning=true;closeAll();stopDownloadTimer();$('#download').classList.add('hidden');document.body.classList.add('playing');$('#home').classList.add('hidden');$('#game').classList.remove('hidden');$('#screen').focus();
 const srv=servers.find(x=>x.id===selectedServer);$('#gameServer').textContent=srv?srv.name+' · '+srv.map:'';setGameStatus(0);
 $('#gameHint').textContent=t('enterHint');}
// Console commands for development and tests: aaConsole('GETALL Pawn Location') -> result arrives in window.aaExec.
window.aaConsole=command=>{if(worker)worker.postMessage({kind:'exec',command,id:Date.now()});};
$('#exitGame').onclick=()=>{location.reload();};
// Lock browser shortcuts (Chrome and Edge): in fullscreen, Ctrl+W/Ctrl+T go to the game; holding Esc leaves fullscreen.
document.addEventListener('fullscreenchange',()=>{if(!CAN_KB_LOCK)return;if(document.fullscreenElement&&gameRunning&&localSettings().lockKeys)navigator.keyboard.lock().catch(()=>{});else navigator.keyboard.unlock();});
$('#fullscreenBtn').onclick=()=>{document.fullscreenElement?document.exitFullscreen():$('#game').requestFullscreen?.();$('#screen').focus();};

// Input to the original game window. The canvas is replaced after a cancelled start, so listeners are bound per canvas.
let screen=$('#screen');const send=m=>worker&&worker.postMessage(m);
const toGame=ev=>{const r=screen.getBoundingClientRect();return {x:(ev.clientX-r.left)*gameSize.width/r.width,y:(ev.clientY-r.top)*gameSize.height/r.height};};
// Click captures the mouse (pointer lock, raw input where the browser offers it); Esc releases it (browser rule).
function captureMouse(){if(document.pointerLockElement===screen||!screen.requestPointerLock)return;
 if(localSettings().rawMouse===false){try{screen.requestPointerLock()?.catch?.(()=>{});}catch{}return;}
 try{const r=screen.requestPointerLock({unadjustedMovement:true});if(r?.catch)r.catch(()=>{try{screen.requestPointerLock()?.catch?.(()=>{});}catch{}});}catch{try{screen.requestPointerLock();}catch{}}}
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===screen;if(locked&&enterCount>=2)$('#gameHint').textContent='';else if(!locked&&gameRunning&&enterCount>=2)$('#gameHint').innerHTML=t('mouseHint');});
function bindScreen(c){screen=c;
 c.addEventListener('keydown',ev=>{if(ev.metaKey)return;ev.preventDefault();send({kind:'key',code:ev.code,down:true,repeat:ev.repeat});
  if(ev.code==='Enter'&&!ev.repeat&&enterCount<2){enterCount++;if(enterCount>=2)$('#gameHint').innerHTML=t('mouseHint');else $('#gameHint').textContent=t('enterHint2');}});
 c.addEventListener('keyup',ev=>{ev.preventDefault();send({kind:'key',code:ev.code,down:false});});
 c.addEventListener('mousemove',ev=>{const p=toGame(ev);send({kind:'move',dx:ev.movementX,dy:ev.movementY,x:p.x,y:p.y});});
 c.addEventListener('mousedown',ev=>{c.focus();ev.preventDefault();captureMouse();send({kind:'button',button:ev.button,down:true});});
 c.addEventListener('mouseup',ev=>{ev.preventDefault();send({kind:'button',button:ev.button,down:false});});
 c.addEventListener('contextmenu',ev=>ev.preventDefault());
 c.addEventListener('wheel',ev=>{ev.preventDefault();send({kind:'wheel',delta:ev.deltaY<0?120:-120});},{passive:false});}
bindScreen(screen);

// Presence: real online count from heartbeats.
let where='launcher';function presence(w){if(w)where=w;if(me)api('presence',{where}).then(d=>{$('#onlineCount').textContent=d.online;}).catch(()=>{});}
setInterval(()=>presence(),30000);

buildSettings();applyLanguage();await refreshMe();applyLiveSettings();await refreshServers();presence();checkOAuthReturn();
