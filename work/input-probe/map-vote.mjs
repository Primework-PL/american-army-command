// Map vote for public servers (owner, 4 Nov 2026; like the 2.5 "Assist" servers, our own way; reworked 9 Nov 2026):
//   maplist [page]           numbered list of the maps this server can vote (also "map list", "maps"; 8 per page)
//   votemap <number|name>    starts a vote (also "vote map", "mapvote", "vm", with or without ! or /); part of a name works
//   yes                      agree; whoever started the vote counts as yes
//   votemap / vote / !help   without a map: how it works
// A vote needs at least 2 players on the server (owner 9 Nov: one player alone must not change the map) and then MORE
// than half of them (2 -> 2, 22 -> 12), counted again at every yes, within 60 s. Failed votes: the starter waits 90 s
// before the next one. A passed vote changes the map through the server's own map change (server-control 'map': 10 s
// warning, players stay connected).
// Chat lines stay short: the original chat handler (AGP_ChatHandler.AllowsBroadcast) drops everything once 200
// characters were sent within its one-second window, so long lists vanished (owner 9 Nov: "maplist shows nothing");
// aa-server paces what say() queues.
// Input: onChat(name, text) for every chat line (the game server's chat hook calls it); onLevel() after a map change.
export function createMapVote({maps,currentMap,players,say,change,log=()=>{},now=()=>Date.now(),
 voteSeconds=60,cooldownSeconds=90,pageSize=8,minPlayers=2,lineWidth=72,setTimer=setTimeout,clearTimer=clearTimeout}){
 let vote=null,changing=false;const cooldown=new Map();
 const pretty=m=>String(m).replace(/_/g,' ');
 const key=s=>String(s).toLowerCase().replace(/[\s_\-.]+/g,'');
 const list=()=>{try{return (maps()||[]).filter(m=>typeof m==='string'&&m);}catch{return [];}};
 const count=()=>{let n=0;try{n=Number(players())||0;}catch{}return Math.max(0,n);};
 const needed=()=>Math.max(minPlayers,Math.floor(count()/2)+1);
 const sayLines=lines=>{for(const l of lines)if(l)say(l);};
 const HELP='Map vote: type maplist to see the maps, then votemap <number>. Others type yes.';
 const help=()=>sayLines([HELP,`A vote needs ${minPlayers}+ players and more than half of them to agree.`]);

 function mapList(page){const all=list();if(!all.length)return say('No maps to vote on this server.');
  const pages=Math.ceil(all.length/pageSize),p=Math.min(Math.max(1,page||1),pages),from=(p-1)*pageSize;
  const items=all.slice(from,from+pageSize).map((m,i)=>`${from+i+1} ${pretty(m)}`);
  const lines=[];let line=pages>1?`Maps ${p}/${pages}:`:'Maps:';
  for(const it of items){const next=line+(/:$/.test(line)?' ':' | ')+it;if(next.length>lineWidth){lines.push(line);line=it;}else line=next;}
  lines.push(line);
  lines.push(`Vote: votemap <number>${p<pages?` | more: maplist ${p+1}`:''}`);sayLines(lines);}

 // number, exact name, or a unique part of a name
 function resolve(arg){const all=list(),a=String(arg).trim();if(!a)return {help:true};
  if(/^\d+$/.test(a)){const n=Number(a);return n>=1&&n<=all.length?{map:all[n-1]}:{error:`No map number ${n}: maplist shows 1 to ${all.length}.`};}
  const k=key(a);const exact=all.find(m=>key(m)===k);if(exact)return {map:exact};
  const part=all.filter(m=>key(m).includes(k));if(part.length===1)return {map:part[0]};
  if(part.length>1)return {error:`More than one map fits "${a}": ${part.slice(0,4).map(pretty).join(', ')}${part.length>4?'...':''}`};
  return {error:`No map "${a}". Type maplist.`};}

 function finish(){if(vote?.timer)clearTimer(vote.timer);vote=null;}
 function check(){if(!vote)return;const need=needed();
  if(vote.yes.size>=need){const map=vote.map;finish();changing=true;say(`Map vote passed (${need} of ${count()}): changing to ${pretty(map)}.`);log(`map vote passed: ${map}`);
   Promise.resolve().then(()=>change(map)).catch(e=>{changing=false;say('The map could not be changed.');log('map vote change failed: '+(e?.message||e));});}}

 function start(name,arg){
  if(changing)return say('The map is already changing.');
  if(vote)return say(`A vote for ${pretty(vote.map)} is running: type yes (${vote.yes.size}/${needed()}).`);
  const r=resolve(arg);if(r.help)return help();
  if(count()<minPlayers)return say(`Map vote needs at least ${minPlayers} players on the server (now ${count()}).`);
  const until=cooldown.get(key(name))||0;if(until>now())return say(`${name}: wait ${Math.ceil((until-now())/1000)} s before the next vote.`);
  if(r.error)return say(r.error);
  let cur='';try{cur=currentMap()||'';}catch{}if(cur&&key(cur)===key(r.map))return say(`${pretty(r.map)} is the current map.`);
  vote={map:r.map,by:name,yes:new Set([key(name)]),started:now(),timer:null};
  vote.timer=setTimer(()=>{if(!vote)return;const v=vote;finish();cooldown.set(key(v.by),now()+cooldownSeconds*1000);
   say(`Map vote for ${pretty(v.map)} failed: ${v.yes.size}/${needed()} yes.`);log(`map vote failed: ${v.map} ${v.yes.size}/${needed()}`);},voteSeconds*1000);
  log(`map vote: ${name} -> ${r.map}`);
  if(vote.yes.size>=needed())return check();
  say(`${name} votes for ${pretty(r.map)}. Type yes to agree (${vote.yes.size}/${needed()}, ${voteSeconds} s).`);}

 function yes(name){if(!vote||changing)return;const k=key(name);if(vote.yes.has(k))return;vote.yes.add(k);
  if(vote.yes.size>=needed())return check();
  say(`${pretty(vote.map)}: ${vote.yes.size}/${needed()} yes.`);}

 // returns true when the line was a vote command
 function onChat(name,text){if(!name)return false;const t=String(text||'').trim().replace(/^[!/]/,'');let m;
  if((m=/^(?:map\s*list|maps)(?:\s+(\d+))?$/i.exec(t))){mapList(m[1]?Number(m[1]):1);return true;}
  if((m=/^(?:votemap|vote\s*map|mapvote|vm)(?:\s+(.*))?$/i.exec(t))){start(name,m[1]||'');return true;}
  if(/^(?:vote|help|help\s+vote|votehelp)$/i.test(t)){help();return true;}
  if(/^yes$/i.test(t)){yes(name);return true;}
  return false;}
 function onLevel(){finish();changing=false;}
 return {onChat,onLevel,needed,help:()=>HELP,state:()=>vote?{map:vote.map,by:vote.by,yes:vote.yes.size,needed:needed()}:{changing}};}
