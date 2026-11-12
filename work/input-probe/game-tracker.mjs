// Tracker tab of the game menu (owner, 13 Nov 2026): the bridge between a player's AAOTrackerLink actor and the
// launcher backend's tracker (GET /api/stats/tracker, /api/stats/player/<name>: the same public data as aao285.gg).
// The menu asks "<n> l <page> <period> <search>" (ranking) or "<n> p <name>" (a profile); the answer is written as a
// head line and up to 22 short rows, a few rows per tick (one big property bunch does not reach the client), and the
// question's number last (AAOTrackerLink.Done): the menu shows an answer only once it is whole.
// Formats: see AAOScore.uc "TRACKER tab". Nothing here is secret: no e-mail, no address, no session.
export const TRACKER_ROWS=20,TRACKER_SLOTS=22;
const PERIODS=['all','30d','7d'];
const clean=(v,max=24)=>String(v??'').replace(/[|\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
const int=v=>Number.isFinite(Number(v))?Math.max(-2147483647,Math.min(2147483647,Math.trunc(Number(v)))):0;
const hours=s=>{const h=(Number(s)||0)/3600;return h>=100?String(Math.round(h)):h.toFixed(1);};
const state=r=>r?.inGame?2:r?.online?1:0;
const day=at=>{const d=new Date((Number(at)||0)*1000);return Number(at)>0&&!isNaN(d)?d.toISOString().slice(0,10):'';};

export function parseRequest(text){
 const m=/^(\d{1,9}) ([lp])(?: (.*))?$/i.exec(String(text||'').trim());if(!m)return null;
 const n=Number(m[1]),rest=m[3]||'';
 if(m[2].toLowerCase()==='p'){const name=clean(rest,40);return name?{n,kind:'profile',name}:null;}
 const l=/^(\d{1,6})(?: (\d))?(?: (.*))?$/.exec(rest)||[];
 return {n,kind:'list',page:Math.max(1,Number(l[1])||1),period:PERIODS[Number(l[2])]||'all',q:clean(l[3],20)};
}
export function listRow(r){
 return [int(r.position),clean(r.name),/^[a-z]{2}$/i.test(r.country||'')?r.country.toUpperCase():'',int(r.honor),int(r.score),int(r.kills),int(r.deaths),hours(r.seconds),state(r),clean(r.clan,6)].join('|');
}
// rows = the game page's rows (at most 20); count = everyone the filter matched; me = {position,page} on game pages
export function listAnswer({rows,page,count,totals,me}){
 const pages=Math.max(1,Math.ceil((count||0)/TRACKER_ROWS));
 return {head:['L',page,pages,int(count),int(totals?.players),int(totals?.kills),int(me?.position),int(me?.page)].join('|'),rows:rows.slice(0,TRACKER_ROWS).map(listRow)};
}
export function seenText(p,now=Date.now()/1000){
 if(p.inGame)return 'In game now';if(p.online)return 'Online now';
 const at=Number(p.lastSeen)||0;if(!at)return '-';const d=Math.floor((now-at)/86400);
 return d<=0?'Today':d===1?'Yesterday':d<60?d+' days ago':day(at);
}
export function profileAnswer(p,now=Date.now()/1000){
 const s=p.stats||{},c=p.combat||{},pos=p.positions||{};
 const head=['P',clean(p.name),/^[a-z]{2}$/i.test(p.country||'')?p.country.toUpperCase():'',int(s.honor?.level??10),Math.round(Number(s.honor?.percent)||0),state(p),clean(p.clan?.tag,6),clean(p.serviceNo,12),p.vip?1:0,
  int(pos.global),int(pos.country),day(p.created),clean(seenText(p,now),16),clean(s.rank?.name,24)].join('|');
 const rows=[['S',int(s.score),int(s.kills),int(s.deaths),hours((Number(s.hours)||0)*3600),int(s.rounds),int(s.killsPerHour),int(s.scorePerHour)].join('|'),
  ['C',int(c.objectives),int(c.wins),int(c.headshots),int(c.grenadeKills),int(c.bestRound),(p.medals||[]).length].join('|')];
 // deaths are unknown for imported AATracker history: an empty field, shown as "-"
 for(const m of (p.maps||[]).slice(0,10))rows.push(['M',clean(m.map,26),int(m.score),int(m.kills),m.deaths==null?'':int(m.deaths),hours(m.seconds),int(m.rounds)].join('|'));
 while(rows.length<12)rows.push('');
 for(const g of (p.matches||[]).slice(0,10))rows.push(['G',day(g.at),clean(g.map,26),int(g.score),int(g.kills),int(g.deaths)].join('|'));
 return {head,rows:rows.slice(0,TRACKER_SLOTS)};
}

// fetchJson(path) -> parsed body or throws {status}; accountOf(playerId) -> signed-in account name or ''
export function createGameTracker({getSession,levelObject,fetchJson,accountOf=()=>'',log=()=>{},rowsPerTick=4,interval=120,cacheMs=8000}){
 const links=new Map(),cache=new Map();let next=0,lastError='';
 const get=path=>{const hit=cache.get(path),now=Date.now();if(hit&&now-hit.at<cacheMs)return hit.p;
  const p=Promise.resolve().then(()=>fetchJson(path));cache.set(path,{at:now,p});p.catch(()=>cache.delete(path));
  if(cache.size>200)for(const [k,v] of cache)if(now-v.at>cacheMs)cache.delete(k);return p;};
 // The backend's own page size may differ from the menu's 20 rows: take the rows from the backend page(s) they are on.
 async function slice(req,me){
  const base='/api/stats/tracker?tab=players&period='+req.period+(req.q?'&q='+encodeURIComponent(req.q):'')+'&per='+TRACKER_ROWS+(me?'&me='+encodeURIComponent(me):'');
  let offset=(req.page-1)*TRACKER_ROWS;
  let d=await get(base+'&page=1');const per=Math.max(1,int(d.perPage)||25),count=int(d.count);
  if(offset>=count&&count>0)offset=(Math.ceil(count/TRACKER_ROWS)-1)*TRACKER_ROWS;
  const page=Math.floor(offset/TRACKER_ROWS)+1,first=Math.floor(offset/per)+1;
  if(first!==1)d=await get(base+'&page='+first);
  let rows=(d.rows||[]).slice(offset%per,offset%per+TRACKER_ROWS);
  if(rows.length<TRACKER_ROWS&&offset+rows.length<count){const more=await get(base+'&page='+(first+1));rows=rows.concat((more.rows||[]).slice(0,TRACKER_ROWS-rows.length));}
  // my place: only in the whole ranking (no search), where a place is also a page
  const mine=d.me&&!req.q&&int(d.me.position)>0?{position:int(d.me.position),page:Math.ceil(int(d.me.position)/TRACKER_ROWS)}:null;
  return listAnswer({rows,page,count,totals:d.totals,me:mine});
 }
 async function answer(req,me){
  try{
   if(req.kind==='profile')return profileAnswer(await get('/api/stats/player/'+encodeURIComponent(req.name)));
   return await slice(req,me);
  }catch(e){return {head:'E|'+(e?.status===404?'Soldier not found.':'The tracker is not available right now.'),rows:[]};}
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
