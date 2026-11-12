// Tracker tab of the game menu (owner, 13 Nov 2026): the bridge between a player's AAOTrackerLink actor and the
// launcher backend's tracker (the same public data as aao285.gg: /api/stats/tracker, /api/stats/clans,
// /api/stats/player/<name>, /api/stats/clan/<tag>, /api/pac/search, /api/pac/player/<name>).
// The menu asks "<n> <what> ...":
//   l <page> <period> <search>   players ranking          c <page> <period> <search>   clans
//   a <page> <search>            PAC (anti-cheat) search  k <page> <tag>               one clan with its members
//   p <tab> <page> <name>        a player's jacket; tab o overview, s stats, m matches, a maps, d medals, f friends, b anti-cheat
// The answer is a head line and up to 22 short rows, written a few per tick (one big property bunch does not reach
// the client), the question's number last (AAOTrackerLink.Done): the menu shows an answer only once it is whole.
// Formats: see AAOScore.uc "TRACKER tab". Nothing here is secret: no e-mail, no address, no session, no IP.
export const TRACKER_ROWS=20,TRACKER_SLOTS=22,JACKET_ROWS=14;
const PERIODS=['all','30d','7d'];
const clean=(v,max=24)=>String(v??'').replace(/[|\u0000-\u001f\u007f]/g,' ').replace(/ +/g,' ').trim().slice(0,max);
const int=v=>Number.isFinite(Number(v))?Math.max(-2147483647,Math.min(2147483647,Math.trunc(Number(v)))):0;
const hours=s=>{const h=(Number(s)||0)/3600;return h>=100?String(Math.round(h)):h.toFixed(1);};
const hm=s=>{s=Math.max(0,Number(s)||0);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h '+String(m).padStart(2,'0')+'m':m+'m';};
const state=r=>r?.inGame?2:r?.online?1:0;
const cc=v=>/^[a-z]{2}$/i.test(v||'')?String(v).toUpperCase():'';
const day=at=>{const d=new Date((Number(at)||0)*1000);return Number(at)>0&&!isNaN(d)?d.toISOString().slice(0,10):'';};
const dayTime=at=>{const d=new Date((Number(at)||0)*1000);return Number(at)>0&&!isNaN(d)?d.toISOString().slice(0,16).replace('T',' '):'';};
const thou=n=>String(int(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const kdOf=(k,d)=>d>0?k/d:k;
// the site's K/D tiers (tracker-ui.mjs kdTier): l red under 1, m orange under 1.7, g light green under 2, t green
export const kdTone=v=>v==null||!Number.isFinite(Number(v))?'':v<1?'l':v<1.7?'m':v<2?'g':'t';
const kdText=v=>v==null?'-':Number(v).toFixed(2);
const pagesOf=(n,per)=>Math.max(1,Math.ceil((n||0)/per));
const pageIn=(list,page,per)=>{const pages=pagesOf(list.length,per),p=Math.max(1,Math.min(page,pages));return {page:p,pages,rows:list.slice((p-1)*per,p*per)};};
const MEDALS={founder:'Founder',topTen:'Top ten',elite:'Elite',marksman:'Marksman',service:'Service',veteran:'Veteran',leader:'Leadership',mapExpert:'Map expert',conduct:'Good conduct',
 multiKill:'Multi-kill',headhunter:'Headhunter',grenadier:'Grenadier',objective:'Objective secured',winner:'Mission accomplished',mmPlaced:'Placed',mmLevel:'Matchmaking level',mmWins:'Match winner'};

export function parseRequest(text){
 const m=/^(\d{1,9}) ([lcapk])(?: (.*))?$/i.exec(String(text||'').trim());if(!m)return null;
 const n=Number(m[1]),what=m[2].toLowerCase(),rest=m[3]||'';
 if(what==='p'){const p=/^([osmadfb]) (\d{1,4}) (.+)$/i.exec(rest);const name=clean(p?.[3],40);return name?{n,kind:'profile',tab:p[1].toLowerCase(),page:Math.max(1,Number(p[2])||1),name}:null;}
 if(what==='k'){const k=/^(\d{1,4}) (.+)$/.exec(rest);const tag=clean(k?.[2],12);return tag?{n,kind:'clan',page:Math.max(1,Number(k[1])||1),tag}:null;}
 if(what==='a'){const a=/^(\d{1,4})(?: (.*))?$/.exec(rest)||[];return {n,kind:'pac',page:Math.max(1,Number(a[1])||1),q:clean(a[2],32)};}
 const l=/^(\d{1,6})(?: (\d))?(?: (.*))?$/.exec(rest)||[];
 return {n,kind:what==='c'?'clans':'list',page:Math.max(1,Number(l[1])||1),period:PERIODS[Number(l[2])]||'all',q:clean(l[3],20)};
}
export function listRow(r){
 return [int(r.position),clean(r.name),cc(r.country),int(r.honor),int(r.score),int(r.kills),int(r.deaths),hours(r.seconds),state(r),clean(r.clan,6)].join('|');
}
// rows = the game page's rows (at most 20); count = everyone the filter matched; me = {position,page} on game pages
export function listAnswer({rows,page,count,totals,me}){
 return {head:['L',page,pagesOf(count,TRACKER_ROWS),int(count),int(totals?.players),int(totals?.kills),int(me?.position),int(me?.page)].join('|'),rows:rows.slice(0,TRACKER_ROWS).map(listRow)};
}
export function clanRow(r,i){
 return [int(r.position)||i+1,clean(r.tag,8),clean(r.name,30),cc(r.country),int(r.members),int(r.avgHonor),int(r.score),int(r.kills),int(r.deaths),hours(r.seconds),int(r.online)].join('|');
}
export function clansAnswer({rows,page,count,total}){
 return {head:['C',page,pagesOf(count,TRACKER_ROWS),int(count),int(total)].join('|'),rows:rows.slice(0,TRACKER_ROWS).map(clanRow)};
}
// PAC search: under two letters the site asks to type more (count -1); status clean / cheater / linked
export function pacAnswer(results,page,q){
 if(String(q||'').length<2)return {head:'A|1|1|-1',rows:[]};
 const p=pageIn(results||[],page,TRACKER_ROWS);
 return {head:['A',p.page,p.pages,(results||[]).length].join('|'),rows:p.rows.map(r=>[clean(r.name),clean(r.guid8,8),['clean','cheater','linked'].includes(r.status)?r.status:'clean',r.banned?1:0,clean(r.banType,12)].join('|'))};
}
export function seenText(p,now=Date.now()/1000){
 if(p.inGame)return 'In game now';if(p.online)return 'Online now';
 const at=Number(p.lastSeen)||0;if(!at)return '-';const d=Math.floor((now-at)/86400);
 return d<=0?'Today':d===1?'Yesterday':d<60?d+' days ago':day(at);
}
const mapStars=m=>(m.medals||[]).reduce((a,x)=>a+int(x.tier),0);
const medalBook=p=>[...(p.medalBook||[])].sort((a,b)=>(b.tier>0)-(a.tier>0));
// The jacket: the head is the same on every tab (who, honor, places, tab counts); the rows belong to the asked tab.
export function profileAnswer(p,tab='o',page=1,pac=null,now=Date.now()/1000){
 const s=p.stats||{},c=p.combat||{},pos=p.positions||{},book=medalBook(p),earned=book.filter(m=>m.tier>0).length;
 const ban=p.banned?(p.banned.permanent?'Banned permanently':'Banned until '+day(p.banned.until))+(p.banned.pac?' (PAC anti-cheat)':''):'';
 let rows=[],pg={page:1,pages:1};
 const G=g=>['G',dayTime(g.at),clean(g.server,30),clean(g.map,22),int(g.score),int(g.kills),int(g.deaths),hm(g.seconds)].join('|');
 const M=m=>['M',clean(m.map,26),int(m.score),int(m.kills),m.deaths==null?'':int(m.deaths),hours(m.seconds),int(m.rounds),mapStars(m),(m.medals||[]).length*3].join('|');
 if(tab==='s'){
  const t=p.tracked,per=v=>v==null?'-':thou(v),pct=(a,b)=>b>0?Math.round(100*a/b)+'%':'-';
  const days=Math.max(1,(now-(Number(p.created)||now))/86400);
  rows=[['Kills',thou(s.kills),'k'],['Deaths',thou(s.deaths),'d'],['K/D ratio',t?kdText(s.kd):'-',t?kdTone(s.kd):''],['Score',thou(s.score),'s'],['Honor points',thou(s.honorPoints),''],
   ['Kills per hour',per(s.killsPerHour),''],['Deaths per hour',per(s.deathsPerHour),''],['Score per hour',per(s.scorePerHour),''],
   ['Rounds played',thou(s.rounds),''],['Rounds won',thou(c.wins),''],['Win rate',pct(int(c.wins),int(s.rounds)),''],['Objectives',thou(c.objectives),''],
   ['Headshots',thou(c.headshots),''],['Headshot rate',pct(int(c.headshots),int(s.kills)),''],['Grenade kills',thou(c.grenadeKills),''],['Most kills in a round',thou(c.bestRound),''],
   ['3 kills in a round',thou(c.multi3),''],['5 kills in a round',thou(c.multi5),''],['Time played',hm((Number(s.hours)||0)*3600),''],['Hours per day',((Number(s.hours)||0)/days).toFixed(2),''],
   ['Longest session',p.longestSession?hm(p.longestSession):'-',''],['Last server',clean(p.lastTracked?.server||'-',30),'']].map(r=>['K',...r].join('|'));
 }else if(tab==='m'){pg=pageIn(p.matches||[],page,JACKET_ROWS);rows=pg.rows.map(G);}
 else if(tab==='a'){pg=pageIn(p.maps||[],page,JACKET_ROWS);rows=pg.rows.map(M);}
 else if(tab==='d'){pg=pageIn(book,page,JACKET_ROWS);
  rows=pg.rows.map(m=>{const steps=m.steps||[],tiered=steps.length>0,next=tiered?steps[Math.min(int(m.tier),steps.length-1)]:0;
   return ['D',clean(MEDALS[m.id]||m.id,24),int(m.tier),tiered?steps.length:1,int(m.value),int(next)].join('|');});}
 else if(tab==='f'){pg=pageIn(p.friends||[],page,TRACKER_ROWS);rows=pg.rows.map(n=>'F|'+clean(n));}
 else if(tab==='b'){const bans=pac?.bans||[];pg=pageIn(bans,page,JACKET_ROWS-2);
  rows=[['B0',['clean','cheater','linked'].includes(pac?.status)?pac.status:pac?'clean':'',clean(pac?.guid8,8),bans.length].join('|'),
   ...pg.rows.map(b=>['B',b.type==='anticheat'?'Anti-cheat':'Ban',day(b.at),b.active?(b.until?'Until '+day(b.until):'Permanent'):b.lifted?'Lifted':'Ended',
    clean(String(b.reason||'').replace(/^PAC (Anticheat|Ban): /,''),60),clean(b.by||'Staff',10),b.active?1:0].join('|'))];}
 else{tab='o';
  const rd=p.ranked,best=Object.entries(rd?.ratings||{}).filter(([,r])=>r&&r.elo!=null).sort((a,b)=>b[1].elo-a[1].elo)[0];
  const all=Object.values(rd?.ratings||{}),mm=all.reduce((a,r)=>a+int(r?.matches),0),mw=all.reduce((a,r)=>a+int(r?.wins),0);
  const mk=(rd?.matches||[]).reduce((a,m)=>a+int(m.kills),0),md=(rd?.matches||[]).reduce((a,m)=>a+int(m.deaths),0);
  rows=[['S',int(s.score),int(s.kills),int(s.deaths),hm((Number(s.hours)||0)*3600),int(s.rounds),p.tracked?1:0].join('|'),
   ['R',best?clean(best[0],6):'',best?int(best[1].elo):0,best?int(best[1].level):0,best?int(best[1].peak):0,mm,mm?Math.round(100*mw/mm):-1,mk,md,clean(rd?.season?.name,20)].join('|'),
   ...(p.matches||[]).slice(0,8).map(G)];
  while(rows.length<10)rows.push('');
  rows.push(...(p.maps||[]).slice(0,8).map(M));
 }
 const head=['P',clean(p.name),cc(p.country),int(s.honor?.level??10),Math.floor(Number(s.honor?.percent)||0),state(p),clean(p.clan?.tag,6),clean(p.serviceNo,12),p.vip?1:0,
  int(pos.global),int(pos.country),day(p.created),clean(seenText(p,now),16),tab,pg.page,pg.pages,clean(ban,60),s.honor?.need?int(s.honor.toGo):-1,
  [(p.matches||[]).length,(p.maps||[]).length,earned+'/'+book.length,(p.friends||[]).length].join(',')].join('|');
 return {head,rows:rows.slice(0,TRACKER_SLOTS)};
}
export function clanAnswer(c,page=1){
 const t=c.totals||{},pg=pageIn(c.members||[],page,JACKET_ROWS);
 return {head:['K',clean(c.tag,8),clean(c.name,30),cc(c.country),(c.members||[]).length,int(c.avgHonor),int(t.score),int(t.kills),int(t.deaths),hours(t.seconds),pg.page,pg.pages,int(c.position),int(c.online),clean(c.leader),day(c.created)].join('|'),
  rows:pg.rows.map(m=>[clean(m.name),cc(m.country),int(m.honor),clean(m.role,8),int(m.score),int(m.kills),int(m.deaths),state(m)].join('|'))};
}

// fetchJson(path) -> parsed body or throws {status}; accountOf(playerId) -> signed-in account name or ''
export function createGameTracker({getSession,levelObject,fetchJson,accountOf=()=>'',log=()=>{},rowsPerTick=4,interval=120,cacheMs=8000}){
 const links=new Map(),cache=new Map();let next=0,lastError='';
 const get=path=>{const hit=cache.get(path),now=Date.now();if(hit&&now-hit.at<cacheMs)return hit.p;
  const p=Promise.resolve().then(()=>fetchJson(path));cache.set(path,{at:now,p});p.catch(()=>cache.delete(path));
  if(cache.size>200)for(const [k,v] of cache)if(now-v.at>cacheMs)cache.delete(k);return p;};
 // The backend's own page size may differ from the menu's 20 rows: take the rows from the backend page(s) they are on.
 async function slice(base,wanted){
  let offset=(wanted-1)*TRACKER_ROWS;
  let d=await get(base+'&page=1');const per=Math.max(1,int(d.perPage)||25),count=int(d.count);
  if(offset>=count&&count>0)offset=(Math.ceil(count/TRACKER_ROWS)-1)*TRACKER_ROWS;
  if(count===0)offset=0;
  const page=Math.floor(offset/TRACKER_ROWS)+1,first=Math.floor(offset/per)+1;
  if(first!==1)d=await get(base+'&page='+first);
  let rows=(d.rows||[]).slice(offset%per,offset%per+TRACKER_ROWS);
  if(rows.length<TRACKER_ROWS&&offset+rows.length<count){const more=await get(base+'&page='+(first+1));rows=rows.concat((more.rows||[]).slice(0,TRACKER_ROWS-rows.length));}
  return {d,rows,page,count};
 }
 async function answer(req,me){
  try{
   if(req.kind==='profile'){const p=await get('/api/stats/player/'+encodeURIComponent(req.name));
    let pac=null;if(req.tab==='b')try{pac=await get('/api/pac/player/'+encodeURIComponent(p.name||req.name));}catch{}
    return profileAnswer(p,req.tab,req.page,pac);}
   if(req.kind==='clan')return clanAnswer(await get('/api/stats/clan/'+encodeURIComponent(req.tag)),req.page);
   if(req.kind==='pac')return pacAnswer(req.q.length>=2?(await get('/api/pac/search?q='+encodeURIComponent(req.q))).results:[],req.page,req.q);
   if(req.kind==='clans'){const r=await slice('/api/stats/clans?period='+req.period+(req.q?'&q='+encodeURIComponent(req.q):''),req.page);
    return clansAnswer({rows:r.rows,page:r.page,count:r.count,total:r.d.total??r.count});}
   const r=await slice('/api/stats/tracker?tab=players&period='+req.period+(req.q?'&q='+encodeURIComponent(req.q):'')+'&per='+TRACKER_ROWS+(me?'&me='+encodeURIComponent(me):''),req.page);
   // my place: only in the whole ranking (no search), where a place is also a page
   const mine=r.d.me&&!req.q&&int(r.d.me.position)>0?{position:int(r.d.me.position),page:Math.ceil(int(r.d.me.position)/TRACKER_ROWS)}:null;
   return listAnswer({rows:r.rows,page:r.page,count:r.count,totals:r.d.totals,me:mine});
  }catch(e){return {head:'E|'+(e?.status===404?(req.kind==='clan'?'Clan not found.':'Soldier not found.'):'The tracker is not available right now.'),rows:[]};}
 }
 return {
  tick(now=Date.now()){
   if(now<next)return;next=now+interval;const s=getSession();if(!s)return;
   try{
    const live=(s.liveObjects('AAOTrackerLink',['ReqSerial','Request','OwnerID'])||[]).filter(levelObject);
    for(const a of links.keys())if(!live.some(o=>o.address===a))links.delete(a);
    for(const o of live){
     let st=links.get(o.address);if(!st){st={seen:0,job:null,token:0,done:new Map(),head:null};links.set(o.address,st);}
     const serial=int(o.values?.ReqSerial);
     if(serial!==st.seen){st.seen=serial;st.job=null;const token=++st.token;
      const req=parseRequest(o.values?.Request);
      if(req)answer(req,accountOf(int(o.values?.OwnerID))).then(a=>{if(st.token===token&&links.get(o.address)===st)st.job={n:req.n,head:a.head,rows:a.rows,i:0,headDone:false};});}
     const job=st.job;if(!job)continue;
     let budget=rowsPerTick;
     const call=(fn,args)=>{const r=s.callFunction(o.address,fn,args);if(!r?.ok)throw new Error(r?.error||'engine call failed');};
     if(!job.headDone){if(st.head!==job.head){call('SetHead',{S:job.head});st.head=job.head;budget--;}job.headDone=true;}
     while(budget>0&&job.i<TRACKER_SLOTS){const v=job.rows[job.i]||'';if(st.done.get(job.i)!==v){call('SetRow',{I:job.i,S:v});st.done.set(job.i,v);budget--;}job.i++;}
     // the number goes out on a later tick than the last rows, so it reaches the client after them
     if(job.i>=TRACKER_SLOTS&&budget===rowsPerTick){call('Done',{N:job.n});st.job=null;}
    }
    lastError='';
   }catch(e){next=now+3000;if(e.message!==lastError){log('game tracker: '+e.message);lastError=e.message;}}
  },
  links:()=>links.size
 };
}
