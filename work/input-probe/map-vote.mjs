// Map vote for public servers (owner, 4 Nov 2026; reworked 9 Nov; private and in lists since 12 Nov 2026):
//   maplist [page]           the maps this server can vote, ONE PER LINE, numbered, pageSize per page (also "maps")
//   votemap <number|name>    starts a vote (also "vote map", "mapvote", "vm"); part of a name works
//   yes                      agree (also "voteyes", "tak"); whoever started the vote counts as yes. Only yes counts:
//                            "no" is ordinary chat, not voting = not agreeing (owner, 14 Nov 2026)
//   votemap / vote / help    without a map: how it works
// Where players type them (owner 12 Nov: "zeby nikt nie widzial kto ... anonimowosc ... w konsoli"):
//   - in the game console (~ key): the AAO285UI package sends the command to the server without the chat
//     (AAOVoiceHud exec functions -> PlayerController.Mutate -> AAOBootstrap.Mutate -> log line 'AACCmd <name> :: <text>',
//     aa-server calls onCommand). Nobody else sees it. "mutate maplist" works the same on a client without the package.
//   - in the chat, as before (phones have no console): the typed word is visible like any chat line, the ANSWER is not.
// Answers to one player (the list, errors, help, "your vote is counted") go through tell(name, lines): only that player
// sees them (ClientMessage, shown in his console and message area). Public lines (say) never name a player: a vote
// started, its count, passed / failed.
// A vote needs at least 2 players on the server (owner 9 Nov) and then MORE than half of them (2 -> 2, 22 -> 12),
// counted again at every yes, within 60 s. Failed votes: the starter waits 90 s before the next one. A passed vote
// changes the map through the server's own map change (server-control 'map': 10 s warning, players stay connected).
// Public chat lines stay short: the original chat handler drops everything once 200 characters were sent within its
// one-second window; aa-server paces what say() queues. tell() lines are not chat and have no such limit.
// Input: onChat(name, text) for every chat line, onCommand(name, text) for a console command; onLevel() after a map change.
// title(map): the name shown for a map (map-kinds.mjs voteTitle: "SF Snake Plain", "Bridge Crossing"); names typed
// after votemap match the title or the file name. listTitle: the first word(s) of the list header ("Co-op maps").
export function createMapVote({maps,currentMap,players,say,tell=null,change,log=()=>{},now=()=>Date.now(),title=null,listTitle='Maps',
 voteSeconds=60,cooldownSeconds=90,countdownSeconds=10,pageSize=10,minPlayers=2,maxCommands=8,commandWindowSeconds=10,setTimer=setTimeout,clearTimer=clearTimeout}){
 let vote=null,changing=false;const cooldown=new Map(),recent=new Map();
 const plain=m=>String(m).replace(/_/g,' ');
 const shown=m=>{try{return title?String(title(m)||plain(m)):plain(m);}catch{return plain(m);}};
 const pretty=m=>shown(m).replace(/\s*\[[^\]]*\]\s*$/,'');  // in sentences: without the [ES2] tag of the list
 const key=s=>String(s).toLowerCase().replace(/[\s_\-.]+/g,'');
 const list=()=>{try{return (maps()||[]).filter(m=>typeof m==='string'&&m);}catch{return [];}};
 const count=()=>{let n=0;try{n=Number(players())||0;}catch{}return Math.max(0,n);};
 const needed=()=>Math.max(minPlayers,Math.floor(count()/2)+1);
 const current=()=>{try{return currentMap()||'';}catch{return '';}};
 // to one player only; without a private channel (old callers, tests) the lines go to everyone
 const to=(name,lines)=>{lines=lines.filter(Boolean);if(!lines.length)return;
  if(tell){try{tell(name,lines);}catch(e){log('map vote tell: '+(e?.message||e));}}else for(const l of lines)say(l);};
 const HELP='Map vote: type maplist, then votemap <number>. Others type yes in the chat.';
 const help=name=>to(name,[HELP,`A vote needs ${minPlayers}+ players and more than half of them to agree.`,'Typed in the console, nobody sees who asked or who voted.']);

 // one map per line, numbers right-aligned, the map being played marked
 function mapList(name,page){const all=list();if(!all.length)return to(name,['No maps to vote on this server.']);
  const pages=Math.ceil(all.length/pageSize),p=Math.min(Math.max(1,page||1),pages),from=(p-1)*pageSize,width=String(all.length).length,cur=key(current());
  const lines=[pages>1?`${listTitle}, page ${p} of ${pages} (${all.length} maps):`:`${listTitle} (${all.length}):`];
  all.slice(from,from+pageSize).forEach((m,i)=>lines.push(`${String(from+i+1).padStart(width)}  ${shown(m)}${cur&&key(m)===cur?'  (playing now)':''}`));
  lines.push(p<pages?`Next page: maplist ${p+1}   Vote: votemap <number>`:pages>1?'First page: maplist 1   Vote: votemap <number>':'Vote: votemap <number>');
  to(name,lines);}

 // number, exact name, or a unique part of a name
 function resolve(arg){const all=list(),a=String(arg).trim();if(!a)return {help:true};
  if(/^\d+$/.test(a)){const n=Number(a);return n>=1&&n<=all.length?{map:all[n-1]}:{error:`No map number ${n}: maplist shows 1 to ${all.length}.`};}
  const k=key(a);const exact=all.find(m=>key(m)===k||key(pretty(m))===k);if(exact)return {map:exact};
  const part=all.filter(m=>key(m).includes(k)||key(pretty(m)).includes(k));if(part.length===1)return {map:part[0]};
  if(part.length>1)return {error:`More than one map fits "${a}": ${part.slice(0,4).map(pretty).join(', ')}${part.length>4?'...':''}`};
  return {error:`No map "${a}". Type maplist.`};}

 function finish(){if(vote?.timer)clearTimer(vote.timer);vote=null;}
 function check(){if(!vote)return;const need=needed();
  if(vote.yes.size>=need){const map=vote.map;finish();changing=true;say(`Map vote passed (${need} of ${count()}): ${pretty(map)} in 10 s.`);log(`map vote passed: ${map}`);
   // countdown in the chat (owner, 14 Nov 2026) while the server runs its own 10 s warning before the change
   for(let n=countdownSeconds-1;n>=1;n--)setTimer(()=>{if(changing)say(`Map change in ${n}...`);},(countdownSeconds-n)*1000);
   Promise.resolve().then(()=>change(map)).catch(e=>{changing=false;say('The map could not be changed.');log('map vote change failed: '+(e?.message||e));});}}

 function start(name,arg){
  if(changing)return to(name,['The map is already changing.']);
  if(vote)return to(name,[`A vote for ${pretty(vote.map)} is running: type yes to agree (${vote.yes.size}/${needed()}).`]);
  const r=resolve(arg);if(r.help)return help(name);
  if(count()<minPlayers)return to(name,[`Map vote needs at least ${minPlayers} players on the server (now ${count()}).`]);
  const until=cooldown.get(key(name))||0;if(until>now())return to(name,[`Wait ${Math.ceil((until-now())/1000)} s before your next vote.`]);
  if(r.error)return to(name,[r.error]);
  const cur=current();if(cur&&key(cur)===key(r.map))return to(name,[`${pretty(r.map)} is the current map.`]);
  vote={map:r.map,by:name,yes:new Set([key(name)]),started:now(),timer:null};
  vote.timer=setTimer(()=>{if(!vote)return;const v=vote;finish();cooldown.set(key(v.by),now()+cooldownSeconds*1000);
   say(`Map vote for ${pretty(v.map)} failed: ${v.yes.size}/${needed()} yes.`);log(`map vote failed: ${v.map} ${v.yes.size}/${needed()}`);},voteSeconds*1000);
  log(`map vote: ${name} -> ${r.map}`);
  if(vote.yes.size>=needed())return check();
  say(`Map vote: change to ${pretty(r.map)}? Type yes in the chat to agree (${vote.yes.size}/${needed()}, ${voteSeconds} s).`);
  if(tell)to(name,[`Your vote for ${pretty(r.map)} is counted.`]);}

 function yes(name,quiet){
  if(changing)return;
  if(!vote){if(!quiet)to(name,['No map vote is running. Type maplist, then votemap <number>.']);return;}
  const k=key(name);if(vote.yes.has(k)){if(tell)to(name,['Your yes is already counted.']);return;}
  vote.yes.add(k);log(`map vote: ${name} yes (${vote.yes.size}/${needed()})`);
  if(tell)to(name,[`Your yes for ${pretty(vote.map)} is counted.`]);
  if(vote.yes.size>=needed())return check();
  say(`Map vote: ${pretty(vote.map)} ${vote.yes.size}/${needed()} yes.`);}

 // a player who floods commands is ignored for the rest of the window (console commands cost nothing to send)
 function allowed(name){const t=now(),k=key(name),q=(recent.get(k)||[]).filter(x=>t-x<commandWindowSeconds*1000);q.push(t);recent.set(k,q);
  if(recent.size>256)for(const [n,v] of recent)if(!v.some(x=>t-x<commandWindowSeconds*1000))recent.delete(n);
  return q.length<=maxCommands;}
 // returns true when the line was a vote command; chat=true: typed in the chat (a bare "yes" with no vote is just chat)
 function handle(name,text,chat){if(!name)return false;const t=String(text||'').trim().replace(/^[!/]/,'');let m;
  const run=f=>{if(allowed(name))f();return true;};
  if((m=/^(?:map\s*list|maps)(?:\s+(\d+))?$/i.exec(t)))return run(()=>mapList(name,m[1]?Number(m[1]):1));
  if((m=/^(?:votemap|vote\s*map|mapvote|vm)(?:\s+(.*))?$/i.exec(t)))return run(()=>start(name,m[1]||''));
  if(/^(?:vote|help|help\s+vote|votehelp)$/i.test(t))return run(()=>help(name));
  if(/^(?:yes|voteyes|vote\s+yes|tak)[.!]*$/i.test(t))return run(()=>yes(name,chat));
  return false;}
 const onChat=(name,text)=>handle(name,text,true);
 const onCommand=(name,text)=>handle(name,text,false);
 function onLevel(){finish();changing=false;}
 return {onChat,onCommand,onLevel,needed,help:()=>HELP,state:()=>vote?{map:vote.map,by:vote.by,yes:vote.yes.size,needed:needed()}:{changing}};}
