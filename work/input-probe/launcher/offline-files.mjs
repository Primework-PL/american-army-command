// Game files on phones (owner, 4 Nov: "download the files only once, like on the PC, then connect straight to the
// server"). Inside the Android app (TWA, ?app=android), the iPhone home-screen web app and any installed PWA
// (display-mode standalone) on a phone; the desktop browser is unchanged. Same flow as the desktop app's Game files
// window (desktop/ui/install.html): sign in -> install -> play.
// - "Recommended (multiplayer maps)": the maps of the official servers (/api/servers) and of the ranked pools
//   (/api/mm/state, matchmaking.py POOLS); "All maps": every game file (files.json).
// - A map's set: its preload list (preload/<Map>.json, or _start.json for maps without one) plus every page of the map
//   package (Maps/<Map>.aao), its briefings, and every other file the list touches, whole (play reads more of them). Sizes from files.json.
// - The pages go into the same OPFS page store the engine reads (page-store.mjs, aac-pages/); installed.json there pins
//   them, so they are never evicted for cache. The download runs in ../offline-files-worker.mjs (sync access handles),
//   6 range requests in flight, sizes and ETags checked; Pause / Resume, and an interrupted download (app closed)
//   resumes when the app opens again (localStorage aaOfflineJob).
// - Gate: Play / Join on a map whose files are not all here offers to download that map's set first, then joins.
// - Storage: navigator.storage.estimate() for free space, persist() asked at the first install (explained if denied).
//   iOS (WebKit, Safari 17+): home-screen web apps get the browser-app quota (up to ~60% of the disk per origin) and,
//   being a home-screen app, are the case where WebKit grants persist(); without it data can be evicted under storage
//   pressure. Quota errors stop the download, keep what fits and offer Recommended only.
// Texts: strings.json (EN/PL) + launcher/i18n/*.json, keys of*. Styles: offline-files.css.
import {detectPlatform} from './mobile-app.mjs';
export const PAGE=1<<20;
// Fallback when the server lists cannot be read: the ranked pools of matchmaking.py and the official servers' map.
export const RECOMMENDED_FALLBACK=['Urban_Assault','SFSnakePlain','Bridge','Weapons_Cache','MOUT_McKenna','HQ_Raid','JRTC_Farm','SFDockside','FLS','Mountain_Pass','Tunnel','Insurgent_Camp','Pipeline','Rummage','Radio_Tower','Pool_day'];
const JOB_KEY='aaOfflineJob';

export const pagesOf=(path,size)=>Array.from({length:Math.ceil(size/PAGE)},(_,i)=>path+'#'+i);
export function bytesOf(keys,sizes){let n=0;for(const k of keys){const i=k.lastIndexOf('#'),p=k.slice(0,i),pg=Number(k.slice(i+1));const s=sizes[p];if(s!==undefined&&pg*PAGE<s)n+=Math.min(PAGE,s-pg*PAGE);}return n;}
// The files of a map besides its preload list: Maps/<map>.aao (any case) and Briefings/<map>.txt, <map>_team<n>.txt.
export function mapFiles(map,sizes){const m=String(map).toLowerCase();return Object.keys(sizes).filter(p=>{const l=p.toLowerCase();return l==='maps/'+m+'.aao'||new RegExp('^briefings/'+m.replace(/[^a-z0-9_]/g,'')+'(_team\\d)?\\.txt$').test(l);});}
// Every page key of a map's set (list: the parsed preload json, or null).
// Every file the list touches is taken whole: the load reads some pages of a package, play reads others (sounds,
// character textures; measured on Urban Assault with only the list installed: 36 MB of S_AA2_ES2Border.uax in the first
// match, 94 MB of T_AA2_Characters.utx in the next). Recommended grows from 1.7 to 2.0 GB, and a join reads nothing.
export function mapKeys(map,list,sizes){const out=new Set(),whole=new Set();
 for(const k of list?.pages||[]){const i=k.lastIndexOf('#'),p=k.slice(0,i),pg=Number(k.slice(i+1));if(sizes[p]!==undefined&&pg*PAGE<sizes[p]){out.add(k);whole.add(p);}}
 for(const p of whole)for(const k of pagesOf(p,sizes[p]))out.add(k);
 for(const p of mapFiles(map,sizes))for(const k of pagesOf(p,sizes[p]))out.add(k);return out;}
