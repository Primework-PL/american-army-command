// Ranked matchmaking in the launcher (matchmaking.py on the server, docs/COMPETITIVE-PLAN.md).
// - Ranked page (#/ranked, hub menu "Ranked"): mode cards 1v1 / 4v4 / 5v5 with the player's level badge and Elo, Find
//   match, the queue timer, the party panel (invite friends, invitations), level scale, recent ranked matches.
// - Match found window over everything: big ACCEPT, 30 s countdown ring, one dot per player (accepted ones lit), and a
//   the owner's match music (9 Nov): match-found.mp3 ("Arabian 2 Ident", 30 s ready check) then match-veto.mp3
//   (main.mp3, looped while maps are banned and the server starts, until Connect); the launcher music ducks.
// - Lobby: both teams with level, Elo, captain; the map pool as picture tiles; the captain whose turn it is bans by
//   clicking (timer per turn, the server auto-bans when it runs out); then the server starts and Connect joins it with
//   the match password. Results: victory / defeat, score, Elo change, players.
// Texts: launcher/matchmaking-strings.json ({key: {en, pl, de, nl, cs, hr, es, fr}}), checked by test-matchmaking-ui.mjs.
// launcher.js passes its helpers in initMatchmaking(); styles in matchmaking.css.
export const MM_LANGS=['en','pl','de','nl','cs','hr','es','fr'];
const MAP_TITLES={Urban_Assault:'Urban Assault',SFSnakePlain:'SF Snake Plain',Tunnel:'Collapsed Tunnel',Insurgent_Camp:'Insurgent Camp',Pipeline:'Pipeline',Rummage:'Rummage',
 Radio_Tower:'Radio Tower',Bridge:'Bridge Crossing',Weapons_Cache:'Weapons Cache',MOUT_McKenna:'MOUT McKenna',HQ_Raid:'HQ Raid',JRTC_Farm:'JRTC Farm Raid',SFDockside:'SF Dockside',
 FLS:'FLS Assault',Mountain_Pass:'Mountain Pass',Pool_day:'Pool Day',Pball:'Pball',BigRoom:'Big Room',Bunker:'Bunker',GlassKillhouse:'Glass Killhouse',Depot_Cruchot:'Depot',Capitol_Building_Maccam912:'Capitol Building',Office_Ambush_Overburned:'Office Ambush',Army_Raid:'Army Raid',Breakdown:'Breakdown',Insanity:'Insanity',Residence26P:'Residence 26P'};
