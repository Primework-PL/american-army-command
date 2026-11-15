// America's Army 2.8.5 dedicated server, headless under Node: the original engine as Server.exe runs it in LAN mode
// (GIsClient=0, GIsServer=1), with game traffic through the launcher's UDP relay (/net) so browser players can join.
// Usage:
//   node aa-server.mjs [--map Urban_Assault] [--game AGP_Gameplay.AGP_GameTeamObjective] [--options ?MaxPlayers=24]
//                      [--relay ws://127.0.0.1:8767/net] [--root <game files dir>] [--tickrate 30] [--name "AAC Europe #1"]
// The game files root is the directory served as the launcher's game root (System/, Maps/, startup.wasm ...);
// default: $AAC_GAME_ROOT, else this directory. Lines typed on stdin run as server console commands (e.g. "getall
// PlayerReplicationInfo PlayerName"); "quit" stops the server.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath} from 'node:url';
import {testEngine} from './test-core.mjs';
import {rankGroup} from './rank-icons.mjs';
import {createFixtureDevice} from './d3d-fixture.mjs';
import {virtualNetwork,udpRelayLink} from './virtual-network.mjs';
import {createServerControl,readServerSettings,settingsPathOf,mapFiles} from './server-control.mjs';
import {createMapVote} from './map-vote.mjs';
import {mapsForKind,voteTitle,listTitle as kindListTitle} from './map-kinds.mjs';
import {createMatchMode,matchModeOn} from './match-mode.mjs';
import {nativePorts} from './native-ports.mjs';
import {createKillFeed} from './kill-feed.mjs';
import {createRoundStats} from './round-stats.mjs';
import {createFFA,ffaOn} from './ffa-mode.mjs';
import {createBots,botsOn} from './bots.mjs';
import {createGameUIState} from './game-ui-state.mjs';
import {createGameTracker} from './game-tracker.mjs';
import {serverLogger} from './aaolog-node.mjs';
import {createServerEvents} from './server-events.mjs';

const args=process.argv.slice(2);const arg=(name,fallback)=>{const i=args.indexOf('--'+name);return i>=0&&i+1<args.length?args[i+1]:fallback;};
const here=path.dirname(fileURLToPath(import.meta.url)); // URL.pathname gives '/C:/...' on Windows
const root=path.resolve(arg('root',process.env.AAC_GAME_ROOT||here));
// Settings saved from the admin panel (/opt/aac/servers/<AAC_SERVER_ID>.json: name, start map, rotation, round time,
// bans) win over the command line; see server-control.mjs.
const saved=matchModeOn()?{}:readServerSettings();
// The server key (official = tracked) from a file (owner, 6 Nov 2026: Deathmatch tracked): a server whose unit has no
// AAC_TRACKER_KEY can name the key file in its settings file (/opt/aac/servers/<id>.json "trackerKeyFile", e.g.
// /etc/aac/tracker.env, readable by the aac group). Scoreboard Preview has none, so it stays untracked.
const serverKey=(()=>{if(process.env.AAC_TRACKER_KEY)return process.env.AAC_TRACKER_KEY;if(process.env.AAC_SERVER_KEY)return process.env.AAC_SERVER_KEY;  /* third-party servers (server package): the key from play > Downloads > Host a server */ const f=saved.trackerKeyFile;if(typeof f!=='string'||!/^\/[\w./-]+$/.test(f))return '';
 try{const m=/^\s*AAC_TRACKER_KEY\s*=\s*"?([^"\s]+)"?\s*$/m.exec(fs.readFileSync(f,'utf8'));if(!m)console.error('tracker key file '+f+': no AAC_TRACKER_KEY');return m?m[1]:'';}
 catch(e){console.error('tracker key file '+f+': '+e.message);return '';}})();
// Server list (owner, 6 Nov 2026): kind = the launcher's "map - mode" line, order = the place in the list
const serverKind=(()=>{const k=String(saved.kind||process.env.AAC_KIND||'').toLowerCase();if(/^[a-z][a-z0-9]{1,11}$/.test(k))return k;  // letters + digits: es2
 return process.env.AAC_FFA==='1'?'ffa':process.env.AAC_MAP_VOTE==='1'?'mapvote':'standard';})();
const listOrder=(v=>v===undefined||v===null||v===''||!Number.isInteger(Number(v))?undefined:Number(v))(saved.order??process.env.AAC_LIST_ORDER);  // a ranked match server takes its map and name from the match only
// A saved start map whose file is not in the game root falls back to the unit's own map (9 Nov 2026: a vote saved
// Army_Raid, missing on the VDS, and pl1 crashed at every start until the settings file was fixed by hand).
const map=(()=>{const want=String(saved.map||'').replace(/\.aao$/i,''),own=arg('map','Urban_Assault').replace(/\.aao$/i,'');
 const files=mapFiles(root);if(want&&files&&!files.has(want.toLowerCase())){console.error(`saved map ${want} is not in the game root, starting ${own}`);return own;}
 return want||own;})();
// With the in-game UI (AAC_GAME_UI=1) the game class comes from the AAO285UI package: a game class inside the package is
// what puts the package into the connection's net package map, so AAOGameState (flags, tracker, tiers, Deathmatch list)
// can be replicated to the clients at all (DEVICE-LOG 7 Nov 00:50 and 8 Nov 01:30: a mutator added after level start
// does not; the clients never got the state since 6 Nov). AAOGame behaves exactly like AGP_GameTeamObjective.
// AAC_GAME (server env) overrides the game class: native clients on AAOGame lost their weapon on 8 Nov (owner test), so the
// production servers run the stock class with the skin until the client-side texture clear is in the package.
const game=arg('game',process.env.AAC_GAME||(process.env.AAC_GAME_UI==='1'?'AAO285UI.AAOGame':'AGP_Gameplay.AGP_GameTeamObjective'));
const extra=arg('options','');
const relay=arg('relay','ws://127.0.0.1:8767/net');
// 64 ticks a second (owner, 5 Nov 2026, advice of a 2.5 server developer: "tickrate 64, maxclientrate 20000"); empty servers
// sleep at AAC_IDLE_TICKRATE (see the main loop). --tickrate or AAC_TICKRATE override it.
const tickRate=Math.max(5,Math.min(120,Number(arg('tickrate',process.env.AAC_TICKRATE||'64'))||64));
if(!/^[A-Za-z0-9_]+$/.test(map)||!/^[A-Za-z0-9_.]+$/.test(game)||!/^(\?[A-Za-z0-9_.]+(=[A-Za-z0-9_.,\-]*)?)*$/.test(extra)){console.error('invalid --map, --game or --options');process.exit(2);}
const stamp=()=>new Date().toISOString().slice(11,19);
// The engine prints the server status ('<map>: <file> (N players)') every second; repeat it only when it changes.
// Structured log (docs/LOGGING.md): the lines below stay in the journal as text; the ones server-events.mjs names
// (map changes, rounds, chat, kicks, admin commands, tick drops) and the joins / leaves / start / stop / crashes written
// here also go to /var/log/aao285/game-<id>/ (AAC_LOG_DIR) as JSON lines in the shared format.
const LOG=serverLogger('game-'+(process.env.AAC_SERVER_ID||'local'),{stdout:false});
const events=createServerEvents(LOG,()=>({tickRate,players:addressName.size}));
// an error nobody caught ends the process as before; the monitor only writes it down first
process.on('uncaughtExceptionMonitor',(error,origin)=>{LOG.exception('server.crash',`${origin}: ${error?.message||error}`,error,{origin},undefined,'FATAL');});
process.on('exit',code=>{if(code===0)LOG.info('server.stop','server stopped',{code});else LOG.error('server.exit',`server ended with code ${code}`,{code});LOG.flush();});
let lastStatus='';const log=line=>{if(/\(\d+ players?\)$/.test(line)){if(line===lastStatus)return;lastStatus=line;}console.log(`[${stamp()}] ${line}`);events.line(line);};
// Leave messages: the relay tells us when each guest address last sent a packet. When the engine closes a player's
// connection, a recent packet means a normal exit (Exit in the launcher sends DISCONNECT); silence means the browser
// closed or crashed and the connection timed out: the other players get a "kicked: connection lost" line, like
// PunkBuster used to print. The name comes from the login lines the engine logs for that address.
const lastSeen=new Map(),addressName=new Map();let session=null,lastPacket=0;
// Somebody is on (or joining) this server: the periodic object-table scans below (honor, badges, teams, roster, kill feed,
// fast grenades) run only then; an empty server just sleeps (owner, 5 Nov 2026: CPU for smooth play).
const playersActive=()=>addressName.size>0||Date.now()-lastPacket<15000;globalThis.aacPlayersActive=playersActive;
// join order: the engine logs 'New Player <name>' for each login, then 'Evaluating incoming player IP' for each, so two
// players joining at once give name, name, address, address (4 Nov: with one pending name the first player was never
// seen and his team forfeited). Names wait in a queue; a name older than 30 s is dropped.
const pendingNames=[];
// Never call into the engine from its own log callback: messages are queued and sent between ticks (frame loop).
// Paced (9 Nov 2026): the original chat handler (AGP_ChatHandler.AllowsBroadcast) adds every message's length to
// SentText and drops ALL chat once it reaches 200 until the game clears it again (about once a second), so a burst of
// lines (the map list) vanished. At most SAY_BUDGET characters leave per 1.1 s; the rest waits for the next window.
const SAY_BUDGET=Math.max(60,Math.min(190,Number(process.env.AAC_SAY_BUDGET)||140));
const announcements=[];const broadcast=text=>{announcements.push(text);};let sayWindow=0,sayUsed=0;
const flushAnnouncements=()=>{const t=Date.now();if(t-sayWindow>=1100){sayWindow=t;sayUsed=0;}
 while(session&&announcements.length){const text=announcements[0];if(sayUsed>0&&sayUsed+text.length>SAY_BUDGET)break;
  announcements.shift();sayUsed+=text.length;try{session.exec('SAY '+text);}catch{}}};