export const allKeys=sizes=>{const out=new Set();for(const [p,s] of Object.entries(sizes))for(const k of pagesOf(p,s))out.add(k);return out;};
// Recommended maps: the ranked pools and the official servers' maps (whatever the server says), else the fallback.
export function recommendedMaps({servers=[],modes=[]}={}){const s=new Set();for(const m of modes)for(const x of m.pool||[])s.add(x);
 for(const x of servers)if(x.official&&x.mapPackage&&!x.demo)s.add(String(x.mapPackage).split('?')[0]);if(!s.size)RECOMMENDED_FALLBACK.forEach(x=>s.add(x));return [...s];}
// Where this runs: phones inside the app / home-screen web app, or ?offline=1 (tests).
export function offlineWanted({platform,mobile,search=location.search}){const q=new URLSearchParams(search);if(q.get('offline')==='0')return false;if(q.get('offline')==='1')return true;
 return !!mobile&&!!(platform?.inApp||platform?.standalone);}

export function initOfflineFiles({t,api,toast,me,platform,mobile,loc=()=>navigator.language}){
 if(!platform)try{platform=detectPlatform();}catch{platform={};}
 const enabled=offlineWanted({platform,mobile})&&typeof Worker!=='undefined'&&!!navigator.storage?.getDirectory;
 if(!enabled)return {enabled:false,gate:async()=>true,release:async()=>{},signedIn(){},open(){}};
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('offline-files.css',import.meta.url).href;document.head.appendChild(l);}
 const root=new URL('../',import.meta.url).href;
 const $=s=>panel.querySelector(s);
 const fmt=b=>{const g=b/2**30;const nf=d=>new Intl.NumberFormat(loc(),{minimumFractionDigits:d,maximumFractionDigits:d});return g>=1?nf(1).format(g)+' GB':nf(0).format(Math.ceil(b/2**20))+' MB';};
 const mapTitle=m=>String(m).replace(/_/g,' ');
 let sizes=null,lists={},recMaps=RECOMMENDED_FALLBACK.slice(),worker=null,busy=null,installed=null,lastStatus={},allBlocked=false;
 const job=()=>{try{return JSON.parse(localStorage.getItem(JOB_KEY)||'null');}catch{return null;}};
 const setJob=j=>{try{j?localStorage.setItem(JOB_KEY,JSON.stringify(j)):localStorage.removeItem(JOB_KEY);}catch{}};
 async function loadSizes(){if(sizes)return sizes;const s={...(await (await fetch(root+'files.json',{cache:'no-cache'})).json())};
  try{const r=await fetch(root+'files-extra.json',{cache:'no-cache'});if(r.ok)Object.assign(s,await r.json());}catch{}return sizes=s;}
 async function list(map){if(map in lists)return lists[map];let j=null;
  for(const name of [map,'_start']){if(!/^[A-Za-z0-9_]+$/.test(name))continue;try{const r=await fetch(root+'preload/'+name+'.json',{cache:'no-cache'});if(r.ok){j=await r.json();break;}}catch{}}return lists[map]=j;}
 async function keysFor(maps){await loadSizes();const out=new Set();for(const m of maps)for(const k of mapKeys(m,await list(m),sizes))out.add(k);return out;}
 async function choiceKeys(choice){await loadSizes();return choice==='all'?allKeys(sizes):keysFor(recMaps);}
 async function refreshRecommended(){const info={};try{info.servers=(await api('servers')).servers||[];}catch{}
  if(me())try{info.modes=(await api('mm/state')).modes||[];}catch{}recMaps=recommendedMaps(info);}

 // Worker: one command at a time; resolves with the first message of a final type.
 function ensureWorker(){if(!worker){worker=new Worker(new URL('../offline-files-worker.mjs',import.meta.url),{type:'module'});worker.onmessage=e=>onWorker(e.data);worker.onerror=e=>onWorker({type:'error',code:'worker',message:e.message||'worker'});}return worker;}
 let waiter=null;const FINAL=new Set(['status','done','paused','error','checked','removed','closed','forgotten']);
 function onWorker(m){if(m.type==='progress')paintProgress(m);if(m.type==='log')(window.aaOfflineLog||=[]).push(m.line);if(FINAL.has(m.type)&&waiter){const w=waiter;waiter=null;w(m);}}
 let suspended=false;
 function call(cmd,extra={},force=false){const run=async()=>{if(suspended&&!force)return {type:'error',code:'suspended'};await loadSizes();ensureWorker();const p=new Promise(r=>{waiter=r;});worker.postMessage({cmd,sizes,base:root,...extra});return p;};
  const p=(busy||Promise.resolve()).catch(()=>{}).then(run);busy=p;return p;}
 // Close the store handles (the engine opens the same store); the next call opens it again.
 // While the game runs nothing else opens it (suspended; the page reloads when the game ends).
 async function release(){suspended=true;if(!worker)return;if(installing)pause(true);try{await Promise.race([call('close',{},true),new Promise(r=>setTimeout(r,4000))]);}catch{}worker?.terminate();worker=null;waiter=null;busy=null;}

 // Panel (looks like desktop/ui/install.html).
 const panel=document.createElement('div');panel.id='offlineFiles';panel.className='of-overlay hidden';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','ofTitle');
 panel.innerHTML=`<section class="of-window">
 <header class="of-head"><img src="${new URL('assets/img/aao285-emblem.png',import.meta.url).href}" alt=""><div><h1 id="ofTitle" data-i18n="ofTitle"></h1><p class="of-muted" data-i18n="ofIntro"></p></div></header>
 <main class="of-main">
  <div class="of-card of-required hidden" id="ofRequired"><b data-i18n="ofRequiredTitle"></b><p class="of-muted" id="ofReqText"></p></div>
  <div class="of-card"><div class="of-label" data-i18n="ofStorage"></div><div class="of-space" id="ofSpace"></div><div class="of-faint" id="ofPersist"></div></div>
  <div class="of-card" id="ofChoices"><div class="of-label" data-i18n="ofWhat"></div>
   <label class="of-pack" data-choice="recommended"><input type="radio" name="ofChoice" value="recommended" checked><span class="of-n"><b data-i18n="ofRecommended"></b><small class="of-muted" id="ofRecMaps"></small></span><span class="of-s" id="ofRecSize"></span></label>
   <label class="of-pack" data-choice="all"><input type="radio" name="ofChoice" value="all"><span class="of-n"><b data-i18n="ofAll"></b><small class="of-muted" data-i18n="ofAllText"></small></span><span class="of-s" id="ofAllSize"></span></label></div>
  <div class="of-card" id="ofProgress"><div class="of-row"><div class="of-label of-grow" id="ofPTitle"></div><span class="of-pct" id="ofPct"></span></div>
   <div class="of-bar"><i id="ofBar"></i></div><div class="of-pline"><span class="of-faint" id="ofCur"></span><span class="of-muted" id="ofSpeed"></span></div>
   <div class="of-err" id="ofError" role="alert"></div><div class="of-faint of-hint" data-i18n="ofResumeHint"></div></div>
 </main>
 <footer class="of-foot"><button type="button" class="of-btn of-link" id="ofCheck" data-i18n="ofCheck"></button><button type="button" class="of-btn of-link" id="ofRemove" data-i18n="ofRemove"></button><span class="of-grow"></span>
  <button type="button" class="of-btn" id="ofBack" data-i18n="ofBack"></button><button type="button" class="of-btn of-primary" id="ofGo" data-i18n="ofInstall"></button></footer></section>`;
 document.body.append(panel);
 const paintTexts=()=>panel.querySelectorAll('[data-i18n]').forEach(e=>{e.textContent=t(e.dataset.i18n);});
 paintTexts();new MutationObserver(paintTexts).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const choice=()=>panel.querySelector('input[name=ofChoice]:checked')?.value||'recommended';
 panel.querySelectorAll('input[name=ofChoice]').forEach(r=>r.onchange=()=>{err('');paintIdle();paintButtons();});

 let gateStatus=null,installing=false,gateResolve=null,gateKeys=null,gateMap='',speed={t:0,b:0,v:0},wake=null;
 const setText=(id,v)=>{const e=$('#'+id);if(e)e.textContent=v;};
 // Progress of the whole set (pages already here count as done), not only of what this run downloads.
 let setBytes=0;
 function paintProgress(m){if(setBytes>=m.total)m={...m,done:m.done+setBytes-m.total,total:setBytes};const pct=m.total?Math.min(100,Math.floor(100*m.done/m.total)):100;$('#ofBar').style.width=pct+'%';setText('ofPct',pct+'%');
  setText('ofCur',t('ofProgress',{done:fmt(m.done),total:fmt(m.total)}));
  const now=performance.now();if(now-speed.t>1000){if(speed.t)speed.v=(m.done-speed.b)/((now-speed.t)/1000);speed.t=now;speed.b=m.done;}
  setText('ofSpeed',speed.v>0?t('ofSpeed',{speed:new Intl.NumberFormat(loc(),{maximumFractionDigits:1}).format(speed.v/2**20),min:String(Math.max(1,Math.ceil((m.total-m.done)/speed.v/60)))}):'');}
 function paintButtons(){const go=$('#ofGo'),j=job();
  const want=gateKeys?null:lastStatus[choice()];const complete=want&&want.missing===0;
  go.disabled=false;
  if(installing){go.textContent=t('ofPause');}
  else if(gateKeys){go.textContent=t('ofGetAndPlay');}
  else if(complete){go.textContent=t('ofDone');go.disabled=true;}
  else if(j&&j.choice===choice()&&(j.state==='paused'||j.state==='running'))go.textContent=t('ofResume');
  else if(want&&want.have)go.textContent=t('ofRepair');
  else go.textContent=t('ofInstall');
  if(choice()==='all'&&allBlocked&&!installing){go.disabled=true;}
  panel.querySelector('[data-choice=all]').classList.toggle('of-disabled',allBlocked);panel.querySelector('[data-choice=all] input').disabled=allBlocked;
  $('#ofCheck').disabled=installing;$('#ofRemove').disabled=installing;$('#ofChoices').classList.toggle('of-locked',installing||!!gateKeys);
  setText('ofBack',t(gateKeys?'ofCancel':installing?'ofHide':'ofBack'));}
 const err=(msg)=>setText('ofError',msg||'');
 async function paintStorage(){let e={};try{e=await navigator.storage.estimate();}catch{}
  const free=e.quota?Math.max(0,e.quota-(e.usage||0)):null;setText('ofSpace',free!==null?t('ofFree',{free:fmt(free)})+' · '+t('ofUsed',{used:fmt(e.usage||0)}):t('ofFreeUnknown'));
  let persisted=false;try{persisted=await navigator.storage.persisted?.();}catch{}
  setText('ofPersist',persisted?t('ofPersistOk'):(localStorage.getItem('aaOfflinePersist')==='denied'?t('ofPersistNo'):''));return {free,quota:e.quota||0};}
 async function refreshStatus(){if(document.body.classList.contains('playing'))return;
  try{for(const c of ['recommended','all']){const keys=[...await choiceKeys(c)];const m=await call('status',{keys});if(m.type!=='status')throw Object.assign(Error(m.message||m.code),{code:m.code});
    installed=m.installed;lastStatus[c]={keys:keys.length,missing:m.missing,missingBytes:m.missingBytes,have:keys.length-m.missing,total:bytesOf(keys,sizes)};}
   setText('ofRecMaps',recMaps.map(mapTitle).join(', '));
   const sz=c=>{const s=lastStatus[c];return s.missing===0?t('ofInstalledTag'):s.have?t('ofLeft',{size:fmt(s.missingBytes)}):fmt(s.total);};
   setText('ofRecSize',sz('recommended'));setText('ofAllSize',sz('all'));
   const st=await paintStorage();
   // Does "All maps" fit? Not when the missing bytes exceed what the browser still allows (iOS: quota errors).
   allBlocked=localStorage.getItem('aaOfflineAllQuota')==='1'||(st.quota>0&&st.free!==null&&lastStatus.all.missingBytes>st.free*0.95);
   if(allBlocked&&choice()==='all')panel.querySelector('input[value=recommended]').checked=true;
   paintIdle();
  }catch(e){err(e.code==='nostore'?t('ofNoStore'):String(e.message||e));}
  paintButtons();}
 // The progress card while nothing downloads: how much of the selected set is here.
 function paintIdle(){const s=gateKeys?gateStatus:lastStatus[choice()];if(installing||!s)return;const have=s.total-s.missingBytes,pct=s.total?Math.floor(100*have/s.total):0;
  setText('ofPTitle',t(s.missing===0?'ofDone':job()?.state==='paused'&&job()?.choice===choice()?'ofPaused':'ofReady'));$('#ofBar').style.width=pct+'%';setText('ofPct',s.total?pct+'%':'');
  setText('ofCur',t('ofProgress',{done:fmt(have),total:fmt(s.total)}));setText('ofSpeed','');}
 async function askPersist(){try{if(await navigator.storage.persisted?.())return true;const ok=await navigator.storage.persist?.();localStorage.setItem('aaOfflinePersist',ok?'granted':'denied');return !!ok;}catch{return false;}}
 async function lockScreen(on){try{if(on&&!wake&&navigator.wakeLock)wake=await navigator.wakeLock.request('screen');if(!on&&wake){await wake.release();wake=null;}}catch{}}

 // Install: keys now (a map's set from the gate, or the whole choice), want = everything to keep pinned.
 async function install(c,keysNow){if(installing)return;err('');installing=true;speed={t:0,b:0,v:0};setText('ofPTitle',t('ofDownloading'));paintButtons();
  await askPersist();paintStorage();lockScreen(true);
  // A map from the gate adds its pages to what is kept; the chosen set is not started by it.
  const wantSet=keysNow?new Set(keysNow):await choiceKeys(c);for(const k of installed?.want||[])wantSet.add(k);
  const keys=keysNow?[...keysNow]:[...wantSet];const before=job();setBytes=bytesOf(keys,sizes);
  if(!keysNow)setJob({choice:c,state:'running',at:Date.now()});
  const m=await call('install',{keys,want:[...wantSet],meta:{choice:c,maps:c==='all'?'all':recMaps}});
  installing=false;lockScreen(false);
  if(keysNow){if(before?.state==='running')setJob({...before,state:'running'});}// the chosen set resumes after the game (page reload)
  else if(m.type==='done')setJob({choice:c,state:m.missing===0?'done':'paused',at:Date.now()});
  else setJob({choice:c,state:m.type==='paused'&&interrupted?'running':'paused',at:Date.now()});// paused for a game: resumes after it
  interrupted=false;
  if(m.type==='error'){
   if(m.code==='quota'){if(c==='all'){localStorage.setItem('aaOfflineAllQuota','1');err(t('ofQuotaAll'));}else err(t('ofQuota',{have:fmt((m.stats?.bytes)||0)}));}
   else if(m.code==='nostore')err(t('ofNoStore'));else err(t('ofNetwork'));}
  if(!suspended)await refreshStatus();
  if(m.type==='done')setText('ofPTitle',t('ofDone'));
  return m;}
 let interrupted=false;
 function pause(forGame){if(installing&&worker){if(forGame)interrupted=true;worker.postMessage({cmd:'pause'});}}

 $('#ofGo').onclick=async()=>{if(installing){pause();return;}
  if(gateKeys){const keys=gateKeys;const m=await install(choice(),keys);if(m.type!=='done'||!gateResolve)return;const s=await call('status',{keys:[...keys]});
   if(s.type==='status'&&s.missing===0){const r=gateResolve;closePanel();r(true);}return;}
  install(choice());};
 $('#ofBack').onclick=()=>{const r=gateResolve;if(r&&installing)pause();closePanel();r?.(false);};
 $('#ofCheck').onclick=async()=>{err('');setText('ofPTitle',t('ofChecking'));const keys=[...await choiceKeys(choice())];const m=await call('check',{keys});
  await refreshStatus();if(m.type==='checked'){setText('ofPTitle',m.missing?t('ofRepair'):t('ofDone'));err(m.missing?t('ofCheckMissing',{size:fmt(m.missingBytes)}):'');if(!m.missing)setText('ofCur',t('ofCheckOk'));}else err(t('ofNetwork'));};
 $('#ofRemove').onclick=async()=>{if(!confirm(t('ofRemoveConfirm')))return;await call('remove');setJob(null);localStorage.removeItem('aaOfflineAllQuota');installed=null;worker?.terminate();worker=null;waiter=null;busy=null;await refreshStatus();toast?.(t('ofRemoved'));};

 function openPanel(){suspended=false;panel.classList.remove('hidden');document.body.classList.add('of-open');refreshRecommended().finally(refreshStatus);}
 function closePanel(){panel.classList.add('hidden');document.body.classList.remove('of-open');gateResolve=null;gateKeys=null;gateStatus=null;$('#ofRequired').classList.add('hidden');paintButtons();}

 // Gate for Play / Join: true when the map's files are all here (or after downloading them from here).
 async function gate(srv){const map=String(srv?.mapPackage||'').split('?')[0]||'_start';suspended=false;
  if(installing){pause(true);await busy?.catch(()=>{});}
  const keys=await keysFor([map]);let m;try{m=await call('status',{keys:[...keys]});}catch{m=null;}
  if(!m||m.type!=='status'){await release();return true;}// no store here: the game streams as before
  if(m.missing===0){await release();return true;}
  return new Promise(resolve=>{gateResolve=v=>{if(v)release().then(()=>resolve(true));else resolve(false);};gateKeys=keys;gateMap=map;gateStatus={total:bytesOf(keys,sizes),missingBytes:m.missingBytes,missing:m.missing};
   $('#ofRequired').classList.remove('hidden');setText('ofReqText',t('ofNeedMap',{map:mapTitle(map),size:fmt(m.missingBytes)}));openPanel();});}

 // Menu entry (account menu) and the first screen after sign-in.
 {const g=document.querySelectorAll('#userMenu .menu-group')[1];if(g){const b=document.createElement('button');b.type='button';b.className='menu-item';b.setAttribute('role','menuitem');b.id='offlineMenuItem';
   b.innerHTML='<svg class="mi-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg><span data-i18n="ofTitle"></span>';
   b.querySelector('span').textContent=t('ofTitle');b.onclick=()=>{document.querySelector('#userMenu')?.classList.add('hidden');openPanel();};g.prepend(b);}}
 let shown=false;
 async function signedIn(on){if(!on||shown)return;shown=true;if(job()?.state==='running')return autoResume();try{if(sessionStorage.getItem('aaOfflineShown'))return;}catch{}
  const j=job();if(j?.state==='running')return autoResume();if(j?.state==='done')return;try{sessionStorage.setItem('aaOfflineShown','1');}catch{}openPanel();}
 // Resume a download the app was closed during (not one the player paused), once the page is up and no game runs.
 let resumed=false;
 function autoResume(){const j=job();if(resumed||j?.state!=='running'||installing||document.body.classList.contains('playing')||!me())return;
  resumed=true;const c=j.choice==='all'?'all':'recommended';openPanel();panel.querySelector(`input[value=${c}]`).checked=true;setTimeout(()=>{if(!installing&&!gateKeys&&!suspended)install(c);},800);}
 setTimeout(autoResume,2500);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&installing)lockScreen(true);});
 window.aaOffline={open:openPanel,status:refreshStatus,install,pause,release,job,keysFor,last:()=>lastStatus};
 return {enabled:true,gate,release,signedIn,open:openPanel};}