export const mapTitle=m=>MAP_TITLES[m]||String(m||'').replace(/_/g,' ');
const SVG='http://www.w3.org/2000/svg';
// Level insignia (our own style): a hexagonal shield in the tier colour with the level number, a progress ring to the
// next level, chevrons from level 4 and a star at 10.
const TIERS=[[1,'#7d858e','#4b5158'],[4,'#8fae5a','#4b5a2e'],[6,'#e8bd68','#9c6d1d'],[8,'#f08a3c','#9b4614'],[10,'#f05a4f','#8f1d18']];
const tierOf=lv=>TIERS.filter(x=>lv>=x[0]).pop()||TIERS[0];
let badgeN=0;
export function levelBadge(level,size=44,progress=null,label=''){const lv=level||0;const [,hi,lo]=lv?tierOf(lv):['','#59606a','#30353b'];const id='mmb'+(++badgeN);
 const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox','0 0 48 48');s.setAttribute('width',size);s.setAttribute('height',size);s.setAttribute('class','mm-badge'+(lv?' lv'+lv:' unranked'));
 if(label){s.setAttribute('role','img');s.setAttribute('aria-label',label);}else s.setAttribute('aria-hidden','true');
 const ring=progress==null?'':`<circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="2.5"/><circle cx="24" cy="24" r="22" fill="none" stroke="${hi}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${(138.2*Math.max(0,Math.min(1,progress))).toFixed(1)} 200" transform="rotate(-90 24 24)"/>`;
 const chev=lv>=4&&lv<10?`<path d="M17 33l7 3.5 7-3.5" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="2.2" stroke-linejoin="round"/>`+(lv>=6?`<path d="M17 36.6l7 3.5 7-3.5" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2" stroke-linejoin="round"/>`:''):'';
 const star=lv===10?`<path d="m24 6.2 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#ffe08a"/>`:'';
 s.innerHTML=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>${ring}`+
  `<path d="M24 5.5 39 14v20L24 42.5 9 34V14z" fill="url(#${id})" stroke="rgba(255,255,255,.35)" stroke-width="1"/><path d="M24 8.6 36.4 15.6v16.8L24 39.4 11.6 32.4V15.6z" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`+
  chev+star+`<text x="24" y="${lv>=4&&lv<10?27.5:29}" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="${lv?17:15}" fill="${lv?'#141619':'#c3cad1'}">${lv||'?'}</text>`;
 return s;}

// Match music (owner, 9 Nov 2026): "Arabian 2 Ident ... ustaw na znalezienie meczu i daj 30 sekund na zaakceptowanie"
// -> match-found.mp3 plays once during the 30 s ready check; "main.mp3 a to bedzie muzyczka jak beda banowane mapy i prosze
// w petli" -> match-veto.mp3 loops from the map veto until Connect appears (syncMusic below). Both follow the top-bar
// speaker (attach, menu-music.mjs). The files are fetched once when the player joins a queue, so they start at once.
const MM_TRACKS={found:{src:new URL('assets/audio/match-found.mp3',import.meta.url).href,loop:false},veto:{src:new URL('assets/audio/match-veto.mp3',import.meta.url).href,loop:true}};
const trackBytes={};
const preloadTrack=k=>{if(!trackBytes[k])trackBytes[k]=fetch(MM_TRACKS[k].src).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).catch(e=>{trackBytes[k]=null;throw e;});return trackBytes[k];};
// attach (menu-music.mjs): the track's gain follows the top-bar speaker (mute / slider) and the speaker shows meanwhile
function matchMusic(kind,volume,attach){const AC=window.AudioContext||window.webkitAudioContext;if(!AC||volume<=0)return {kind,stop(){}};
 const ac=new AC();const out=ac.createGain();out.gain.value=0;out.connect(ac.destination);let src=null,stopped=false,detach=null;
 preloadTrack(kind).then(b=>ac.decodeAudioData(b.slice(0))).then(buf=>{if(stopped)return;src=ac.createBufferSource();src.buffer=buf;src.loop=MM_TRACKS[kind].loop;src.connect(out);
  const t=ac.currentTime+0.02;if(attach)detach=attach(ac,out,1.5*volume);else{out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(0.6*volume,t+0.08);}src.start(t);
  src.onended=()=>{if(!stopped&&!src.loop){stopped=true;detach?.();ac.close().catch(()=>{});}};}).catch(e=>console.warn('[mm] match music',e.message));
 return {kind,stop(){if(stopped)return;stopped=true;detach?.();const n=ac.currentTime;out.gain.cancelScheduledValues(n);out.gain.setValueAtTime(out.gain.value,n);out.gain.linearRampToValueAtTime(0,n+0.6);
  setTimeout(()=>{try{src?.stop();}catch{}ac.close().catch(()=>{});},700);}};}

export function initMatchmaking(x){
 const {el,api,toast,go,showPage,mapThumbEl,flagImg,playerLink,countryName,launchGame}=x;const me=()=>x.me?.()||null;const lang=()=>x.lang?.()||'en';const $=s=>document.querySelector(s);
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('matchmaking.css',import.meta.url).href;document.head.appendChild(l);}
 let S={};fetch(new URL('matchmaking-strings.json',import.meta.url)).then(r=>r.json()).then(d=>{S=d;paintAll();}).catch(()=>{});
 const t=(k,vars)=>{const e=S[k];let v=e?(e[lang()==='en-GB'?'en':lang()]??e.en):x.t(k,vars);if(vars)for(const [a,b] of Object.entries(vars))v=String(v).replaceAll('{'+a+'}',b);return v;};
 const nf=v=>x.nf?x.nf(v):String(v);
 const btn=(cls,text,fn)=>{const b=el('button','btn '+cls,text);b.type='button';if(fn)b.onclick=fn;return b;};
 const flag=c=>c&&/^[a-z]{2}$/.test(c)?flagImg(c,countryName?.(c)||c):null;
 const mmss=s=>{s=Math.max(0,Math.floor(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
 const levelProgress=(r,levels)=>{if(!r||r.elo==null)return null;const i=r.level-1;const lo=levels[i],hi=levels[i+1];return hi?(r.elo-lo)/(hi-lo):1;};
 const ratingBadge=(r,size,levels)=>levelBadge(r?.level,size,levelProgress(r,levels||[]),r?.level?t('mmLevelN',{n:r.level}):t('mmPlacement'));
 const eloText=r=>r?.elo!=null?nf(r.elo)+' Elo':(10-(r?.placementLeft??10))+' / 10';
 const levelText=r=>r?.level?t('mmLevelN',{n:r.level}):t('mmPlacementLeft',{n:r?.placementLeft??10});
 let st=null,pollTimer=0,onPage=false,music=null,musicFor='',setupSince=new Map(),seenLast=localStorage.getItem('aaMmSeen')||'',connecting='',inGame=false,history=null,polling=false;
 const volume=()=>{try{return x.musicVolume?.()??1;}catch{return 1;}};
 async function poll(){if(polling)return;polling=true;clearTimeout(pollTimer);
  try{if(me()){st=await api('mm/state');paintAll();}else st=null;}catch{}finally{polling=false;}
  // idle, no party, no invitation and the tab hidden: every 30 s (a visible tab polls at once); a party member's queue
  // can start without him (30 s to accept), so a party keeps 15 s
  const busy=st&&st.status!=='idle',calm=!busy&&document.hidden&&!st?.party&&!st?.invites?.length;
  pollTimer=setTimeout(poll,busy?1000:calm?30000:onPage?4000:15000);}
 async function act(path,body){try{st=await api('mm/'+path,body||{});paintAll();}catch(err){toast(err.status===429&&err.data?.penalty?t('mmCooldown',{t:mmss(err.data.penalty.until-Date.now()/1000)}):err.message);}
  clearTimeout(pollTimer);pollTimer=setTimeout(poll,600);}
 function paintAll(){if(!S.mmRanked)return;paintQueueBar();paintReady();paintLobby();paintResult();syncMusic();if(onPage)paintPage();}

 // --- Ranked page ---------------------------------------------------------------------------------------------------
 const MODE_SUB={'1v1':'mmSub1v1','4v4':'mmSub4v4','5v5':'mmSub5v5'};
 function render(){matchOpen='';onPage=true;showPage('ranked');paintPage();poll();if(me())api('mm/history/'+encodeURIComponent(me().username)).then(h=>{history=h;paintPage();}).catch(()=>{});}
 function leave(){onPage=false;matchOpen='';}
 function paintPage(){const box=$('#ranked');if(!box||box.classList.contains('hidden')){onPage=false;return;}if(!S.mmRanked||matchOpen)return;
  const head=el('div','mm-head');const ttl=el('div');ttl.append(el('p','eyebrow',t('mmCompetitive')+(st?.season?' · '+st.season.name:'')),el('h1','page-title',t('mmRanked')),el('p','lead-s',t('mmLead')));head.appendChild(ttl);
  if(!me()){box.replaceChildren(head,el('p','empty-state',t('mmSignIn')));return;}
  if(!st){box.replaceChildren(head,el('p','empty-state',t('mmLoading')));return;}
  if(st.penalty){const p=el('div','mm-penalty');p.append(el('strong','',t('mmCooldownTitle')),el('span','',t('mmCooldown',{t:mmss(st.penalty.until-st.now)})+' · '+t('mmWhy_'+st.penalty.reason)));head.appendChild(p);}
  const cards=el('div','mm-modes');
  for(const m of st.modes){const c=el('section','mm-mode mm-'+m.id);const q=st.queue?.mode===m.id;if(q)c.classList.add('searching');
   const top=el('div','mm-mode-top');const name=el('div','mm-mode-name');name.append(el('span','mm-mode-big',m.id.toUpperCase()),el('span','mm-mode-sub',t(MODE_SUB[m.id])));
   top.append(name,ratingBadge(m.rating,64,st.levels));
   const r=m.rating;const line=el('div','mm-mode-elo');line.append(el('span','mono',eloText(r)),el('span','hint',levelText(r)));
   const wl=el('div','mm-mode-wl hint',t('mmRecord',{w:r.wins,l:r.losses,d:r.draws}));
   const maps=el('div','mm-mode-maps');for(const p of m.pool.slice(0,6)){const th=mapThumbEl(mapTitle(p));th.title=mapTitle(p);maps.appendChild(th);}if(m.pool.length>6)maps.appendChild(el('span','mm-more','+'+(m.pool.length-6)));
   const info=el('div','mm-mode-info hint',t('mmFormat',{w:Math.floor(m.rounds/2)+1,r:m.rounds,m:m.timeLimit})+' · '+t('mmSearching',{n:m.searching}));
   const party=st.party?st.party.members.length:1;const tooBig=party>m.teamSize;const lead=!st.party||st.party.leader===me().username;
   let b;
   if(q){b=btn('btn-outline mm-find','',()=>act('leave'));b.append(el('span','mm-spin'),el('span','',t('mmCancel')),el('span','mono mm-timer',mmss(st.queue.waited)));}
   else{b=btn('btn-primary mm-find',t('mmFind'),()=>act('queue',{mode:m.id,platform:window.AAO_PLATFORM||'browser'}));b.disabled=st.status!=='idle'||tooBig||!lead||!!st.penalty;
    if(tooBig)b.title=t('mmPartyTooBig');else if(!lead)b.title=t('mmLeaderQueues');}
   c.append(top,line,wl,maps,info,b);cards.appendChild(c);}
  const grid=el('div','mm-grid');grid.append(partyPanel(),levelsPanel(),historyPanel());
  box.replaceChildren(head,cards,grid);}
 function partyPanel(){const p=el('section','panel mm-party');const h=el('div','panel-head');h.appendChild(el('h2','',t('mmParty')));p.appendChild(h);
  const list=el('div','mm-plist');const party=st.party;const mine=me().username;
  const members=party?party.members:[{name:mine,country:me().country,me:true}];
  for(const m of members){const row=el('div','mm-prow');const n=el('span','mm-pn');const f=flag(m.country);if(f)n.appendChild(f);n.appendChild(playerLink(m.name));if(party&&party.leader===m.name)n.appendChild(el('span','tag mm-lead',t('mmLeader')));
   row.appendChild(n);if(party&&party.leader===mine&&m.name!==mine)row.appendChild(btn('btn-ghost btn-xs',t('mmRemove'),()=>act('party/kick',{player:m.name})));list.appendChild(row);}
  for(const n of party?.invited||[])list.appendChild(el('div','mm-prow invited',t('mmInvited',{n})));
  p.appendChild(list);
  if(!party||party.leader===mine){const f=el('form','mm-invite');const i=el('input','input s');i.placeholder=t('mmInvitePh');i.maxLength=19;i.setAttribute('aria-label',t('mmInvitePh'));
   const fr=(me().friends||[]);if(fr.length){const dl=el('datalist');dl.id='mmFriends';for(const n of fr)dl.appendChild(Object.assign(el('option'),{value:n}));f.appendChild(dl);i.setAttribute('list','mmFriends');}
   f.append(i,btn('btn-outline btn-small',t('mmInvite')));f.onsubmit=e=>{e.preventDefault();const n=i.value.trim();if(n)act('party/invite',{player:n}).then(()=>toast(t('mmInviteSent',{n})));};p.appendChild(f);}
  if(party)p.appendChild(btn('btn-ghost btn-small mm-leave',t('mmLeaveParty'),()=>act('party/leave')));
  for(const inv of st.invites||[]){const r=el('div','mm-pinv');r.append(el('span','',t('mmPartyInvite',{n:inv.from,k:inv.size})),btn('btn-primary btn-small',t('mmJoin'),()=>act('party/accept',{leader:inv.from})),btn('btn-ghost btn-small',t('mmDecline'),()=>act('party/decline',{leader:inv.from})));p.appendChild(r);}
  p.appendChild(el('p','hint',t('mmPartyHint')));return p;}
 function levelsPanel(){const p=el('section','panel mm-levels');const h=el('div','panel-head');h.appendChild(el('h2','',t('mmLevels')));p.appendChild(h);
  const row=el('div','mm-lrow');st.levels.forEach((lo,i)=>{const c=el('div','mm-lcell');c.append(levelBadge(i+1,38,null,t('mmLevelN',{n:i+1})),el('span','mono',i===9?lo+'+':lo+'-'+(st.levels[i+1]-1)));row.appendChild(c);});
  p.append(row,el('p','hint',t('mmLevelsHint')));return p;}
 function historyPanel(){const p=el('section','panel mm-hist');const h=el('div','panel-head');h.appendChild(el('h2','',t('mmRecent')));p.appendChild(h);p.appendChild(historyRows(history?.matches));return p;}
 function historyRows(rows){const list=el('div','mm-hrows');if(!rows||!rows.length){list.appendChild(el('p','empty-state',t('mmNoMatches')));return list;}
  // each row opens the match's own page (owner 12 Nov 2026: "nie da sie wejsc w szczegoly pojedynku")
  for(const m of rows.slice(0,8)){const r=el('a','mm-hrow '+(m.outcome||m.status));r.href='#/matchmaking/match/'+encodeURIComponent(m.id);r.title=t('mmMOpen');const th=mapThumbEl(mapTitle(m.map));
   const w=el('div','mm-hw');w.append(el('span','mm-hmap',mapTitle(m.map)||'-'),el('span','hint',m.mode+' · '+new Date(m.at*1000).toLocaleDateString(lang()==='en'?'en-US':lang(),{day:'numeric',month:'short'})));
   const res=el('span','mm-hres',m.status==='finished'?t('mmOut_'+m.outcome):t('mmSt_'+m.status));
   const sc=el('span','mono mm-hsc',m.score?m.score.join(' : '):'-');const d=el('span','mono mm-hd '+(m.delta>0?'up':m.delta<0?'down':''),m.delta==null?'':(m.delta>0?'+':'')+m.delta);
   r.append(th,w,res,sc,d);list.appendChild(r);}return list;}

 // --- queue bar (any screen) ----------------------------------------------------------------------------------------
 function paintQueueBar(){let b=$('#mmQueueBar');const q=st?.status==='queued'?st.queue:null;
  if(!q){if(b)b.classList.add('hidden');return;}
  if(!b){b=el('div','mm-qbar');b.id='mmQueueBar';b.setAttribute('role','status');document.body.appendChild(b);}
  b.classList.remove('hidden');b.replaceChildren(el('span','mm-spin'),el('span','mm-qt',t('mmSearchingFor',{m:q.mode})),el('span','mono',mmss(q.waited)),
   ...(q.front?[el('span','tag mm-front',t('mmFront'))]:[]),btn('btn-ghost btn-small',t('mmCancel'),()=>act('leave')),btn('btn-link btn-small',t('mmOpen'),()=>go('#/ranked')));}

 // --- match found / ready check ---------------------------------------------------------------------------------------
 function stopMusic(){music?.stop();music=null;}
 // Owner, 9 Nov 2026: "gdy znajdzie juz mecz i pojawi sie connect to juz wylacz": Match found -> the found track (once,
 // 30 s), map veto and server start -> the veto track (looped), Connect / match over -> silence. The launcher music stays
 // off from Match found until the player is idle again.
 function syncMusic(){const r=st?.status==='ready'?st.ready:null,m=st?.status==='match'?st.match:null;
  const want=r?'found':(m&&!['finished','cancelled','void'].includes(m.status)&&!m.server?.ready)?'veto':'';
  if(st?.status==='queued'||r)for(const k of Object.keys(MM_TRACKS))preloadTrack(k).catch(()=>{});
  if(music&&music.kind!==want){stopMusic();musicFor='';}
  if(want&&!music){music=matchMusic(want,volume(),x.attachMusic);musicFor=want;}
  x.duckMusic?.(!!(r||m));}
 function paintReady(){let o=$('#mmReady');const r=st?.status==='ready'?st.ready:null;
  if(!r){if(o)o.classList.add('hidden');return;}
  if(!o){o=el('div','overlay mm-ready-ov');o.id='mmReady';o.setAttribute('role','alertdialog');o.setAttribute('aria-modal','true');document.body.appendChild(o);}
  o.classList.remove('hidden');
  const w=el('div','mm-ready');const ring=document.createElementNS(SVG,'svg');ring.setAttribute('viewBox','0 0 120 120');ring.setAttribute('class','mm-ring');
  const frac=Math.max(0,Math.min(1,r.left/r.seconds));ring.innerHTML=`<circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="7"/><circle class="mm-ring-bar${frac<0.3?' low':''}" cx="60" cy="60" r="54" fill="none" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(339.3*frac).toFixed(1)} 400" transform="rotate(-90 60 60)"/>`+
   `<text x="60" y="72" text-anchor="middle" class="mm-ring-n">${Math.ceil(r.left)}</text>`;
  const dots=el('div','mm-dots');r.slots.forEach(a=>dots.appendChild(el('span','mm-dot'+(a?' on':''))));
  const acc=btn('btn-primary mm-accept',r.me?t('mmAccepted'):t('mmAccept'),()=>act('accept',{id:r.id}));acc.disabled=r.me;
  const dec=btn('btn-ghost btn-small mm-decline',t('mmDecline'),()=>act('decline',{id:r.id}));dec.classList.toggle('hidden',r.me);
  w.append(el('p','eyebrow',t('mmRankedMode',{m:r.mode})),el('h2','mm-found',t('mmFound')),ring,dots,el('p','hint',t('mmAcceptedN',{a:r.accepted,n:r.total})),acc,dec,el('p','hint mm-warn',t('mmDeclineWarn')));
  o.replaceChildren(w);if(!r.me)acc.focus();}

 // --- lobby: teams, veto, server, connect ----------------------------------------------------------------------------
 function teamCol(tm,i,m){const c=el('section','mm-team mm-team'+i+(m.myTeam===i?' mine':'')+(m.status==='veto'&&m.turn===i?' turn':''));
  const h=el('div','mm-team-h');h.append(el('span','mm-team-n',t(i?'mmTeamB':'mmTeamA')),el('span','mono hint',t('mmAvg',{n:nf(tm.avg)})));c.appendChild(h);
  for(const p of tm.players){const r=el('div','mm-pl'+(p.me?' me':''));const n=el('span','mm-pn');const f=flag(p.country);if(f)n.appendChild(f);n.appendChild(el('span','',p.name));
   if(p.captain&&tm.players.length>1){const c=el('span','mm-cap','★');c.title=t('mmCaptain');c.setAttribute('aria-label',t('mmCaptain'));n.prepend(c);}
   r.append(levelBadge(p.level,30,null,p.level?t('mmLevelN',{n:p.level}):t('mmPlacement')),n,el('span','mono mm-pe',p.elo!=null?nf(p.elo):t('mmPlacementShort')));
   if(p.delta!=null)r.appendChild(el('span','mono mm-hd '+(p.delta>0?'up':'down'),(p.delta>0?'+':'')+p.delta));
   if(p.stats)r.appendChild(el('span','mono hint',(p.stats.kills??'-')+'/'+(p.stats.deaths??'-')));
   c.appendChild(r);}return c;}
 // Match chat (owner, 7 Nov): the lobby repaints every poll, so the chat box lives outside the repaint: one element per
 // match with its own log, input and "stick to the bottom" rule like the lobby chat.
 let chatBox=null,chatSeen=0;
 function chatPanel(m){if(!chatBox||chatBox.dataset.match!==m.id){chatBox=el('section','mm-chat');chatBox.dataset.match=m.id;chatSeen=0;
   const head=el('div','mm-chat-h');head.append(el('span','mm-chat-t',t('mmChat')),el('span','hint',t('mmChatHint')));
   const log=el('div','mm-chat-log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');
   const form=el('form','mm-chat-form');const inp=el('input','input');inp.maxLength=300;inp.placeholder=t('mmChatPlaceholder');inp.autocomplete='off';inp.name='text';
   const send=btn('btn-primary btn-small',t('mmSend'));send.type='submit';form.append(inp,send);
   form.onsubmit=e=>{e.preventDefault();const text=inp.value.trim();if(!text)return;inp.value='';act('chat',{match:m.id,text});inp.focus();};
   chatBox.append(head,log,form);}
  const log=chatBox.querySelector('.mm-chat-log');const list=m.chat||[];const atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<40;
  if(list.length!==log.childElementCount||(list.length&&Number(log.lastElementChild?.dataset.n)!==list[list.length-1].n)){log.replaceChildren();
   if(!list.length)log.appendChild(el('p','chat-empty',t('mmChatEmpty')));
   let prev=null;for(const c of list){const cont=prev&&prev.name===c.name&&c.at-prev.at<300;prev=c;
    const row=el('div','mm-chat-msg team'+c.team+(cont?' cont':'')+(c.name===me()?.username?' own':''));row.dataset.n=c.n;
    if(!cont){const h=el('div','msg-head');const f=flag(c.country);if(f)h.appendChild(f);h.append(el('strong','who',c.name),el('time','',new Date(c.at*1000).toLocaleTimeString(lang(),{hour:'2-digit',minute:'2-digit'})));row.appendChild(h);}
    row.appendChild(el('div','msg-body',c.text));log.appendChild(row);}
   if(atBottom||!chatSeen)log.scrollTop=log.scrollHeight;chatSeen=list.length;}
  return chatBox;}
 function regionLine(m){const r=m.region;if(!r)return null;const p=el('p','mm-where'+(r.fallback?' fallback':''));const f=flag(r.country);if(f)p.appendChild(f);
  p.appendChild(el('span','',t('mmServerWhere',{r:t('mmRegion_'+r.id)})));if(r.fallback)p.appendChild(el('span','hint',' · '+t('mmServerFallback',{r:t('mmRegion_'+r.wanted)})));return p;}
 function paintLobby(){let o=$('#mmLobby');const m=st?.status==='match'?st.match:null;
  if(!m){if(o)o.classList.add('hidden');document.body.classList.remove('mm-in-lobby');return;}
  if(!o){o=el('div','overlay overlay-wide mm-lobby-ov');o.id='mmLobby';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');document.body.appendChild(o);}
  // Owner, 9 Nov 2026: "jak juz znajdzie nam match to nie mozemy nic pisac na czacie bo gdy tylko zescrollujemy w dol to
  // wraca nas do gory": the lobby is rebuilt on every poll (1 s) and replaceChildren emptied the overlay for a moment, so
  // its scroll went back to 0, and the chat log lost its place when it was moved into the new window. Both are kept: the
  // overlay at the same offset, the chat at the bottom when it was there, else at the same offset.
  const keepTop=o.scrollTop,lg0=chatBox?.isConnected?chatBox.querySelector('.mm-chat-log'):null;
  const keepLog=lg0?{top:lg0.scrollTop,stick:lg0.scrollHeight-lg0.scrollTop-lg0.clientHeight<40}:null;
  if(x.gameRunning?.()){o.classList.add('hidden');inGame=true;return;}
  // back from the game (left, kicked, crashed): Connect works again so the player can rejoin the running match
  // (4 Nov: after the game closed, Connect stayed disabled for the rest of the match)
  if(inGame){inGame=false;connecting='';}
  o.classList.remove('hidden');document.body.classList.add('mm-in-lobby');
  const w=el('div','window mm-lobby');
  const top=el('div','mm-ltop');const tt=el('div');tt.append(el('p','eyebrow',t('mmRankedMode',{m:m.mode})+' · #'+m.id),el('h2','',m.status==='veto'?t('mmVeto'):t('mmLobby')));const where=regionLine(m);if(where)tt.appendChild(where);top.appendChild(tt);
  const status=el('div','mm-lstatus');
  if(m.status==='veto'){const mine=m.myTeam===m.turn&&m.captainOf===m.turn;status.classList.add(mine?'go':'wait');
   status.append(el('span','mono mm-tleft',String(m.turnLeft??'')),el('span','',mine?t('mmYourBan'):t('mmTeamBans',{t:t(m.turn?'mmTeamB':'mmTeamA')})));}
  else if(m.status==='starting'||m.status==='live'){const ready=m.server?.ready;status.classList.add(ready?'go':'wait');
   status.append(el('span','',ready?t('mmServerReady'):t('mmServerStarting')));}
  top.appendChild(status);w.appendChild(top);
  const body=el('div','mm-lbody');body.append(teamCol(m.teams[0],0,m));
  const mid=el('div','mm-center');
  if(m.status==='veto'){const tiles=el('div','mm-pool');const canBan=m.myTeam===m.turn&&m.captainOf===m.turn;
   for(const p of m.pool){const tile=el('button','mm-tile'+(p.banned?' banned':'')+(canBan&&!p.banned?' can':''));tile.type='button';tile.disabled=!canBan||!!p.banned;
    tile.append(mapThumbEl(mapTitle(p.map)),el('span','mm-tile-n',mapTitle(p.map)));
    if(p.status==='testing')tile.appendChild(el('span','tag mm-test',t('mmTesting')));
    if(p.banned)tile.appendChild(el('span','mm-tile-b',t(p.banned.auto?'mmAutoBanned':'mmBannedBy',{t:t(p.banned.team?'mmTeamB':'mmTeamA')})));
    else if(canBan)tile.appendChild(el('span','mm-tile-x',t('mmBan')));
    tile.onclick=()=>{tile.disabled=true;act('ban',{match:m.id,map:p.map});};tiles.appendChild(tile);}
   mid.append(tiles,el('p','hint',t('mmVetoHint',{s:m.banSeconds})));}
  else{const pick=el('div','mm-pick');const th=mapThumbEl(mapTitle(m.map));pick.append(th,el('span','eyebrow',t('mmMap')),el('span','mm-pick-n',mapTitle(m.map)),el('span','hint',t('mmFormat',{w:Math.floor(m.rounds/2)+1,r:m.rounds,m:m.timeLimit})));
   if(m.server?.stub)pick.appendChild(el('p','hint',t('mmStub')));
   // Owner, 9 Nov 2026: while the server is being set up, a spinner + message instead of a dead Connect, and the server's
   // location always (FACEIT pattern: the room says the server is being prepared and where; Connect comes when it reports ready)
   if(!(m.server?.ready&&m.server?.address)){if(!setupSince.has(m.id))setupSince.set(m.id,Date.now());
    const card=el('div','mm-setup');card.setAttribute('role','status');const sp=el('span','mm-spin');sp.setAttribute('aria-hidden','true');
    const h=el('div','mm-setup-h');h.append(sp,el('span','mm-setup-t',t('mmSetupTitle')),el('span','mono mm-setup-time',mmss((Date.now()-setupSince.get(m.id))/1000)));
    card.append(h);const where=regionLine(m);if(where)card.appendChild(where);
    card.append(el('p','hint',t('mmSetupSteps',{map:mapTitle(m.map)})),el('p','hint',t('mmStartingHint')));pick.appendChild(card);}
   else{const go2=btn('btn-primary mm-connect',t('mmConnect'),()=>connect(m));go2.disabled=connecting===m.id;pick.appendChild(go2);
    const where=regionLine(m);if(where){where.classList.add('mm-where-go');pick.appendChild(where);}
    pick.appendChild(el('p','hint',m.status==='live'?t('mmRejoinHint',{s:m.forfeitSeconds||120}):t('mmConnectHint')));}
   // cross-play: the same server for the native PC game (its own public game port)
   if(m.server?.ready&&m.server.native&&m.server.password)pick.appendChild(el('p','hint mono mm-native',t('mmNative',{a:m.server.native,p:m.server.password})));
   mid.appendChild(pick);}
  body.append(mid,teamCol(m.teams[1],1,m));w.appendChild(body);if(m.chat)w.appendChild(chatPanel(m));const focused=document.activeElement;o.replaceChildren(w);if(focused&&chatBox?.contains(focused))focused.focus({preventScroll:true});
  o.scrollTop=keepTop;const lg=chatBox?.querySelector('.mm-chat-log');if(lg&&keepLog)lg.scrollTop=keepLog.stick?lg.scrollHeight:keepLog.top;}
 function connect(m){if(!m.server?.address)return;connecting=m.id;
  // a start that never got going (game files, PAC, closed at once): Connect again after 30 s
  setTimeout(()=>{if(connecting===m.id&&!x.gameRunning?.()){connecting='';paintLobby();}},30000);
  launchGame({id:'mm:'+m.id,name:m.server.name||('AAO285.gg | Ranked '+m.mode+' #'+m.id),map:mapTitle(m.map),mapPackage:m.map,address:m.server.address,native:m.server.native||'',relay:m.server.relay||'',listen:false,official:true,joinPassword:m.server.password||''});}

 // --- results -------------------------------------------------------------------------------------------------------
 function paintResult(){let o=$('#mmResult');const m=st?.status==='idle'?st.last:null;
  if(!m||seenLast===m.id+':'+m.status){if(o)o.classList.add('hidden');return;}
  if(!o){o=el('div','overlay overlay-wide mm-result-ov');o.id='mmResult';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');document.body.appendChild(o);}
  if(x.gameRunning?.())return;
  o.classList.remove('hidden');const w=el('div','window mm-lobby mm-result');
  const fin=m.status==='finished',win=fin&&m.result.winner===m.myTeam,draw=fin&&m.result.winner==null;
  const head=el('div','mm-res-head '+(fin?(win?'win':draw?'draw':'loss'):'void'));
  head.append(el('p','eyebrow',t('mmRankedMode',{m:m.mode})+' · #'+m.id+' · '+mapTitle(m.map||'')),el('h2','mm-res-t',fin?t(win?'mmVictory':draw?'mmDraw':'mmDefeat'):t(m.status==='void'?'mmVoided':'mmCancelled')));
  if(fin){const sc=el('div','mm-res-sc mono');const a=m.result.score[m.myTeam],b=m.result.score[1-m.myTeam];sc.textContent=a+' : '+b;head.appendChild(sc);
   if(m.myDelta!=null){const d=el('div','mm-res-d mono '+(m.myDelta>0?'up':'down'),(m.myDelta>0?'+':'')+m.myDelta+' Elo');head.appendChild(d);}}
  else if(m.reason)head.appendChild(el('p','hint',m.reason));
  const body=el('div','mm-lbody');body.append(teamCol(m.teams[0],0,m),el('div','mm-center'),teamCol(m.teams[1],1,m));
  const close=btn('btn-primary',t('mmClose'),()=>{seenLast=m.id+':'+m.status;localStorage.setItem('aaMmSeen',seenLast);o.classList.add('hidden');if(onPage)render();});
  const row=el('div','mm-res-acts');row.append(close);w.append(head,body,row);o.replaceChildren(w);}

 // --- personnel jacket panel (launcher only) -------------------------------------------------------------------------
 function jacketPanel(p,side,{panel}){const sec=panel('mm-jacket',el('h2','',t('mmRanked')));const box=el('div','mm-jbox');sec.appendChild(box);side.prepend(sec);
  api('mm/history/'+encodeURIComponent(p.name)).then(h=>{const rows=el('div','mm-jmodes');
   for(const [k,r] of Object.entries(h.ratings)){const c=el('div','mm-jmode');const w=el('div');w.append(el('span','mm-jm',k.toUpperCase()),el('span','mono',eloText(r)+' · '+levelText(r)),el('span','hint',t('mmRecord',{w:r.wins,l:r.losses,d:r.draws})));
    c.append(levelBadge(r.level,40,null,r.level?t('mmLevelN',{n:r.level}):t('mmPlacement')),w);rows.appendChild(c);}
   box.replaceChildren(el('p','hint',h.season?.name||''),rows,historyRows(h.matches));}).catch(()=>box.replaceChildren(el('p','empty-state',t('mmNoMatches'))));}

 // --- one match: its own page, #/matchmaking/match/<id> (owner 12 Nov 2026) -----------------------------------------
 // Laid out like the match rooms of the ranked platforms players know (FACEIT, Esportal): the two teams and the score
 // on top over the map, the rounds as a strip, a table per team (level, kills / deaths / score, Elo before and its
 // change, player of the match), the map veto in the order it happened, and the match's details. Open to anyone with
 // the link; data: GET /api/mm/match/<id>.
 let matchOpen='',matchData=null;
 const teamName=i=>t(i===0?'mmTeamA':'mmTeamB');
 const dur=sec=>sec==null?'-':t('mmMMinutes',{m:String(Math.max(1,Math.round(sec/60)))});
 function renderMatch(id){matchOpen=String(id);matchData=null;onPage=false;showPage('ranked');paintMatch();
  api('mm/match/'+encodeURIComponent(id)).then(d=>{if(matchOpen===String(id)){matchData=d;paintMatch();}}).catch(()=>{if(matchOpen===String(id)){matchData={missing:true};paintMatch();}});}
 function paintMatch(){const box=$('#ranked');if(!box||!matchOpen)return;if(!S.mmRanked){setTimeout(paintMatch,150);return;}
  const top=el('div','mmx-top');const back=btn('ghost mmx-back','\u2190 '+t('mmRanked'),()=>go('#/matchmaking'));top.appendChild(back);
  const d=matchData;
  if(!d){box.replaceChildren(top,el('p','empty-state',t('mmLoading')));return;}
  if(d.missing){box.replaceChildren(top,el('p','empty-state',t('mmMNotFound')));return;}
  const share=btn('ghost mmx-share',t('mmMShare'),async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname+'#/matchmaking/match/'+d.id);share.textContent=t('mmMCopied');}catch{}setTimeout(()=>{share.textContent=t('mmMShare');},2000);});
  top.append(el('span','mmx-id mono',t('mmMTitle',{n:String(d.id)})),share);
  const res=d.result||{},sc=res.score||null,win=d.status==='finished'?res.winner:undefined;
  const state=d.status==='finished'?(res.reason==='forfeit'?t('mmMForfeit'):res.reason==='timeout'?t('mmMTimeout'):t('mmMFinal')):d.status==='void'?t('mmSt_void'):d.status==='cancelled'?t('mmSt_cancelled'):t('mmMLive');
  // hero: team A | score over the map | team B
  const hero=el('section','mmx-hero '+d.status);const th=mapThumbEl(mapTitle(d.map));th.classList.add('mmx-bg');hero.appendChild(th);
  const side=i=>{const tm=d.teams[i],w=el('div','mmx-side s'+i+(win===i?' won':win===1-i?' lost':''));
   w.append(el('span','mmx-tname',teamName(i)),el('span','hint',t('mmAvg',{n:nf(tm.avg)})));
   if(win===i)w.appendChild(el('span','tag mmx-wtag',t('mmMWinner')));return w;};
  const mid=el('div','mmx-mid');
  const score=el('div','mmx-score mono');
  if(sc){score.append(el('span',win===0?'w':'',String(sc[0])),el('span','sep',':'),el('span',win===1?'w':'',String(sc[1])));}else score.append(el('span','sep','- : -'));
  mid.append(el('span','tag mmx-state',state),score,el('span','mmx-map',mapTitle(d.map)||'-'),
   el('span','hint',[d.mode,d.seasonName,x.dateTime?x.dateTime(d.endedAt||d.created):'',d.duration!=null?dur(d.duration):''].filter(Boolean).join(' \u00b7 ')));
  if(win===null&&d.status==='finished')mid.appendChild(el('span','tag',t('mmOut_draw')));
  hero.append(side(0),mid,side(1));
  // rounds
  const rl=res.rounds||[];const rounds=el('section','panel mmx-rounds');const rh=el('div','panel-head');rh.append(el('h2','',t('mmMRounds')),el('span','hint',t('mmMFirstTo',{n:String(d.firstTo)})));rounds.appendChild(rh);
  if(rl.length){const strip=el('div','mmx-strip');let a=0,b=0;
   rl.forEach((r,i)=>{if(r.w===0)a++;else if(r.w===1)b++;const c=el('span','mmx-r '+(r.w===0?'a':r.w===1?'b':'d'),String(i+1));
    c.title=(r.w==null?t('mmMRoundDraw',{n:String(i+1)}):t('mmMRoundN',{n:String(i+1),team:teamName(r.w)}))+' \u00b7 '+a+' : '+b+(r.t!=null?' \u00b7 '+mmss(r.t):'');strip.appendChild(c);});
   const lg=el('div','mmx-legend');const key=(cls,text)=>{const k=el('span','mmx-key');k.append(el('span','mmx-r '+cls,''),el('span','hint',text));return k;};
   lg.append(key('a',teamName(0)),key('b',teamName(1)),key('d',t('mmOut_draw')));rounds.append(strip,lg);}
  else rounds.appendChild(el('p','hint mmx-norounds',t('mmMNoRounds')));
  // a table per team
  const table=i=>{const tm=d.teams[i];const p=el('section','panel mmx-team s'+i+(win===i?' won':''));const h=el('div','panel-head');
   h.append(el('h2','',teamName(i)),el('span','mmx-tscore mono',sc?String(sc[i]):'-'));p.appendChild(h);
   const head=el('div','mmx-row mmx-headrow');for(const k of ['mmMPlayer','mmMK','mmMD','mmMKD','mmMScore','mmMElo','mmMChange'])head.appendChild(el('span','',t(k)));p.appendChild(head);
   const rows=[...tm.players].sort((x,y)=>((y.stats||{}).score||0)-((x.stats||{}).score||0));
   for(const pl of rows){const st=pl.stats||{};const r=el('div','mmx-row'+(pl.name===d.mvp?' mvp':'')+(st.present===false?' gone':''));
    const who=el('span','mmx-who');who.appendChild(levelBadge(pl.level,30,null,pl.level?t('mmLevelN',{n:pl.level}):t('mmPlacement')));
    const f=flag(pl.country);if(f)who.appendChild(f);who.appendChild(playerLink(pl.name));
    if(pl.captain)who.appendChild(el('span','tag mmx-tag',t('mmCaptain')));
    if(pl.name===d.mvp)who.appendChild(el('span','tag mmx-tag gold',t('mmMMvp')));
    if(st.present===false)who.appendChild(el('span','tag mmx-tag bad',t('mmMLeft')));
    const kd=st.kills!=null&&st.deaths!=null?(st.deaths?st.kills/st.deaths:st.kills).toFixed(2):'-';
    const delta=el('span','mono mmx-delta '+(pl.delta>0?'up':pl.delta<0?'down':''),pl.delta==null?'-':(pl.delta>0?'+':'')+pl.delta);
    r.append(who,el('span','mono',st.kills!=null?String(st.kills):'-'),el('span','mono',st.deaths!=null?String(st.deaths):'-'),el('span','mono',kd),
     el('span','mono',st.score!=null?nf(st.score):'-'),el('span','mono',pl.mmr!=null?nf(pl.mmr):'-'),delta);p.appendChild(r);}
   return p;};
  // veto in order + details
  const veto=el('section','panel mmx-veto');const vh=el('div','panel-head');vh.appendChild(el('h2','',t('mmVeto')));veto.appendChild(vh);
  const vl=el('ol','mmx-vlist');
  for(const b of d.bans||[]){const li=el('li','mmx-ban s'+b.team);const th2=mapThumbEl(mapTitle(b.map));li.append(th2,el('span','mmx-vmap',mapTitle(b.map)),el('span','hint',b.auto?t('mmAutoBanned'):t('mmBannedBy',{t:teamName(b.team)})));vl.appendChild(li);}
  if(d.map){const li=el('li','mmx-ban picked');const th3=mapThumbEl(mapTitle(d.map));li.append(th3,el('span','mmx-vmap',mapTitle(d.map)),el('span','tag gold',t('mmMPicked')));vl.appendChild(li);}
  veto.appendChild(vl);
  const info=el('section','panel mmx-info');const ih=el('div','panel-head');ih.appendChild(el('h2','',t('mmMInfo')));info.appendChild(ih);
  const kv=(k,v)=>{if(v==null||v==='')return;const r=el('div','mmx-kv');r.append(el('span','hint',k),el('span','',String(v)));info.appendChild(r);};
  kv(t('mmMMode'),d.mode);kv(t('mmMSeason'),d.seasonName);kv(t('mmMPlayed'),x.dateTime?x.dateTime(d.startedAt||d.created):'');kv(t('mmMLength'),d.duration!=null?dur(d.duration):'');
  kv(t('mmMRounds'),t('mmMFirstTo',{n:String(d.firstTo)}));kv(t('mmMServer'),d.server?[d.server.name,d.server.region].filter(Boolean).join(' \u00b7 '):'');
  if(d.status!=='finished'&&d.reason)kv(state,d.reason);
  const grid=el('div','mmx-grid');const left=el('div','mmx-col');left.append(table(win===1?1:0),table(win===1?0:1));const right=el('div','mmx-col');right.append(veto,info);grid.append(left,right);
  box.replaceChildren(top,hero,rounds,grid);}

 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me())poll();});
 setTimeout(poll,500);
 return {render,renderMatch,leave,poll,paintAll,jacketPanel,levelBadge,t,state:()=>st};}