// Round start countdown in the chat (owner 9 Nov 2026): "Beginning delayed start" is logged when the round enters its
// Mission Preparation Period (AGP_GameDeathMatch.StartMatch -> DelayedMatchInProgress) that lasts
// iDelayedRoundStartTimeSeconds (server-control AAC_ROUND_PREP, 7 s); 3, 2, 1 and ROUND STARTED follow in the flag's
// red, white and blue. Colours are the engine's text colour codes (ESC + R G B, never a 0 byte); AAC_CHAT_COLORS=0 sends
// plain text. Co-op maps have no preparation period (no log line, no countdown). AAC_ROUND_COUNTDOWN=0 turns it off.
const chatColor=(r,g,b)=>process.env.AAC_CHAT_COLORS==='0'?'':'\x1b'+String.fromCharCode(Math.max(1,r),Math.max(1,g),Math.max(1,b));
const RED=chatColor(225,45,45),WHITE=chatColor(255,255,255),BLUE=chatColor(80,125,255);
let countdownTimers=[],lastVoteHint=0;
const roundCountdown=()=>{for(const t of countdownTimers)clearTimeout(t);countdownTimers=[];
 if(process.env.AAC_ROUND_COUNTDOWN==='0'||!addressName.size)return;
 const prep=control.prepSeconds?.()||7,at=(s,text)=>{if(s>=0)countdownTimers.push(setTimeout(()=>{if(addressName.size)broadcast(text);},s*1000));};
 at(prep-3,`${RED}3`);at(prep-2,`${WHITE}2`);at(prep-1,`${BLUE}1`);at(prep,`${RED}ROUND ${WHITE}STARTED ${BLUE}- HOOAH!`);
 // map vote servers: how to vote, at most every 5 minutes, right after the start
 if(mapVote&&Date.now()-lastVoteHint>300000){lastVoteHint=Date.now();at(prep+2,mapVote.help());}};
let onLevelUp=()=>{},liveMap=map;
// Map census (AAC_MAP_CENSUS=1, 12 Nov 2026: which maps carry the game's own bots = co-op, which have ES2 objects):
// some seconds after a level is up, one 'census: {...}' line with the game class, the non-player controllers by class
// (NPC...Controller = the original AI) and the level's actors of the interesting kinds by class. Reads only.
const census=name=>{const s=session;if(!s?.liveObjects)return;const cls=o=>{try{return String(s.objectClass(o.address)||'');}catch{return '';}};
 const count=(list,pick)=>{const m={};for(const o of list){const k=pick(cls(o));if(k)m[k]=(m[k]||0)+1;}return Object.fromEntries(Object.entries(m).sort((x,y)=>y[1]-x[1]).slice(0,40));};
 const controllers=count(s.liveObjects('Controller',[]).filter(levelObject),c=>/HumanController|PlayerController/i.test(c)?'':c);
 const actors=count(s.liveObjects('Actor',[]).filter(levelObject),c=>/ES2|NPC|Civilian|VIP|Vehicle|HMMWV|CROWS|Javelin|Objective|PlayerStart|Mortar|Helicopter|Convoy/i.test(c)?c:'');
 const gi=s.liveObjects('GameInfo',[]).find(levelObject);
 log('census: '+JSON.stringify({map:name,game:gi?cls(gi):null,controllers,actors}));};
const watchLog=line=>{let m;
 if((m=/^Bringing Level (\w+)\.myLevel up for play/.exec(line))&&m[1].toLowerCase()!=='entry'){control.onLevel();mapVote?.onLevel();onLevelUp(m[1]);if(process.env.AAC_MAP_CENSUS==='1'){const lv=m[1];setTimeout(()=>{try{census(lv);}catch(e){log('census: failed '+e.message);}},Math.max(1000,Number(process.env.AAC_MAP_CENSUS_DELAY)||12000)).unref?.();}}
 else if(/^Beginning delayed start/.test(line)){if(!match)roundCountdown();}
 // a vote command typed in the game console (AAO285UI: AAOVoiceHud exec -> Mutate -> AAOBootstrap logs this line):
 // never in the chat, nobody else sees it. Only names that are on the server count.
 else if((m=/^AACCmd (.{1,40}?) :: (.{0,80})$/.exec(line))){const name=m[1].trim();if([...addressName.values()].some(n=>n.toLowerCase()===name.toLowerCase()))mapVote?.onCommand(name,m[2]);}
 // voice mutes / player reports from the Score page (AAOBootstrap 'AACAct', owner 15 Nov 2026): to the backend
 else if((m=/^AACAct (.{1,40}?) :: (.{1,80})$/.exec(line))){const name=m[1].trim();if([...addressName.values()].some(n=>n.toLowerCase()===name.toLowerCase()))serverAct(name,m[2]);}
 // player chat, one line per say / teamsay (the chat hook prints it; see map-vote.mjs)
 else if((m=/^AACChat (.{1,40}?): (.{0,200})$/.exec(line)))mapVote?.onChat(m[1].trim(),m[2]);
 else if(/^Recording round ended stat/.test(line))control.onRoundEnded(addressName.size>0);
 else if((m=/^New Player (.+?) id=/.exec(line))){const now=Date.now();while(pendingNames.length&&now-pendingNames[0].at>30000)pendingNames.shift();pendingNames.push({name:m[1],at:now});try{lookupHonor(m[1].trim());}catch{}}
 else if((m=/^Evaluating incoming player IP: "([\d.]+):\d+"/.exec(line))){const p=pendingNames.shift();if(p){addressName.set(m[1],p.name);events.emit('app','INFO','player.join',`${p.name} joined`,{name:p.name,address:m[1],players:addressName.size,map:liveMap});control.onJoin(p.name,m[1]).catch(()=>{});match?.onJoin(p.name,m[1]);}}
 else if((m=/^Close TcpipConnection ([\d.]+):\d+/.exec(line))){const ip=m[1],name=addressName.get(ip);addressName.delete(ip);if(!name)return;
  match?.onLeave(name);
  const idle=Date.now()-(lastSeen.get(ip)||0);const text=idle>8000?`${name} was kicked: connection lost (timed out)`:`${name} left the game`;console.log(`[${stamp()}] ${text}`);events.emit('app','INFO','player.leave',text,{name,address:ip,reason:idle>8000?'timed_out':'left',players:addressName.size,map:liveMap});broadcast(text);}};

