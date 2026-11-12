// Ranked match mode for aa-server.mjs (docs/COMPETITIVE-PLAN.md). On when AAC_MATCH_ID is set: the launcher's
// matchmaking started this server for one match (aac-game@mmN on the VDS, or LocalAllocator in development).
//
// - Cross-play: browser, desktop launcher and native PC players share the server (native ports per mmN, see below).
// - Locked: game password (AAC_GAME_PASSWORD, [Engine.AccessControl] GamePassword; the launcher passes it for the
//   match's players), and the roster: a player whose name is not in the match, or whose launcher account (relay
//   identity, /api/game/identity) is not that name, is kicked. Not listed in the public server browser (relay "match").
// - Teams: every roster player is put on his match team (team A = game team 0, team B = 1) through the original
//   AGP_GameTeam.RequestChangeTeam, also when he picks the other side in the team menu.
// - Start: when all players are in, the round is cut to 10 s and the match counts from the next round (round wins
//   before that are warm-up). Missing players after AAC_MATCH_JOIN_SECONDS (default 300): "noshow", the launcher
//   cancels the match and gives the missing players a cooldown.
// - Score: round wins per team = TeamInfo.Score minus the score at the start. The match ends when a team has more than
//   half of AAC_ROUNDS (or all rounds are played); a team with nobody left for 120 s forfeits; a hard time limit ends it
//   with the score so far. The result goes to POST /api/mm/server/<id> with the server key and the match key.
// The engine's own RoundsPerMatch is set above AAC_ROUNDS so the engine never ends or restarts the match by itself.
import {nativePorts} from './native-ports.mjs';
const env=process.env;
export const matchModeOn=()=>!!env.AAC_MATCH_ID;
export function createMatchMode({getSession,log,launcherBase,trackerKey,broadcast,levelObject}){
 const id=env.AAC_MATCH_ID,key=env.AAC_MATCH_KEY||'',rounds=Math.max(1,Number(env.AAC_ROUNDS||7)),timeLimit=Math.max(1,Number(env.AAC_TIME_LIMIT||3));
 const joinSeconds=Math.max(30,Number(env.AAC_MATCH_JOIN_SECONDS||300)),forfeitSeconds=Math.max(30,Number(env.AAC_MATCH_FORFEIT_SECONDS||120));
 const url=launcherBase+'/api/mm/server/'+encodeURIComponent(id),headers={'X-Tracker-Key':trackerKey,'X-Match-Key':key,'Content-Type':'application/json'};
 let roster=null;                                   // [{name, team}]
 const lower=s=>String(s||'').trim().toLowerCase();
 const teamOf=name=>{const r=roster?.find(p=>lower(p.name)===lower(name));return r?r.team:undefined;};
 const joined=new Map();                            // name (lower) -> {ip, identity: undefined (pending) | account | null}
 const kicked=new Set();
 const started=Date.now();let phase='warmup',cutAt=0,sawBreak=false,base=[0,0],baseStats=new Map(),liveAt=0,emptySince=[0,0,0],reported=false;
 const fetchRoster=async()=>{while(!roster){try{const r=await fetch(url,{headers,signal:AbortSignal.timeout(5000)});if(r.ok){const d=await r.json();roster=d.players||[];
   log(`match ${id}: roster ${roster.map(p=>p.name+'('+'AB'[p.team]+')').join(', ')} · ${rounds} rounds`);}else log(`match ${id}: roster HTTP ${r.status}`);}
  catch(e){log(`match ${id}: roster ${e.message}`);}if(!roster)await new Promise(r=>setTimeout(r,5000));}};
 const post=async body=>{for(let i=0;i<5;i++){try{const r=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
   if(r.ok){log(`match ${id}: ${body.event} sent`);return true;}log(`match ${id}: ${body.event} HTTP ${r.status}`);if(r.status<500)return false;}catch(e){log(`match ${id}: ${body.event} ${e.message}`);}
  await new Promise(r=>setTimeout(r,3000));}return false;};
 const identity=async ip=>{if(!trackerKey)return null;try{const r=await fetch(launcherBase+'/api/game/identity?address='+encodeURIComponent(ip),{headers:{'X-Tracker-Key':trackerKey},signal:AbortSignal.timeout(5000)});
  return r.ok?await r.json():null;}catch{return null;}};
 // ini: password, player limits, the engine's own round count above ours
 const iniOverrides=(text,setSectionKey)=>{
  if(env.AAC_GAME_PASSWORD)text=setSectionKey(text,'Engine.AccessControl','GamePassword',env.AAC_GAME_PASSWORD);
  const max=String(Math.max(2,Number(env.AAC_MAX_PLAYERS||2)));for(const sec of ['Engine.GameInfo','AGP_Gameplay.AGP_GameTeamObjective'])text=setSectionKey(text,sec,'MaxPlayers',max);
  const team=String(Math.max(1,Number(env.AAC_TEAM_SIZE||1)));for(const sec of ['AGP_Gameplay.AGP_GameTeam','AGP_Gameplay.AGP_GameTeamObjective'])text=setSectionKey(text,sec,'MaxTeamSize',team);
  // the HUD shows the match's own round count (4 Nov: 17 showed for a 7-round 1v1); the engine never counts
  // RemainingRounds down here, so it does not end the match by itself: match-mode does
  for(const sec of ['AGP_Gameplay.AGP_GameDeathMatch','AGP_Gameplay.AGP_GameTeamObjective'])text=setSectionKey(text,sec,'RoundsPerMatch',String(Math.min(30,rounds)));
  for(const sec of ['AGP_Gameplay.AGP_GameTeamObjective','Engine.GameInfo'])text=setSectionKey(text,sec,'TimeLimit',String(timeLimit));
  return text;};
 // Presence comes from the connection itself (aa-server's login and close lines), not from the object scan: a dead
 // player waiting for the next round, or a scan between rounds, is still in the match.
 const left=new Map();   // name (lower) -> when his connection closed
 const onJoin=(name,ip)=>{const k=lower(name);const j={ip,identity:undefined};joined.set(k,j);left.delete(k);identity(ip).then(a=>{j.identity=a;});};
 const onLeave=name=>{const k=lower(name);if(teamOf(name)!==undefined){left.set(k,Date.now());log(`match ${id}: ${name} left the server`);}};
 const connected=name=>joined.has(lower(name))&&!left.has(lower(name));
 // the engine's objects: players with team, PRI counters, and the team objects (TeamInfo.Score = round wins)
 const read=s=>{const players=[],teams=new Map();
  for(const pc of s.liveObjects('HumanController',['bDeleteMe']).filter(levelObject)){const c=s.readObject(pc.address,['PlayerReplicationInfo','Pawn']);if(!c.PlayerReplicationInfo)continue;
   let alive=false;if(c.Pawn){try{const pw=s.readObject(c.Pawn,['Health']);alive=Number(pw.Health)>0;}catch{}}
   const pri=s.readObject(c.PlayerReplicationInfo,['PlayerName','Team','DesiredTeam','bBot','_cumKills','_cumDeaths','_cumTotal']);if(pri.bBot)continue;
   let team=255;if(pri.Team){const t=s.readObject(pri.Team,['TeamIndex','Score']);team=t.TeamIndex;if(team===0||team===1)teams.set(team,Number(t.Score)||0);}
   players.push({controller:pc.address,name:String(pri.PlayerName||'').trim(),team,desired:pri.DesiredTeam,alive,kills:pri._cumKills||0,deaths:pri._cumDeaths||0,score:pri._cumTotal||0});}
  // round wins: TeamInfo.Score through the players' team pointers (verified 2026-11-03: a round won by elimination
  // counted 0:1); a team without a player in the scan falls back to the team objects themselves (finite values only)
  if(!teams.has(0)||!teams.has(1))try{for(const t of s.liveObjects('AGP_TeamInfo',['TeamIndex','Score']).filter(levelObject)){const i=t.values.TeamIndex,v=Number(t.values.Score);
   if((i===0||i===1)&&!teams.has(i)&&Number.isFinite(v))teams.set(i,v);}}catch{}
  return {players,score:[teams.get(0),teams.get(1)]};};
 let lastScore=[0,0],tally=[0,0],played=0,inRound=false,aliveNow=[0,0],scoreAtRound=[0,0];
 const statsRows=players=>roster.map(r=>{const p=players.find(x=>lower(x.name)===lower(r.name));const b=baseStats.get(lower(r.name))||{kills:0,deaths:0,score:0};
  const st=p?{kills:Math.max(0,p.kills-b.kills),deaths:Math.max(0,p.deaths-b.deaths),score:Math.max(0,p.score-b.score)}:lastStats.get(lower(r.name))||{};
  return {name:r.name,team:r.team,present:connected(r.name),...st};});
 const lastStats=new Map();
 const names=t=>roster.filter(r=>r.team===t).map(r=>r.name).join(', ');
 const roundLog=[];
 const finish=(players,score,reason)=>{if(reported)return;reported=true;phase='over';
  const w=score[0]===score[1]?null:score[0]>score[1]?0:1;
  const msg=(w==null?`Match over: draw ${score[0]} - ${score[1]}`:`${names(w)} ${roster.filter(r=>r.team===w).length>1?'win':'wins'} the match ${score[w]} - ${score[1-w]}`)+(reason==='finished'?'':' ('+reason+')')+'. Results and Elo are in the launcher.';
  log(`match ${id}: ${msg}`);broadcast(msg);post({event:'result',score,reason,players:statsRows(players),rounds:roundLog});
  // everybody back to the launcher after 12 s (the winner can read it); the launcher shows the result (4 Nov: the
  // game went on after the deciding round)
  setTimeout(()=>{const s=getSession();if(!s?.callFunction)return;const gi=s.liveObjects('GameInfo',[]).filter(levelObject)[0];if(!gi)return;
   for(const p of read(s).players)try{s.callFunction(gi.address,'KickByController',{C:p.controller,Reason:msg.slice(0,120),bMaybeFail:false});}catch{}
   log(`match ${id}: players sent back to the launcher`);},12000).unref?.();};
 // every second, between engine ticks (aa-server's setInterval, like autoTeam)
 const step=()=>{const s=getSession();if(!s?.readObject||!roster||reported)return;
  const game=s.liveObjects('AGP_GameTeam',[]).filter(levelObject)[0];if(!game)return;const g=s.readObject(game.address,['RemainingTime']);
  const {players,score}=read(s);const now=Date.now();
  // roster lock: names not in the match, or another account behind the name, are kicked
  for(const p of players){const k=lower(p.name);if(kicked.has(p.controller))continue;const j=joined.get(k);
   // browser / desktop launcher players: the launcher account behind the relay address must be this name; native PC
   // clients (UDP gateway, no launcher session) get in with the roster name and the match password only
   // (a failed lookup, null, kicks nobody: only a definite other account, or no account at all on a browser socket)
   const who=j?.identity,wrong=!!(who&&trackerKey&&!who.native&&lower(who.account)!==k);
   const bad=teamOf(p.name)===undefined?'This server is reserved for a ranked match':wrong?'Sign in to the launcher with this player name to play this match':'';
   if(bad){kicked.add(p.controller);s.callFunction(s.liveObjects('GameInfo',[]).filter(levelObject)[0]?.address,'KickByController',{C:p.controller,Reason:bad,bMaybeFail:false});log(`match ${id}: kicked ${p.name} (${bad})`);}}
  const mine=players.filter(p=>teamOf(p.name)!==undefined&&!kicked.has(p.controller));
  // teams from the match
  for(const p of mine){const want=teamOf(p.name);if(p.team!==want&&p.desired!==want&&(p.team!==255||p.desired!==255)){const r=s.callFunction(game.address,'RequestChangeTeam',{Other:p.controller,Num:want});if(r.ok)log(`match ${id}: ${p.name} back to team ${'AB'[want]}`);}}
  const sc=[score[0]??lastScore[0],score[1]??lastScore[1]];if(sc[0]!==lastScore[0]||sc[1]!==lastScore[1])log(`match ${id}: team scores ${sc.join(':')}`);lastScore=sc;
  if(phase==='live')for(const p of mine){const b=baseStats.get(lower(p.name))||{kills:0,deaths:0,score:0};lastStats.set(lower(p.name),{kills:Math.max(0,p.kills-b.kills),deaths:Math.max(0,p.deaths-b.deaths),score:Math.max(0,p.score-b.score)});}
  if(phase==='warmup'){
   const inTeam=new Set(mine.filter(p=>p.team===teamOf(p.name)).map(p=>lower(p.name)));
   if(roster.every(r=>inTeam.has(lower(r.name)))){phase='restarting';cutAt=now;sawBreak=false;
    if(g.$state==='MatchInProgress'&&g.RemainingTime>10)s.setIntProperty(game.address,'RemainingTime',10);
    broadcast('All players are in: the ranked match starts with the next round (10 seconds).');log(`match ${id}: all players in, starting`);post({event:'live'});}
   else if(now-started>joinSeconds*1000){phase='over';reported=true;const present=roster.filter(r=>connected(r.name)).map(r=>r.name);log(`match ${id}: not everyone joined (${present.join(', ')||'nobody'})`);
    broadcast('Not every player joined in time: the match is cancelled.');post({event:'noshow',present});}
   return;}
  if(phase==='restarting'){if(g.$state!=='MatchInProgress')sawBreak=true;
   if((sawBreak&&g.$state==='MatchInProgress')||now-cutAt>60000){phase='live';liveAt=now;base=sc.slice();baseStats=new Map(mine.map(p=>[lower(p.name),{kills:p.kills,deaths:p.deaths,score:p.score}]));
    tally=[0,0];played=0;roundLog.length=0;inRound=g.$state==='MatchInProgress';scoreAtRound=sc.slice();
    log(`match ${id}: live, round wins counted from ${base.join(':')}`);broadcast(`Ranked match live: first to ${Math.floor(rounds/2)+1} round wins (${rounds} rounds at most).`);}
   return;}
  if(phase!=='live')return;
  // rounds: while one is on, who is alive; when it ends, the winner is the team the engine scored (TeamInfo.Score), else
  // the team still alive when the other is out (elimination: the engine's own score never moves here), else a draw
  if(g.$state==='MatchInProgress'){inRound=true;aliveNow=[0,1].map(t=>mine.filter(p=>p.team===t&&p.alive).length);}
  else if(inRound){inRound=false;played++;const d=[sc[0]-scoreAtRound[0],sc[1]-scoreAtRound[1]];
   const w=d[0]>d[1]?0:d[1]>d[0]?1:aliveNow[0]>0&&aliveNow[1]===0?0:aliveNow[1]>0&&aliveNow[0]===0?1:null;if(w!=null)tally[w]++;
   // the match page in the launcher shows the rounds: who won, who was still alive, the second of the match it ended
   roundLog.push({w,alive:aliveNow.slice(),t:Math.round((now-liveAt)/1000)});
   log(`match ${id}: round ${played} ${w==null?'draw':'won by team '+'AB'[w]} (alive ${aliveNow.join(':')}), ${tally.join(':')}`);
   if(w!=null&&tally[w]<=rounds/2)broadcast(`Round ${played}: ${names(w)} · ${tally[0]} - ${tally[1]} (first to ${Math.floor(rounds/2)+1})`);}
  if(!inRound)scoreAtRound=sc.slice();
  const wins=tally;
  if(wins[0]>rounds/2||wins[1]>rounds/2||played>=rounds)return finish(players,wins,'finished');
  // everybody gone (both teams) for forfeitSeconds: the match is abandoned (cancelled, no Elo, no penalty: usually a
  // server or client crash); one team gone: that team forfeits
  if(!roster.some(r=>connected(r.name))){if(!emptySince[2])emptySince[2]=now;if(now-emptySince[2]>forfeitSeconds*1000){phase='over';reported=true;log(`match ${id}: everybody left, abandoned`);post({event:'abandoned'});}return;}
  emptySince[2]=0;
  for(const t of [0,1]){const any=roster.some(r=>r.team===t&&connected(r.name));if(any)emptySince[t]=0;else if(!emptySince[t])emptySince[t]=now;
   if(emptySince[t]&&now-emptySince[t]>forfeitSeconds*1000){const w=wins.slice();w[1-t]=Math.max(w[1-t],w[t]+1);return finish(players,w,'forfeit');}}
  if(now-liveAt>(rounds*(timeLimit+1)+10)*60000)return finish(players,wins,'timeout');};
 fetchRoster();
 // Cross-play: native PC players join the same match server. Each reserved server gets its own public game ports next to
 // the public servers (native-ports.mjs: mmN -> 1718+2N, 1719+2N, 8778+N, so mm1 1720/1721/8779; or AAC_PUBLIC_PORT_BASE).
 // A match server that is neither mmN nor given a base takes browser players only. The engine keeps its own ports.
 const nativePortsFor=()=>/^mm\d{1,2}$/.test(env.AAC_SERVER_ID||'')||env.AAC_PUBLIC_PORT_BASE?nativePorts(env):{ports:[]};
 return {iniOverrides,onJoin,onLeave,teamOf,step,publishInfo:()=>({match:id,password:true,...nativePortsFor()}),phase:()=>phase};
}
