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
 if(fps){st.append(' · ');const f=document.createElement('span');f.className='fps';f.textContent=fps+' fps';st.appendChild(f);}}
function showGame(){if(gameRunning)return;gameRunning=true;closeAll();stopDownloadTimer();$('#download').classList.add('hidden');document.body.classList.add('playing');$('#home').classList.add('hidden');$('#game').classList.remove('hidden');$('#screen').focus();
 const srv=servers.find(x=>x.id===selectedServer);$('#gameServer').textContent=srv?srv.name+' · '+srv.map:'';setGameStatus(0);
 $('#gameHint').textContent=t('enterHint');}
// Console commands for development and tests: aaConsole('GETALL Pawn Location') -> result arrives in window.aaExec.
window.aaConsole=command=>{if(worker)worker.postMessage({kind:'exec',command,id:Date.now()});};
$('#exitGame').onclick=()=>{location.reload();};
$('#fullscreenBtn').onclick=()=>{document.fullscreenElement?document.exitFullscreen():$('#game').requestFullscreen?.();$('#screen').focus();};

// Input to the original game window. The canvas is replaced after a cancelled start, so listeners are bound per canvas.
let screen=$('#screen');const send=m=>worker&&worker.postMessage(m);
const toGame=ev=>{const r=screen.getBoundingClientRect();return {x:(ev.clientX-r.left)*gameSize.width/r.width,y:(ev.clientY-r.top)*gameSize.height/r.height};};
// Click captures the mouse (pointer lock, raw input where the browser offers it); Esc releases it (browser rule).
function captureMouse(){if(document.pointerLockElement===screen||!screen.requestPointerLock)return;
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
setInterval(()=>{presence();if(!gameRunning)refreshServers();},30000);

applyLanguage();await refreshMe();await refreshServers();presence();checkOAuthReturn();