// Files: async reads for startup, synchronous reads when the engine opens a file later (as the browser worker does).
// Same lookup order as the launcher server: this directory first, then the game root.
const resolveFile=n=>{for(const base of [here,root]){const p=path.resolve(base,n);if(!p.startsWith(base+path.sep))throw Error('Outside game root '+n);if(fs.existsSync(p))return p;}return path.resolve(root,n);};
const toArrayBuffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const read=async n=>{try{return toArrayBuffer(await fs.promises.readFile(resolveFile(n)));}catch{throw Error('Missing '+n);}};
const readSync=n=>{try{return toArrayBuffer(fs.readFileSync(resolveFile(n)));}catch{throw Error('Missing '+n);}};

let datagrams=null;
try{datagrams=await udpRelayLink(relay,{log});}
catch(error){console.error(`Relay ${relay} not reachable (${error.message}). Start the launcher server first.`);LOG.fatal('server.start_failed',`relay ${relay} not reachable: ${error.message}`,{relay});process.exit(1);}
{const on=datagrams.onReceive.bind(datagrams);datagrams.onReceive=fn=>on((src,...rest)=>{const t=Date.now();lastSeen.set(src.join('.'),t);lastPacket=t;return fn(src,...rest);});}
const network=virtualNetwork({log,datagrams,guestAddress:datagrams.address});
const address=datagrams.address.join('.');
log(`starting ${map} (${game}) as dedicated server, relay address ${address}:1716`);
events.emit('app','INFO','server.start',`starting ${map} (${game})`,{id:process.env.AAC_SERVER_ID||null,map,game,tickRate,address,pid:process.pid,node:process.version});

// Server settings: the original Default.ini with bRequireAuthorization off. Players are already signed in through the
// launcher; the original auth servers (autheast.login.americasarmy.com) are gone, so with it on every joining player
// waited ~25 s for "Authorization failed ... Allowing player in". AAC_REQUIRE_AUTH=1 keeps the original setting.
const setSectionKey=(text,section,key,value)=>{const lines=text.split(/\r?\n/);let inSec=false,done=false;
 for(let i=0;i<lines.length;i++){const h=/^\[(.+)\]\s*$/.exec(lines[i]);if(h){if(inSec&&!done){lines.splice(i,0,key+'='+value);done=true;break;}inSec=h[1]===section;continue;}
  if(inSec&&new RegExp('^'+key+'=','i').test(lines[i])){lines[i]=key+'='+value;done=true;}}
 if(!done)lines.push('['+section+']',key+'='+value);return lines.join('\r\n');};
// Server class, in-game admins and the admin-panel control channel (server-control.mjs).
const control=createServerControl({event:(...a)=>events.emit(...a),onIdentity:process.env.AAC_GAME_UI==='1'?((player,who)=>gameUI?.onIdentity(player,who)):null,currentMap:()=>liveMap,getSession:()=>session,log,getName:()=>serverName,serverId:process.env.AAC_SERVER_ID||arg('name',map),map,game,root,here,
 trackerKey:serverKey,launcherBase:(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,'')});
// Ranked match server (AAC_MATCH_ID from matchmaking): password, roster lock, match teams, result report (match-mode.mjs).
const match=matchModeOn()?createMatchMode({getSession:()=>session,log,broadcast,trackerKey:process.env.AAC_TRACKER_KEY||'',
 launcherBase:(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,''),levelObject:o=>levelObject(o)/* shared filter below: Entry, defaults, destroyed actors */}):null;
// Map vote on public servers (AAC_MAP_VOTE=1; map-vote.mjs): maplist / votemap / yes from the game console (private,
// 'AACCmd' lines in watchLog) or the chat, answers only to the player who asked, more than half of
// the players, then the normal live map change. Maps: settings voteMaps, else the rotation, else every map that loads.
const mapVote=process.env.AAC_MAP_VOTE==='1'&&!match?createMapVote({log,say:broadcast,tell:(name,lines)=>{control.tell(name,lines);},pageSize:Math.max(4,Math.min(20,Number(process.env.AAC_MAP_VOTE_PAGE)||10)),currentMap:()=>liveMap,
 maps:()=>{const s=control.settings()||{},known=control.knownMaps();const pick=l=>(Array.isArray(l)?l:[]).filter(m=>known.includes(m));
  // only maps of this server's kind (map-kinds.mjs, never mixed): Co-op = the AI maps, ES2 = the ES2 maps, every
  // other server the classic maps; a saved voteMaps list or rotation narrows it further
  const fit=l=>mapsForKind(l,serverKind);const v=fit(pick(s.voteMaps));if(v.length)return v;const r=fit(pick(s.mapRotation));return r.length?r:fit(known);},
 title:m=>voteTitle(m,serverKind),listTitle:kindListTitle(serverKind),
 players:()=>livePlayers().filter(p=>p.name&&!p.onlySpectator).length,
 change:m=>control.command({action:'map',map:m,by:'map vote'})}):null;
if(mapVote)log('map vote on (maplist / votemap / yes)');
// Kill feed (docs/KILL-FEED.md): one event per player kill from the original match log line AGP_GameInfo.Killed
// writes, sent to the relay ({kills:[...]}, kept per server, GET /api/kills) and logged as 'kill: A [weapon] B'; and
// every player chat line from the game's own chat log.
// AAC_KILL_FEED=0 turns the kill events off (the chat line stays).
const gameUI=process.env.AAC_GAME_UI==='1'?createGameUIState({getSession:()=>session,levelObject:o=>levelObject(o)/* shared filter below: Entry, defaults, destroyed actors */,log,freeForAll:process.env.AAC_FFA==='1',coop:serverKind==='coop'}):null;
// Tracker tab of the game menu (owner, 13 Nov 2026): players' questions (AAOTrackerLink) answered from the launcher
// backend's public tracker (game-tracker.mjs). AAC_GAME_TRACKER=0 turns it off.
const gameTracker=gameUI&&process.env.AAC_GAME_TRACKER!=='0'?(()=>{const base=(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,'');
 return createGameTracker({getSession:()=>session,levelObject:o=>levelObject(o),log,accountOf:id=>gameUI.accountOf(id),
  fetchJson:async path=>{const r=await fetch(base+path,{signal:AbortSignal.timeout(4000)});if(!r.ok)throw Object.assign(new Error('tracker '+r.status),{status:r.status});return r.json();}});})():null;
// Team voice (owner, 8 Nov 2026): who talks on this server, from the launcher backend (every client reports its own
// push-to-talk there), into AAOGameState.SpeakIds so the original ArmyOps.exe shows the speaker and the radio card too.
if(gameUI&&serverKey){const base=(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,'');let busy=false;
 setInterval(async()=>{if(busy||!session)return;busy=true;
  try{const r=await fetch(base+'/api/voice/talking?server='+encodeURIComponent(address),{headers:{'X-Tracker-Key':serverKey},signal:AbortSignal.timeout(2000)});
   if(r.ok)gameUI.setTalking((await r.json()).names||[]);}catch{}finally{busy=false;}},150).unref?.();}  // 150 ms: a row comes / goes within ~0.2 s of the key
