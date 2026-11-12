// Game server log lines -> structured events (docs/LOGGING.md). The dedicated server (aa-server.mjs) already prints
// what happens as text, the engine's own lines and ours ("pac: zibi kicked (...)", "control: map Bridge by zibi",
// "slow frame: ..."); the journal keeps those lines as they are. classify() names the ones worth searching for, so they
// also land in /var/log/aao285/game-<id>/ in the shared format (aaolog.mjs):
//   app.log       map changes, rounds, tick statistics and drops, engine errors, restarts
//   chat.log      what players say
//   security.log  kicks, bans, PAC kicks, staff admin logins, commands from the admin console
// Joins, leaves, start, stop and crashes are written by aa-server.mjs itself (it knows the address and the reason).
const WORTH=/^(Bringing Level|Beginning delayed|Recording round|AACChat |pac: |ban: |admin: |control: |slow frame: |alive |map change to |map restart: |restart requested|rotation: |server class: |team: |Critical)/;
const num=Number;
// context: {tickRate, players}; returns {stream, level, event, message, data} or null
export function classify(line,context={}){
 if(typeof line!=='string'||!WORTH.test(line))return null;
 let m;
 if((m=/^Bringing Level (\w+)\.myLevel up for play/.exec(line)))return m[1].toLowerCase()==='entry'?null:{stream:'app',level:'INFO',event:'map.change',message:`map ${m[1]} is up`,data:{map:m[1]}};
 if(/^Beginning delayed start/.test(line))return {stream:'app',level:'INFO',event:'round.prepare',message:'round preparation started',data:{players:context.players??null}};
 if(/^Recording round ended stat/.test(line))return {stream:'app',level:'INFO',event:'round.end',message:'round ended',data:{players:context.players??null}};
 if((m=/^AACChat (.{1,40}?): (.{0,200})$/.exec(line)))return {stream:'chat',level:'INFO',event:'chat.say',message:`${m[1].trim()}: ${m[2]}`,data:{name:m[1].trim(),text:m[2]}};
 if((m=/^pac: (.+) kicked \((.*)\)$/.exec(line)))return {stream:'security',level:'WARN',event:'player.kick',message:line,data:{name:m[1],reason:m[2],by:'pac'}};
 if((m=/^ban: (.+) kicked \((.*)\)$/.exec(line)))return {stream:'security',level:'WARN',event:'player.kick',message:line,data:{name:m[1],reason:m[2],by:'server ban'}};
 if((m=/^admin: (.+) \((\w+)\) (.+)$/.exec(line))){
  const [,name,role,what]=m;
  if(/^logged in as server admin/.test(what))return {stream:'security',level:/failed/.test(what)?'WARN':'INFO',event:/failed/.test(what)?'admin.login_failed':'admin.login',message:line,data:{name,role,by:/by chat/.test(what)?'chat':'join'}};
  if(/^admin login failed/.test(what))return {stream:'security',level:'WARN',event:'admin.login_failed',message:line,data:{name,role,by:'join'}};
  if(/^is a player again/.test(what))return {stream:'security',level:'INFO',event:'admin.logout',message:line,data:{name,role,by:'chat'}};
  return null;
 }
 if((m=/^control: (\w+)(?: (.+?))? by (.+)$/.exec(line)))return {stream:'security',level:'INFO',event:'admin.command',message:line,data:{action:m[1],target:m[2]||null,by:m[3]}};
 if((m=/^slow frame: (\d+) ms \(engine (\d+), control (\d+), ffa (\d+), ui (\d+)\) · gap before (\d+) ms · (\d+) player/.exec(line)))
  return {stream:'app',level:'WARN',event:'tick.slow',message:line,data:{ms:num(m[1]),engine:num(m[2]),control:num(m[3]),ffa:num(m[4]),ui:num(m[5]),gap:num(m[6]),players:num(m[7])}};
 if((m=/^alive · (\d+) ticks\/s · tick ([\d.]+) ms avg, (\d+) ms max/.exec(line))){
  const ticks=num(m[1]),players=context.players??0,want=context.tickRate||0;
  // a server with players that cannot hold its tick rate (under 85 %) is a problem players feel; an empty one sleeps on purpose
  const drop=players>0&&want>0&&ticks<want*0.85;
  return {stream:'app',level:drop?'WARN':'INFO',event:drop?'tick.drop':'tick.stats',message:drop?`tick rate ${ticks}/s, wanted ${want}/s with ${players} player(s)`:line,data:{ticks,avg:num(m[2]),max:num(m[3]),players,want}};
 }
 if((m=/^(?:map change to (\w+)|map restart): (server travel|restarting the server process)/.exec(line)))return {stream:'app',level:'INFO',event:'map.travel',message:line,data:{map:m[1]||null,how:m[2]}};
 if(/^restart requested from the admin panel/.test(line))return {stream:'app',level:'INFO',event:'server.restart_requested',message:line,data:null};
 if((m=/^rotation: (\d+) rounds played, next map (\w+)/.exec(line)))return {stream:'app',level:'INFO',event:'map.rotation',message:line,data:{rounds:num(m[1]),map:m[2]}};
 if((m=/^server class: (.+)$/.exec(line)))return {stream:'app',level:'INFO',event:'server.class',message:line,data:{class:m[1].split(/ [(·]/)[0],tracked:/stats tracked/.test(m[1])&&!/not tracked/.test(m[1])}};
 if((m=/^team: (.+) joined team (\d) automatically/.exec(line)))return {stream:'app',level:'INFO',event:'player.team',message:line,data:{name:m[1],team:num(m[2])}};
 if((m=/^Critical(?: Error)?: ?(.*)$/.exec(line)))return {stream:'app',level:'ERROR',event:'engine.critical',message:line,data:{text:m[1]}};
 return null;
}
// The glue used by aa-server.mjs: every printed line passes here; lines that classify() names are written.
export function createServerEvents(logger,context=()=>({})){
 const streams=new Map();const to=name=>{if(name==='app')return logger;let l=streams.get(name);if(!l)streams.set(name,l=logger.to(name));return l;};
 return {
  line(text){try{const e=classify(text,context());if(e)to(e.stream).log(e.level,e.event,e.message,e.data);return e;}catch{return null;}},
  emit(stream,level,event,message,data,fields){try{return to(stream).log(level,event,message,data,fields);}catch{return null;}},
 };
}
