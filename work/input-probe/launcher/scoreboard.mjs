// In-game scoreboard (owner, 4 Nov 2026: "like CS2 / CS:GO, in our style, click a player for his profile"). Browser
// game only: F1 (the game's own ScoreToggle) opens this instead of the 2.8.5 scoreboard; F1 or Esc closes it. The Esc
// menu of the game (settings panels) stays as it is, and the Settings button here opens our settings over the game.
// Rows come from the server's roster (/api/servers playerList, every 2 s while open): team, honor, score, kills, KIA.
// Each player's profile (/api/stats/player: avatar, rank, badge, tracker position) and matchmaking rating
// (/api/mm/history: Elo and level per mode) are fetched once per minute and shown on the row and on the player card.
// The desktop launcher shows the same scoreboard over the original game (scoreboard-overlay.mjs, no Settings there).
// Text: strings.json keys sb2* (EN/PL) and launcher/i18n/<code>.json. Styles: scoreboard.css.
import {medalRack} from './tracker-ui.mjs';
export function initScoreboard(x){
 const {el,t,api,nf,flagImg,countryName,insignia,levelBadge}=x;
 {const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('scoreboard.css',import.meta.url).href;document.head.appendChild(l);}
 const me=()=>x.me?.()||null;const key=n=>String(n||'').toLowerCase();
 let root=null,timer=0,server=null,card=null,loading=false;
 const prof=new Map(),elo=new Map(),busy=new Set();
 const PROFILE_MS=60000,ELO_MS=300000;

 const fresh=(m,n,ms)=>{const e=m.get(key(n));return e&&Date.now()-e.at<ms?e:null;};
 async function fetchInto(m,path,n){const k=key(n);if(busy.has(path+k))return;busy.add(path+k);
  try{const v=await api(path+encodeURIComponent(n));m.set(k,{at:Date.now(),v});}catch{m.set(k,{at:Date.now(),v:null});}finally{busy.delete(path+k);}
  if(root)paint();}
 function want(names){let n=0;for(const name of names){if(n>=6)break;
  if(!fresh(prof,name,PROFILE_MS)){n++;fetchInto(prof,'stats/player/',name);}
  if(!fresh(elo,name,ELO_MS)){n++;fetchInto(elo,'mm/history/',name);}}}

 const isOpen=()=>!!root;
 function toggle(){root?close():open();}
 function open(){if(root||!x.inGame())return;document.exitPointerLock?.();
  root=el('div','sb2');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',t('sb2Title'));
  root.addEventListener('mousedown',e=>e.stopPropagation());x.stage().appendChild(root);paint();load();timer=setInterval(load,2000);}
 function close(){clearInterval(timer);timer=0;root?.remove();root=null;card=null;x.focusGame?.();}
 async function load(){if(loading)return;loading=true;
  try{const d=await api('servers');const a=x.address();server=(d.servers||[]).find(s=>s.address===a)||null;}catch{}finally{loading=false;}
  if(!root)return;paint();want((server?.playerList||[]).map(p=>p.name));}

 // --- table ---------------------------------------------------------------------------------------------------------
 const num=v=>typeof v==='number'?nf(v):'-';
 const kd=(k,d)=>typeof k==='number'&&typeof d==='number'?(d?k/d:k).toFixed(2):'-';
 function ratingOf(n){const h=fresh(elo,n,Infinity)?.v;if(!h?.ratings)return null;let best=null;
  for(const r of Object.values(h.ratings))if(r&&r.level&&(!best||r.level>best.level))best=r;return best;}
 function avatarEl(p,size){const a=el('span','sb2-av');a.style.width=a.style.height=size+'px';const i=document.createElement('img');i.alt='';
  i.src=p?.avatar||'launcher/assets/img/default-avatar.jpg';a.appendChild(i);return a;}
 function badgeEl(p){const b=p?.badge;if(!b||!(b.dev||b.role==='owner'))return null;const s=el('span','sb2-dev','DEV');s.title='AAO285 Dev Team';return s;}

 function row(pl,mine){const p=fresh(prof,pl.name,Infinity)?.v;const r=el('button','sb2-row'+(key(pl.name)===key(me()?.username)?' me':''));r.type='button';
  const rank=p?.stats?.rank;const who=el('span','sb2-who');
  who.append(avatarEl(p,30),rank?insignia(rank,26):el('span','sb2-norank'));
  const nm=el('span','sb2-name');nm.append(el('span','n',pl.name));const dev=badgeEl(p);if(dev)nm.append(dev);
  if(pl.country)nm.append(flagImg(pl.country,countryName(pl.country)));who.append(nm);
  const rt=ratingOf(pl.name);const lv=el('span','sb2-lv');if(rt)lv.append(levelBadge(rt.level,24,null,t('sb2EloN',{n:nf(rt.elo??rt.mmr??0)})));else lv.textContent='–';
  r.append(who,el('span','mono h',num(pl.honor)),el('span','mono s',num(pl.score)),el('span','mono k',num(pl.kills)),el('span','mono d',num(pl.kia)),
   el('span','mono r',kd(pl.kills,pl.kia)),lv);
  r.onclick=()=>{card=pl.name;paint();};r.setAttribute('aria-label',t('sb2Open',{n:pl.name}));return r;}

 function teamBlock(kind,label,players){const box=el('section','sb2-team '+kind);
  const total=players.reduce((s,p)=>s+(typeof p.score==='number'?p.score:0),0);
  const head=el('div','sb2-thead');head.append(el('span','sb2-tname',label),el('span','sb2-tcount',t('sb2Players',{n:players.length})),el('span','sb2-tscore mono',nf(total)));
  const cols=el('div','sb2-cols');cols.setAttribute('aria-hidden','true');
  for(const k of ['sb2ColPlayer','sb2ColHonor','sb2ColScore','sb2ColKills','sb2ColKia','sb2ColKd','sb2ColElo'])cols.append(el('span','',t(k)));
  box.append(head,cols);
  if(!players.length)box.append(el('p','sb2-empty',t('sb2NoPlayers')));
  for(const p of [...players].sort((a,b)=>(b.score||0)-(a.score||0)||(b.kills||0)-(a.kills||0)))box.append(row(p));
  return box;}

 function paintTable(){const list=server?.playerList||[];const mine=list.find(p=>key(p.name)===key(me()?.username));
  const myTeam=mine&&(mine.team===0||mine.team===1)?mine.team:null;
  const A=myTeam??0,B=A===0?1:0;
  const head=el('header','sb2-head');const title=el('div','sb2-title');
  title.append(el('p','sb2-eye',t('sb2Title')),el('h2','',server?.name||t('sb2NoServer')));
  const meta=el('p','sb2-meta');if(server)meta.append(el('span','',server.map||''),el('span','mono',`${list.length} / ${server.maxPlayers||'-'}`));title.append(meta);
  const acts=el('div','sb2-acts');
  const st=el('button','btn btn-ghost sb2-set',t('sb2Settings'));st.type='button';st.onclick=()=>{close();x.openSettings?.();};
  const cl=el('button','btn btn-ghost sb2-x',t('sb2Close'));cl.type='button';cl.onclick=close;if(x.openSettings)acts.append(st);acts.append(cl);head.append(title,acts);
  const teams=el('div','sb2-teams');
  teams.append(teamBlock('ours',myTeam!=null?t('sb2YourTeam'):t('sb2TeamN',{n:A+1}),list.filter(p=>p.team===A)),
   teamBlock('theirs',myTeam!=null?t('sb2EnemyTeam'):t('sb2TeamN',{n:B+1}),list.filter(p=>p.team===B)));
  const spec=list.filter(p=>p.team!==0&&p.team!==1);
  if(spec.length){const s=el('p','sb2-spec');s.append(el('span','',t('sb2Spectators')+': '),document.createTextNode(spec.map(p=>p.name).join(', ')));teams.append(s);}
  const foot=el('p','sb2-hint',t('sb2Hint'));
  const w=el('div','sb2-win');w.append(head,teams,foot);return w;}

 // --- player card ---------------------------------------------------------------------------------------------------
 function stat(label,value){const s=el('div','sb2-stat');s.append(el('span','v mono',value),el('span','l',label));return s;}
 function paintCard(){const pl=(server?.playerList||[]).find(p=>key(p.name)===key(card))||{name:card};
  const e=fresh(prof,card,Infinity);if(!e)fetchInto(prof,'stats/player/',card);const h=fresh(elo,card,Infinity);if(!h)fetchInto(elo,'mm/history/',card);
  const p=e?.v,st=p?.stats||{};const w=el('div','sb2-win sb2-card');
  const back=el('button','btn btn-ghost sb2-back',t('sb2Back'));back.type='button';back.onclick=()=>{card=null;paint();};
  const cl=el('button','btn btn-ghost sb2-x',t('sb2Close'));cl.type='button';cl.onclick=close;
  const bar=el('div','sb2-cardbar');bar.append(back,cl);
  const top=el('div','sb2-ctop');const id=el('div','sb2-cid');
  const nm=el('h2','',pl.name);const dev=badgeEl(p);if(dev)nm.append(dev);
  const sub=el('p','sb2-csub');const c=p?.country||pl.country;if(c)sub.append(flagImg(c,countryName(c)),el('span','',countryName(c)));
  if(p?.clan?.tag)sub.append(el('span','sb2-clan','['+p.clan.tag+'] '+(p.clan.name||'')));
  id.append(nm,sub);
  if(!e)id.append(el('p','sb2-load',t('sb2Loading')));
  else if(!p)id.append(el('p','sb2-load',t('sb2NoProfile')));
  top.append(avatarEl(p,96),id);
  if(st.rank){const rk=el('div','sb2-crank');rk.append(insignia(st.rank,64));const tx=el('div');tx.append(el('strong','',st.rank.name),el('span','mono',t('sb2HonorN',{n:st.honor?.level??'-'})));
   const m=el('span','sb2-meter');const b=el('span');b.style.width=Math.max(0,Math.min(100,st.honor?.percent||0))+'%';m.append(b);tx.append(m);
   if(st.rank.nextName)tx.append(el('span','sb2-next',t('sb2Next',{r:st.rank.nextName,n:st.rank.next})));rk.append(tx);top.append(rk);}
  const grid=el('div','sb2-stats');
  grid.append(stat(t('sb2ColScore'),num(pl.score)),stat(t('sb2ColKills'),num(pl.kills)),stat(t('sb2ColKia'),num(pl.kia)),stat(t('sb2RoundKd'),kd(pl.kills,pl.kia)),
   stat(t('sb2TotalKills'),num(st.kills)),stat(t('sb2TotalKd'),typeof st.kd==='number'?st.kd.toFixed(2):'-'),stat(t('sb2Hours'),typeof st.hours==='number'?nf(st.hours,1):'-'),
   stat(t('sb2Tracker'),p?.positions?.global?'#'+nf(p.positions.global):'-'));
  const mm=el('div','sb2-mm');mm.append(el('h3','',t('sb2Ranked')));
  const ratings=h?.v?.ratings;if(!h)mm.append(el('p','sb2-load',t('sb2Loading')));
  else if(!ratings)mm.append(el('p','sb2-load',t('sb2NoRanked')));
  else for(const [mode,r] of Object.entries(ratings)){const m=el('div','sb2-mode');
   m.append(levelBadge(r.level,40,null,r.level?t('sb2LevelN',{n:r.level}):t('sb2Placement')));const tx=el('div');
   tx.append(el('strong','',mode.toUpperCase()),el('span','mono',r.elo!=null?t('sb2EloN',{n:nf(r.elo)}):t('sb2PlacementLeft',{n:r.placementLeft??10})),
    el('span','sb2-rec',t('sb2Record',{w:r.wins||0,l:r.losses||0})));m.append(tx);mm.append(m);}
  const md=el('div','sb2-medals');md.append(el('h3','',t('medals')));
  md.append(p?.medals?.length?medalRack(p.medals,{el,t,nf}):el('p','sb2-load',e?t('noMedalsYet'):t('sb2Loading')));
  w.append(bar,top,grid,md,mm);return w;}

 function paint(){if(!root)return;root.replaceChildren(card?paintCard():paintTable());}

 // Esc closes (the game's own Esc menu does not open under it)
 document.addEventListener('keydown',e=>{if(!root||e.key!=='Escape')return;e.preventDefault();e.stopPropagation();if(card){card=null;paint();}else close();},true);
 return {toggle,open,close,isOpen};}