// Score page actions (AACAct lines): "vmute <name>", "vunmute <name>", "vmuteall 0|1", "vmuteclear", "report <reason>
// <name>" -> POST /api/server/act (tracker key). The backend keeps the voice mutes per account (the launcher's voice
// follows them) and files reports for staff + Discord. One at a time per player, in order (a map's vmuteclear first).
const actQueue=[];let actBusy=false;
function serverAct(by,text){if(!serverKey||actQueue.length>200)return;actQueue.push({by,text:String(text)});if(!actBusy)drainAct();}
async function drainAct(){actBusy=true;const base=(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,'');
 try{while(actQueue.length){const a=actQueue.shift();
  try{const r=await fetch(base+'/api/server/act',{method:'POST',headers:{'X-Tracker-Key':serverKey,'Content-Type':'application/json'},body:JSON.stringify({server:address,by:a.by,text:a.text}),signal:AbortSignal.timeout(4000)});
   if(!r.ok)log(`act ${a.by}: ${a.text.split(' ')[0]} -> ${r.status}`);}catch(e){log(`act ${a.by}: ${e.message}`);}}}
 finally{actBusy=false;}}
// Server info tab (owner, 8 Nov 2026, design archive 9): rows from the launcher backend's view of this server, real data
// only (address players use, flag, class, tick rate, honor tracking, map vote, slots); refreshed every 30 s.
if(gameUI&&serverKey){const base=(process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker').replace(/\/api\/tracker\/?$/,'');
 const kinds={mapvote:'Map vote between maps',standard:'Fixed map rotation'};
 const infoTick=async()=>{try{const d=await (await fetch(base+'/api/servers',{headers:{'X-Tracker-Key':serverKey},signal:AbortSignal.timeout(5000)})).json();
   const me=(d.servers||[]).find(x=>x.address===address);if(!me)return;const rows=[];
   if(me.nativeAddress)rows.push('A|'+me.nativeAddress);if(me.country)rows.push('C|'+String(me.country).toUpperCase());
   rows.push('R|Honor|'+(me.tracked?'Enabled, counts to Personnel Jacket':'Not tracked on this server'));
   if(me.maxPlayers)rows.push('R|Player slots|'+me.maxPlayers);
   if(process.env.AAC_FFA==='1')rows.push('R|Mode|Free for all');else if(kinds[me.kind])rows.push('R|Map change|'+kinds[me.kind]);
   rows.push('R|Team voice|Push-to-talk V, own team only');
   rows.push('D|Version|2.8.5'+(me.classLabel?' ('+me.classLabel+' Server)':''));
   if(me.tickRate)rows.push('D|Tick rate|'+me.tickRate+' Hz');
   if(me.mode)rows.push('D|Mode|'+me.mode);
   gameUI.setInfo(rows);}catch{}};
 setTimeout(infoTick,8000);setInterval(infoTick,30000).unref?.();}
// Free-for-all (ffa-mode.mjs, AAC_FFA=1): instant respawn etc. on the stock team mode.
const ffa=ffaOn()?createFFA({getSession:()=>session,levelObject:o=>levelObject(o)/* shared filter below: Entry, defaults, destroyed actors */,log,
 settingsDir:(()=>{const f=settingsPathOf();return f?path.dirname(f):'';})(),mapName:()=>String(typeof liveMap!=='undefined'&&liveMap||map),say:t=>broadcast(t)}):null;
if(ffa)log('free-for-all mode on (AAC_FFA=1)');
// Deathmatch bots (bots.mjs, AAC_BOTS=<n> with AAC_FFA=1; server-only package AAOBots.u)
const bots=botsOn()?createBots({getSession:()=>session,levelObject:o=>levelObject(o),log,mapName:()=>String(typeof liveMap!=='undefined'&&liveMap||map),
 spotsDir:process.env.AAC_FFA_SPOTS_DIR||(()=>{const f=settingsPathOf();return f?path.dirname(f):'';})()}):null;
if(bots)log('deathmatch bots on: '+process.env.AAC_BOTS);
// Tracker medals (round-stats.mjs): headshots, grenade kills, kills in one round, from the same kill events.
const roundStats=createRoundStats({ffa:!!ffa});
const killFeed=createKillFeed({onRound:kind=>roundStats.onRound(kind),getSession:()=>session,log,levelObject:o=>levelObject(o)/* shared filter below: Entry, defaults, destroyed actors */,
 emit:ev=>{roundStats.onKill(ev);gameUI?.onKill(ev);if(process.env.AAC_KILL_FEED!=='0')datagrams?.kills?.([ev]);},
 // chat: the original chat log (bLogChats) -> the 'AACChat <name>: <text>' line watchLog gives to the map vote
 onChat:(name,text)=>{const line=`AACChat ${name}: ${text}`;log(line);try{control.onChat?.(name,text);}catch{}try{ffa?.onChat(name,text);}catch{}try{watchLog(line);}catch{}}});
const serverName=String(saved.name||arg('name',`AAC ${map.replace(/_/g,' ')}`)).slice(0,60).replace(/[\r\n]/g,' ');
let armyOps=null;
if(process.env.AAC_REQUIRE_AUTH!=='1'){try{armyOps=fs.readFileSync(resolveFile('Default.ini'),'latin1');
 for(const sec of ['AGP_Gameplay.AGP_GameMultiPlayer','AGP_Gameplay.AGP_GameTeamObjective'])armyOps=setSectionKey(armyOps,sec,'bRequireAuthorization','False');
 // A player whose browser closed or crashed leaves after 30 s instead of the original 180 s (the slot frees quickly);
 // first connects keep a long timeout, browser map loads take time.
 // Network update rate and bandwidth (2.8.5 defaults: 20 updates a second, 10000 / 15000 bytes per client): the engine sends
 // every tick and up to MaxClientRate bytes/s per player. The engine gives a connection NetSpeed/TickRate bytes per tick
 // (UNetConnection QueuedBits), one packet is at most 512 bytes: 20000 at 64 ticks is 312 bytes a tick, so a client got a
 // packet only every other tick (7 Nov 2026, task 36). Default: one full packet every tick (tickRate x 512, at least 20000);
 // the launcher's 'high' network speed asks for 32768, the player's ConfiguredInternetSpeed is clamped to this cap.
 {const rate=String(process.env.AAC_CLIENT_RATE||Math.max(20000,tickRate*512));for(const [k,v] of [['NetServerMaxTickRate',String(tickRate)],['LanServerMaxTickRate',String(tickRate)],['MaxClientRate',rate],['MaxInternetClientRate',rate]])armyOps=setSectionKey(armyOps,'IpDrv.TcpNetDriver',k,v);}
 armyOps=setSectionKey(armyOps,'IpDrv.TcpNetDriver','ConnectionTimeout',process.env.AAC_CONNECTION_TIMEOUT||'30.0');armyOps=setSectionKey(armyOps,'IpDrv.TcpNetDriver','InitialConnectTimeout','600.0');
 // Round length in minutes (owner: 3 for now, later per server from the admin console).
 for(const sec of ['AGP_Gameplay.AGP_GameTeamObjective','Engine.GameInfo'])armyOps=setSectionKey(armyOps,sec,'TimeLimit',process.env.AAC_TIME_LIMIT||(ffaOn()?'20':'3'));
 // free-for-all: one match = one round (owner: no 3-minute rounds, 20 minutes, winner by kills)
 if(ffaOn())for(const sec of ['AGP_Gameplay.AGP_GameDeathMatch','AGP_Gameplay.AGP_GameTeamObjective'])armyOps=setSectionKey(armyOps,sec,'RoundsPerMatch','1');
 armyOps=control.iniOverrides(armyOps,setSectionKey);if(match)armyOps=match.iniOverrides(armyOps,setSectionKey);
 // Team balance (owner, 5 Nov 2026: players choose their team themselves, but never onto the bigger team; equal teams =
 // free choice), with the game's own rules: bPlayersBalanceTeams sends a request to the smaller team
 // (AGP_GameTeam.PickTeam -> GetSmallerTeamIndex), bNeverAutoBalance off, teams evened between rounds.
 // Free-for-all keeps all players on one team, so it stays off there; AAC_TEAM_BALANCE=0 turns it off.
 if(!ffa&&process.env.AAC_TEAM_BALANCE!=='0')for(const sec of ['AGP_Gameplay.AGP_GameTeamObjective','AGP_Gameplay.AGP_GameTeam'])
  for(const [k,v] of [['bPlayersBalanceTeams','True'],['bNeverAutoBalance','False'],['bAutoBalanceBetweenRounds','True']])armyOps=setSectionKey(armyOps,sec,k,v);
 // Keep original/native scoreboard metadata identical to the browser listing in every mode.
 // FFA clients also use this name to identify Deathmatch / FFA (gpu-init-worker watchFFA).
 armyOps=setSectionKey(armyOps,'Engine.GameReplicationInfo','ServerName',serverName);
 if(process.env.AAC_GAME_PASSWORD&&!match)armyOps=setSectionKey(armyOps,'Engine.AccessControl','GamePassword',process.env.AAC_GAME_PASSWORD);}
 catch(e){log('settings: Default.ini not readable, original settings kept ('+e.message+')');armyOps=null;}}

if(gameUI){
 if(!armyOps)throw new Error('Game UI needs readable Default.ini');
 armyOps=armyOps.replace(/^(\[Engine\.GameEngine\][^\r\n]*)(\r?\n)/m,'$1$2ServerPackages=AAO285UI$2');
}

// No mutator on the URL (6 Nov 2026): any ?Mutator= - even one that does nothing - kept every spawn weapon in
// WaitingForReplication (no rifle, "Reload", no fire; MAC + PC A/B). game-ui-state.mjs adds AAOBootstrap with
// GameInfo.AddMutator once the level runs (weapons fine, AAOGameState spawned; MAC test 6 Nov 18:00).
const uiOptions=extra;
const graphicsBackend={source:'Dedicated server: no rendering',available:()=>true,createDevice:parameters=>createFixtureDevice(parameters)};
try{
 const r=await testEngine(read,undefined,{network,graphicsBackend,readSync,extraHeapMB:Number(process.env.AAC_EXTRA_HEAP_MB||512),map:`${map}?game=${game}${uiOptions}?dedicated`,interactive:true,onLog:line=>{log(line);try{watchLog(line);}catch{}},onMatchLog:(file,bytes)=>killFeed?.onMatchLog(file,bytes),iniOverrides:armyOps?{'ArmyOps.ini':armyOps}:{},
  executionBudgetMs:3600000,executionBudgetNow:()=>{const t=process.cpuUsage();return (t.user+t.system)/1000;}});
 session=r.interactive;if(!session)throw Error('engine did not reach the live loop: '+(r.status||'unknown'));
}catch(error){console.error('Server failed to start: '+error.message.slice(0,2000));LOG.exception('server.start_failed','Server failed to start: '+error.message.slice(0,500),error,{map,game},undefined,'FATAL');process.exit(1);}

const sockets=session.sockets?session.sockets():null;
log(`server running at ${address}:1716 · sockets ${JSON.stringify(sockets?.sockets?.map(s=>s.type+' '+s.local)||[])}`);
control.prepare();
const nativePortsOrWarn=()=>{const p=nativePorts();if(p.error)log('native PC clients: '+p.error+', no public UDP ports');return {ports:p.ports,...(p.portMap?{portMap:p.portMap}:{})};};
// The listing follows the map the server runs: after a live map change (admin panel, map rotation, RestartMap) the
// server publishes itself again with the new map (watchLog sees the level come up).
// Game password (the lock in the server list): AAC_GAME_PASSWORD at start ([Engine.AccessControl] GamePassword), and
// the engine's own value read every 5 s, so a password set or cleared later (the original in-game admin panel,
// "admin set Engine.AccessControl GamePassword ...") changes the listing too. Only "has a password" is published.
let livePassword=!!process.env.AAC_GAME_PASSWORD,passwordAt=0;
const watchPassword=now=>{if(now<passwordAt)return;passwordAt=now+5000;
 try{const ac=session.liveObjects('AccessControl',[]).find(o=>!/\.Default__/.test(o.path));if(!ac)return;
  const on=!!String(session.readObject(ac.address,['GamePassword']).GamePassword||'');
  if(on!==livePassword){livePassword=on;log('game password '+(on?'set':'cleared')+': listed again');publishFor(liveMap).catch(e=>log('republish: '+e.message));}}catch{}};
const publishFor=m=>datagrams.publish({...control.publishInfo(),name:serverName,map:m,game,tickRate,kind:serverKind,order:listOrder,maxPlayers:Number((/MaxPlayers=(\d+)/i.exec(extra)||[])[1])||24,password:livePassword||/\?GamePassword=/i.test(extra),
 // Native PC players: every public server on one machine needs its own public UDP ports (all of them on
 // 1716/1717/8777 gave the ports to the last one started, PC 4 Nov). AAC_PUBLIC_PORT_BASE=<game port> in the server's
 // env (pl2: 1718 -> 1718, 1719, 8778); without it 1716/1717/8777 (pl1). See native-ports.mjs.
 ...(match?{}:nativePortsOrWarn()),
 // match servers: their own native ports per mmN (match-mode.mjs), hidden from the list
 ...(match?{...match.publishInfo(),maxPlayers:Number(process.env.AAC_MAX_PLAYERS)||2}:{})});
const ports=await publishFor(map);
onLevelUp=m=>{if(m.toLowerCase()===liveMap.toLowerCase())return;liveMap=m;setTimeout(()=>publishFor(m).then(()=>log(`listed again with map ${m}`)).catch(e=>log('republish: '+e.message)),0);};
log(`listed as "${serverName}" · browser players join with launcher.html?map=${address} · native PC clients: ${ports?Object.entries(ports).map(([k,v])=>k+'->'+v).join(', '):'no public UDP ports'}`);

control.fetchClass(address);control.startHttp();

// Stats tracker: every 15 s the original engine's per-player counters (PlayerReplicationInfo._cum*, the same numbers
// the game shows on its scoreboard and used for Honor) are read with console queries and posted to the launcher backend
// (tracker.py adds the differences to the players' jackets; it applies the minimum-players rule). Needs AAC_TRACKER_KEY.
const trackerKey=serverKey,trackerUrl=process.env.AAC_TRACKER_URL||'http://127.0.0.1:8767/api/tracker';
const ROUND=[['Score_Total','total'],['Score_Objectives','objectives'],['Score_Leadership','leadership'],['Score_ROE','roe']];
const CUM={_cumTotal:'total',_cumKills:'kills',_cumDeaths:'deaths',_cumObjectives:'objectives',_cumLeadership:'leadership',_cumWins:'wins',_cumROE:'roe',_cumRounds:'rounds'};
// One walk of the object table for every field (7 Nov 2026): this used to be 16 console GETALL commands every 15 s,
// each a full pass over ~55k objects with text output - about 120 ms with the event loop blocked, 8 lost ticks at 64,
// visible as "gap before ~120 ms" slow frames every 15 s ("bullets don't arrive", OWNER-TASKS 36).
const trackerRead=()=>{const props=['PlayerName','bIsSpectator','bBot','Team',...Object.keys(CUM),...ROUND.map(([k])=>k),'bDeleteMe'];
 const pris=session.liveObjects('PlayerReplicationInfo',props).filter(levelObject).filter(o=>String(o.values.PlayerName||'').trim());
 if(!pris.length)return null;
 const title=session.liveObjects('LevelInfo',['Title']).filter(levelObject).map(o=>o.values.Title).find(Boolean)||map.replace(/_/g,' ');
 // team 0 / 1 for the match roster (tracker.py _log_match); null before the player picked a side
 const teamOf=v=>{try{const t=typeof v.Team==='number'&&v.Team&&session.readObject?session.readObject(v.Team,['TeamIndex']).TeamIndex:null;return t===0||t===1?t:null;}catch{return null;}};
 const players=pris.map(({values:v})=>{const name=String(v.PlayerName).trim();return {name,spectator:!!v.bIsSpectator,bot:!!v.bBot,team:teamOf(v),
   cum:{...Object.fromEntries(Object.entries(CUM).map(([k,key])=>[key,Number(v[k])||0])),...(({best,...c})=>c)(roundStats.of(name))},best:roundStats.of(name).best,
   round:Object.fromEntries(ROUND.map(([k,key])=>[key,Number(v[k])||0]))};});
 // mode 'ffa': a deathmatch server; tracker.py keeps its stats apart (owner, 6 Nov 2026)
 return {server:serverName,address,map:title,players,config:control.publishInfo().config,...(ffaOn()?{mode:'ffa'}:{})};};
if(trackerKey)setInterval(async()=>{try{const report=trackerRead();if(!report||!report.players.length)return;
  const res=await fetch(trackerUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Tracker-Key':trackerKey},body:JSON.stringify(report)});
  if(!res.ok)log('tracker: HTTP '+res.status);}catch(e){log('tracker: '+e.message);}},15000).unref?.();
else log('tracker off (no AAC_TRACKER_KEY)');

// Honor: the game shows PlayerReplicationInfo.GetHonor(), which returns the replicated _iTrust (the honor the original
// auth servers sent at login; without them every player gets the engine's 15). The server sets each player's _iTrust to
// the honor of his account profile (launcher /api/stats/player/<name> -> stats.honor.level) and re-applies it every 3 s,
// so the scoreboard of every client shows the same number as the profile page. Profiles are re-read every 60 s.
// The profile is already fetched at "New Player <name>" (login) and the check runs every second, so a joining player
// has his real honor before his map has loaded, not the engine's 15 for a few seconds (owner, 4 Nov).
const honorApi=process.env.AAC_HONOR_URL||trackerUrl.replace(/\/api\/tracker\/?$/,'/api/stats/player/');
const honorCache=new Map(),honorPending=new Set();
const lookupHonor=name=>{const hit=honorCache.get(name);if((hit&&Date.now()-hit.at<60000)||honorPending.has(name))return;honorPending.add(name);
 fetch(honorApi+encodeURIComponent(name),{signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).then(d=>{const level=Number(d?.stats?.honor?.level);
  if(Number.isFinite(level)&&level>=0)honorCache.set(name,{level:Math.round(level),badge:d?.badge||null,at:Date.now()});else if(hit)hit.at=Date.now();})
  .catch(()=>{}).finally(()=>honorPending.delete(name));};
const priDiag=new Map();
// One walk of the object table a second for honor AND badge (7 Nov 2026: they were two; every walk is ~10 ms on the
// main thread between ticks). Destroyed PRIs (bDeleteMe) are skipped.
const badgeSyncOn=process.env.AAC_BADGE_SYNC!=='0';
const honorSync=()=>{if(!session?.liveObjects)return;
 for(const pri of session.liveObjects('PlayerReplicationInfo',['PlayerName','_iTrust','_Group','bDeleteMe','bBot'])){const name=String(pri.values.PlayerName||'').trim();
  if(!name||pri.values.bDeleteMe||/^Entry\./i.test(pri.path)||pri.values._iTrust===undefined)continue;
  // Deathmatch bots (bots.mjs, owner 9 Nov 2026: "wszyscy po 100 honor"): fixed honor, no account lookup
  if(pri.values.bBot){const b=Number(process.env.AAC_BOT_HONOR||100);if(pri.values._iTrust!==b)session.setIntProperty(pri.address,'_iTrust',b);continue;}
  lookupHonor(name);const want=honorCache.get(name)?.level;
  if(badgeSyncOn)badgeSync(pri,name);
  // Diagnostics (owner, 5 Nov 2026: "I see the others in the Score table but not myself"): what the stock scoreboard reads,
  // logged at join and when it changes.
  try{const d=session.readProperties(pri.address,['_Group','bAdmin','bIsSpectator','bOnlySpectator','bIsBot','Team','bWaitingPlayer','bOutOfLives','bReadyToPlay']);
   const key=JSON.stringify(d);if(priDiag.get(name)!==key){priDiag.set(name,key);log(`pri: ${name} ${key}`);}}catch{}
  if(want===undefined||pri.values._iTrust===want)continue;const r=session.setIntProperty(pri.address,'_iTrust',want);
  if(r.ok)log(`honor: ${name} ${r.old} -> ${want}`);else log(`honor: ${name}: ${r.error}`);}};
if(process.env.AAC_HONOR_SYNC!=='0')setInterval(()=>{if(!playersActive())return;try{honorSync();}catch(e){log('honor: '+e.message);}},1000).unref?.();

// Scoreboard badge (owner, 4 Nov): the in-game scoreboard (Esc / F1, AGP_Interface.AAScoreboard_TeamSummary) draws,
// after the class icons, one group icon per player: AATeamList.Group[PRI.GetGroup()], where PlayerReplicationInfo._Group
// is the replicated byte the original auth servers set from the jacket. Stock icons in T_AA2_UI: 1 Dev Team, 2 Army Dev
// Team, 4 Beta Tester, 5 U.S. Army Active, 9 Navy, 10 Air Force, 11 Marine, 12 Coast Guard, 22 EvenBalance, 23 AACM,
// 24 Volunteers. There is no text field next to the name (only PlayerName).
// Owner decision (final, 4 Nov): every player shows his RANK icon, the owner and developers the rank icon with the DEV
// mark (one combined texture, the slot holds one icon), no ADMIN / MOD icons. Values from rank-icons.mjs: 25..37 rank,
// 38..50 rank + DEV, by the profile's honor (aac_stats.RANKS). Those textures exist only in browser clients
// (Textures/AAO285_Ranks.utx, appended to the array at run time); native ArmyOps.exe draws no icon for them.
// Side effects of the value (UnrealScript, checked 4 Nov): 1/2/3/7/20 make PRI.SuperUser() true (devkick, admin
// spectator check: both only with IsRequireAuthorization, off on our servers); 1/20 skip the "CHEATER" kick in
// ServerSetINISetting for admins; 25..50 have none. The client check in HumanController.PlayerTick ("Failure: BG", the
// saved jacket's group vs the replicated one) only runs when the server is an authorized one (bIsAuthorizedServer from
// Level.IsAuthorizedServer(), false on our servers), so a changing rank cannot trigger it.
// The badge comes with the profile the honor sync already fetches (stats API badge {role, tag, dev}, stats.honor.level).
// AAC_BADGE_GROUPS sets a fixed group per role instead, e.g. "dev=1" (the stock Dev Team icon, also seen by native
// clients) or "admin=23,mod=24" (keys: dev, owner, admin = Game/Head Admin, mod = Moderator/Chat Mod, rank = everyone
// else; "rank=0" turns the rank icons off). AAC_BADGE_SYNC=0 leaves _Group alone.
const badgeGroups={};
for(const part of String(process.env.AAC_BADGE_GROUPS||'').split(',')){const [k,v]=part.split('=').map(x=>x.trim());if(k&&/^\d+$/.test(v||''))badgeGroups[k]=Math.min(255,Number(v));}
const badgeGroup=hit=>{const b=hit?.badge,role=b?.role||'';
 const key=b?.dev?'dev':role==='owner'?'owner':/^(game_admin|head_admin)$/.test(role)?'admin':/^(moderator|chat_mod)$/.test(role)?'mod':'rank';
 if(key in badgeGroups)return badgeGroups[key];if(key!=='dev'&&key!=='owner'&&'rank' in badgeGroups)return badgeGroups.rank;
 return rankGroup(hit?.level,key==='dev'||key==='owner');};
// called from honorSync's walk for every live PRI (pri.values: PlayerName, _iTrust, _Group)
function badgeSync(pri,name){if(pri.values._Group===undefined)return;const hit=honorCache.get(name);if(!hit)return;
 const want=badgeGroup(hit);if(pri.values._Group===want)return;const r=session.writeProperty(pri.address,'_Group',want);
 if(r.ok)log(`badge: ${name} group ${pri.values._Group} -> ${want}`);else log(`badge: ${name}: ${r.error}`);}

// Live players, read from the engine's own objects (between ticks): every HumanController of the running level with
// its PlayerReplicationInfo (name, team, honor _iTrust, match counters _cumKills/_cumDeaths/_cumTotal) and team state.
// Entry.* (the empty start level), class defaults and DESTROYED actors are skipped: a controller whose connection was
// closed is bDeleteMe until the next garbage collection (a dedicated server collects only at a map change), but it is
// still in the object table with its PRI intact (7 Nov 2026: 6 controllers for 2 players; the roster, the team balance
// and the map-vote majority counted the ghosts).
const levelObject=o=>!/^Entry\./i.test(o.path)&&!/\.Default__/.test(o.path)&&!o.values?.bDeleteMe;
const livePlayers=()=>{if(!session?.readObject)return [];const out=[];
 for(const pc of session.liveObjects('HumanController',['bDeleteMe']).filter(levelObject)){const c=session.readObject(pc.address,['PlayerReplicationInfo','bPBChecked','Pawn']);if(!c.PlayerReplicationInfo)continue;
  const pri=session.readObject(c.PlayerReplicationInfo,['PlayerName','Team','DesiredTeam','bOnlySpectator','bBot','_iTrust','_cumKills','_cumDeaths','_cumTotal']);if(pri.bBot)continue;
  const team=pri.Team?session.readObject(pri.Team,['TeamIndex']).TeamIndex:255;
  out.push({controller:pc.address,state:c.$state,checked:c.bPBChecked,pawn:!!c.Pawn,name:String(pri.PlayerName||'').trim(),team,desired:pri.DesiredTeam,onlySpectator:!!pri.bOnlySpectator,
   honor:pri._iTrust,kills:pri._cumKills||0,deaths:pri._cumDeaths||0,score:pri._cumTotal||0});}
 return out;};

// Teams. The original join flow: the player arrives as a spectator (team 255) with the team menu open, and the match
// (AGP_GameDeathMatch state PendingMatch) only starts once a ready player has asked for team 0 or 1
// (PRI.DesiredTeam). A player who does not click JOIN, or whose click never reaches the server, keeps everyone
// waiting. So the server asks for him: a spectator who has not chosen (DesiredTeam 255, not "Spectate" = bOnlySpectator)
// is put on the smaller team (team 0 on a tie) through the original AGP_GameTeam.RequestChangeTeam(Other, Num), the
// same function the menu's JOIN reaches; the menu still works for switching (applied at the next round, as in AA).
// A player who joins an empty side while the other side plays alone mid-round would wait for the round to end, so the
// round is shortened to AAC_AUTO_TEAM_RESTART seconds (default 10; through the game's own RemainingTime countdown) and
// the 1v1 starts right after. AAC_AUTO_TEAM=0 turns all of this off; AAC_AUTO_TEAM_DELAY (seconds, see below) is the
// time after joining before the server chooses.
// Owner, 5 Nov 2026: "we choose the team ourselves": a player who has not chosen is put on a team only when the round
// is about to start: before a round after AAC_AUTO_TEAM_DELAY (default 20 s), during a round in its last
// AAC_AUTO_TEAM_LAST seconds (default 15; he plays from the next round). Free-for-all: at once (2 s), everyone on team 0.
const autoTeamLast=Math.max(0,Number(process.env.AAC_AUTO_TEAM_LAST??15));
const autoTeamDelay=Math.max(0,Number(process.env.AAC_AUTO_TEAM_DELAY??(ffaOn()?2:20)))*1000,autoTeamRestart=Math.max(3,Number(process.env.AAC_AUTO_TEAM_RESTART||10));
const autoTeamFirstSeen=new Map();let autoTeamRoundCut=false;
const WAITING_STATES=new Set(['ValidatePB','ServerAuthorizePlayer','FailedAuthorization']);
const autoTeam=()=>{if(!session?.callFunction||!session.readObject)return;
 const game=session.liveObjects('AGP_GameTeam',[]).filter(levelObject)[0];if(!game)return;
 const waiting=!!session.readObject(game.address,['bWaitingToStartMatch']).bWaitingToStartMatch;const players=livePlayers();const now=Date.now();const live=new Set(players.map(p=>p.controller));
 for(const k of autoTeamFirstSeen.keys())if(!live.has(k))autoTeamFirstSeen.delete(k);
 const size=[0,0];for(const p of players){const t=p.team<2?p.team:p.desired;if(t===0||t===1)size[t]++;}
 const gameNow=session.readObject(game.address,['RemainingTime']);
 if(!autoTeam.logged){autoTeam.logged=1;const f=session.readObject(game.address,['bPlayersBalanceTeams','bNeverAutoBalance','bAutoBalanceBetweenRounds','TimeLimit','RoundsPerMatch']);log('teams: balance '+JSON.stringify(f));}
 // test only: a player who has not chosen asks for team 0 (West) after 5 s, as the menu's JOIN would
 if(process.env.AAC_TEAM_TEST_WEST==='1')for(const p of players){if(p.team===255&&p.desired===255&&!p.onlySpectator&&p.checked&&!autoTeam['t'+p.controller]&&now-(autoTeamFirstSeen.get(p.controller)||now)>5000){autoTeam['t'+p.controller]=1;
  session.callFunction(game.address,'RequestChangeTeam',{Other:p.controller,Num:0});setTimeout(()=>{const q=livePlayers().find(x=>x.controller===p.controller);log('team test: '+p.name+' asked for West (0) -> team '+(q?q.team:'?')+' desired '+(q?q.desired:'?'));},1500);}}
 for(const p of players){if(!autoTeamFirstSeen.has(p.controller))autoTeamFirstSeen.set(p.controller,now);
  if(p.team!==255||p.desired!==255||p.onlySpectator||!p.checked||WAITING_STATES.has(p.state)||now-autoTeamFirstSeen.get(p.controller)<(match?2000:autoTeamDelay))continue;
  if(!ffa&&!match&&gameNow.$state==='MatchInProgress'&&!(gameNow.RemainingTime<=autoTeamLast))continue;// mid-round: he chooses; near the end he is placed
  // free-for-all: everyone on team 0 (the clients show every other player as an enemy, ffa-mode.mjs / watchFFA)
  const want=match?.teamOf(p.name);const num=ffa?0:want!==undefined?want:size[1]<size[0]?1:0,emptyBefore=size[num]===0,otherPlays=!ffa&&size[1-num]>0;
  const r=session.callFunction(game.address,'RequestChangeTeam',{Other:p.controller,Num:num});
  if(!r.ok){log(`team: ${p.name}: ${r.error}`);continue;}
  size[num]++;log(`team: ${p.name} joined team ${num} automatically (teams ${size[0]}:${size[1]})`);
  if(emptyBefore&&otherPlays&&!waiting)autoTeamRoundCut=true;}
 if(autoTeamRoundCut){const g=session.readObject(game.address,['RemainingTime','bWaitingToStartMatch']);
  if(g.$state==='MatchInProgress'){autoTeamRoundCut=false;
   if(g.RemainingTime>autoTeamRestart){session.setIntProperty(game.address,'RemainingTime',autoTeamRestart);log(`team: both sides have players, new round in ${autoTeamRestart} s`);broadcast(`Both teams have players now: new round in ${autoTeamRestart} seconds`);}}
  else if(g.$state!=='DelayedMatchInProgress')autoTeamRoundCut=false;}
 // Nobody alive (owner, 4 Nov: "nobody spawned" on SF Snake Plain): the round runs from the server start even with no
 // one on it (Coop: 20 min against the NPCs), and whoever joins mid-round waits as a spectator ("Locating this player
 // will take a moment") until it ends. When players are on a team but none of them has a body for 5 s, the round is
 // cut to AAC_AUTO_TEAM_RESTART seconds so they spawn in the next one. Ranked matches keep their own rules.
 if(!match){const g=session.readObject(game.address,['RemainingTime']);const onTeams=players.filter(p=>p.team===0||p.team===1);
  if(g.$state==='MatchInProgress'&&onTeams.length&&!onTeams.some(p=>p.pawn)){autoTeamNoneAlive=autoTeamNoneAlive||now;
   if(now-autoTeamNoneAlive>5000&&g.RemainingTime>autoTeamRestart){session.setIntProperty(game.address,'RemainingTime',autoTeamRestart);autoTeamNoneAlive=0;
    log(`team: nobody alive in a running round, new round in ${autoTeamRestart} s`);broadcast(`New round in ${autoTeamRestart} seconds: get ready to deploy`);}}
  else autoTeamNoneAlive=0;}};
let autoTeamNoneAlive=0;
// Player slots (owner, 8 Nov 2026: "serwer jest na 24 osoby"): the list always said 24 (publishFor), but the game kept
// the ini's MaxPlayers=16, so the 17th player was refused and the Team tab showed 8 per team. The game's MaxPlayers is
// set to the listed number on every level (a map change reloads the ini value); MaxTeamSize (13 on Urban Assault) stays.
const wantMaxPlayers=Number((/MaxPlayers=(\d+)/i.exec(extra)||[])[1])||24;
setInterval(()=>{try{if(!session?.liveObjects)return;const g=session.liveObjects('GameInfo',[]).filter(levelObject)[0];if(!g)return;
 const v=session.readProperties(g.address,['MaxPlayers']).MaxPlayers;if(typeof v==='number'&&v!==wantMaxPlayers){const r=session.setIntProperty(g.address,'MaxPlayers',wantMaxPlayers);log(`max players ${v} -> ${wantMaxPlayers}${r?.ok===false?': '+r.error:''}`);}}catch(e){}},2000).unref?.();
if(process.env.AAC_AUTO_TEAM!=='0')setInterval(()=>{if(!playersActive())return;try{autoTeam();}catch(e){log('team: '+e.message);}},1000).unref?.();
if(match)setInterval(()=>{try{match.step();}catch(e){log('match: '+e.message);}},1000).unref?.();

// Connected players for the relay's server list: names (launcher refuses a second join of the same account) and rows
// for the server details (name, team, honor, kills, deaths, score). The engine objects are the source; the names from
// the login lines fill in while a player is still connecting. Every 2 s: the launcher counts players by this list.
const rosterTeam=t=>t===0||t===1?t:null;
let rosterEmptySent=false;
setInterval(()=>{const idle=!playersActive()&&!addressName.size;if(idle&&rosterEmptySent)return;try{let players=[];if(!idle)try{players=livePlayers().filter(p=>p.name);}catch{}
 rosterEmptySent=idle;
 const rows=players.map(p=>({name:p.name,team:rosterTeam(p.team),honor:p.honor,kills:p.kills,deaths:p.deaths,score:p.score}));
 for(const name of addressName.values())if(!rows.some(r=>r.name.toLowerCase()===name.toLowerCase()))rows.push({name,team:null});
 datagrams.names?.(rows.map(r=>r.name),rows);}catch{}},2000).unref?.();
const frameMs=1000/tickRate;let last=performance.now(),ticks=0,second=last,stopped=false;
// Idle servers sleep (owner, 5 Nov 2026: lag when several servers share the VDS's 4 cores): with nobody connected and no
// datagram from a player for 15 s the engine ticks AAC_IDLE_TICKRATE times a second (default 10, 0 = never slow down);
// the first datagram of a joining player brings it back to the full rate at once.
const idleRate=Math.max(0,Math.min(tickRate,Number(process.env.AAC_IDLE_TICKRATE??10)||0)),idleMs=idleRate?1000/idleRate:frameMs;
let idleCheck=0,idleNow=false;
const serverIdle=now=>{if(!idleRate)return false;if(now-lastPacket<15000||addressName.size)return false;if(now-idleCheck<1000)return idleNow;idleCheck=now;
 idleNow=![...lastSeen.values()].some(t=>now-t<15000);return idleNow;};
// Ticks are planned on an absolute schedule (next += step), so the ~1 ms a timer fires late is not added to every frame
// (that alone held a 64-tick server near 50); a server that falls more than a frame behind starts a fresh schedule instead
// of bursting. The minute line also reports what a tick costs, which tells CPU limits from timer limits.
let next=performance.now(),workSum=0,workMax=0;
// Slow frames (owner, 6 Nov 2026: "bullets don't arrive"): every frame over AAC_SLOW_FRAME_MS (default 100) is logged
// with where the time went (engine tick / queued control jobs / ffa / game UI) and the gap since the previous frame
// (time spent in our interval jobs or the event loop), at most 6 lines a minute.
const slowMs=Math.max(0,Number(process.env.AAC_SLOW_FRAME_MS??100)),slow={minute:0,n:0};
const frame=()=>{if(stopped)return;const now=performance.now();const gap=now-last;const r=session.tick(Math.min(0.1,(now-last)/1000));last=now;ticks++;const tEngine=performance.now();
 if(announcements.length&&r.ok)flushAnnouncements();if(r.ok&&control.pending())control.runQueued();const tCtl=performance.now();if(r.ok)ffa?.tick();if(r.ok)bots?.tick();const tFfa=performance.now();if(r.ok)gameUI?.tick();if(r.ok)gameTracker?.tick();const tUi=performance.now();if(r.ok)watchPassword(now);
 if(!r.ok){console.error('Server stopped: '+r.error);LOG.fatal('server.crash','Server stopped: '+String(r.error).slice(0,500),{error:String(r.error),map:liveMap,players:addressName.size});process.exit(1);}
 const done=performance.now(),work=done-now;workSum+=work;if(work>workMax)workMax=work;
 if(slowMs&&(work>slowMs||gap>frameMs+slowMs)){const m=Math.floor(now/60000);if(m!==slow.minute){slow.minute=m;slow.n=0;}
  if(slow.n++<6)log(`slow frame: ${work.toFixed(0)} ms (engine ${(tEngine-now).toFixed(0)}, control ${(tCtl-tEngine).toFixed(0)}, ffa ${(tFfa-tCtl).toFixed(0)}, ui ${(tUi-tFfa).toFixed(0)}) · gap before ${gap.toFixed(0)} ms · ${addressName.size} player(s)`);}
 if(now-second>=60000){log(`alive · ${Math.round(ticks*1000/(now-second))} ticks/s · tick ${(workSum/Math.max(1,ticks)).toFixed(1)} ms avg, ${workMax.toFixed(0)} ms max`);second=now;ticks=0;workSum=0;workMax=0;}
 const step=serverIdle(Date.now())?idleMs:frameMs;next+=step;if(next<done-step)next=done;
 setTimeout(frame,Math.max(0,next-done));};
setTimeout(frame,0);

const rl=readline.createInterface({input:process.stdin});
rl.on('line',line=>{const command=line.trim();if(!command)return;
 if(/^(quit|exit)$/i.test(command)){stopped=true;log('stopping');datagrams.close();process.exit(0);}
 if(command==='sockets'){console.log(JSON.stringify(session.sockets?.(),null,1));return;}
 const r=session.exec(command);console.log(r.ok?(r.lines.join('\n')||'(no output)'):'error: '+r.error);});
process.on('SIGINT',()=>{stopped=true;datagrams.close();process.exit(0);});
