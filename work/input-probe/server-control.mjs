// Server class, in-game admins and the admin-panel control channel for aa-server.mjs (docs/SERVER-CLASSES.md,
// docs/SERVER-ADMIN.md section in the same file).
//
// - Class: the server publishes itself with its key and its live configuration; the launcher backend answers with the
//   class (official / authorized / unauthorized / modded). The engine's own server-mode bits (G_AGPFlags) are then set
//   so AGP_GameMultiPlayer.PostLogin tells every joining player "(Official Server)" / "(Authorized Server)" on the HUD,
//   as the original auth servers used to (AGP_GameInfo.SetServerMode).
// - Admins: the original AccessControl password admin (console "adminlogin <password>", then "admin <command>",
//   admin say with the [Admin] tag) with a per-server password derived from the server key. Staff accounts (Game Admin
//   and up) are logged in automatically on join: the launcher backend says which account holds the joining player's
//   relay address, and the server calls AccessControl.AdminLogin for that player itself (no password in chat).
// - Control channel: HTTP on 127.0.0.1 only (AAC_CONTROL_PORT), shared key derived from the server key; commands are
//   queued and run between engine ticks (never from the log callback).
import {EXTRA_KNOWN} from './map-kinds.mjs';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const deriveSecret=(secret,label)=>crypto.createHmac('sha256',String(secret)).update(label).digest('hex');
// Engine server-mode bits (test-core serverModeFlags): bit 0 official, bit 5 authorized.
const MODE_BITS={official:0x1,authorized:0x20,unauthorized:0,modded:0};
const MAP_NAME=/^[A-Za-z0-9_]{2,40}$/;
// Map files of a game root (raw-files/Maps on the servers, Maps in a plain install), lower-case names without .aao;
// null when there is no Maps folder at all (then nothing is filtered). Read again at most once a minute.
const mapFileCache=new Map();
export function mapFiles(root){const hit=mapFileCache.get(root);if(hit&&Date.now()-hit.at<60000)return hit.files;
 let files=null;for(const dir of [path.join(root,'raw-files','Maps'),path.join(root,'Maps')]){try{const names=fs.readdirSync(dir);files??=new Set();
  for(const f of names)if(/\.aao$/i.test(f))files.add(f.slice(0,-4).toLowerCase());}catch{}}
 mapFileCache.set(root,{at:Date.now(),files});return files;}

// Settings file of this server (AAC_SETTINGS_FILE, or /opt/aac/servers/<AAC_SERVER_ID>.json next to its .env).
export const settingsPathOf=(env=process.env)=>env.AAC_SETTINGS_FILE||(env.AAC_SERVER_ID&&/^[a-z0-9]{2,12}$/.test(env.AAC_SERVER_ID)?`/opt/aac/servers/${env.AAC_SERVER_ID}.json`:'');
export function readServerSettings(file=settingsPathOf()){
 try{const s=file&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};if(!s||typeof s!=='object')return {};
  if(s.map&&!MAP_NAME.test(s.map))delete s.map;if(s.name&&(typeof s.name!=='string'||/["=$`\\\r\n]/.test(s.name)))delete s.name;return s;}
 catch(e){console.error('settings: '+file+' unreadable ('+e.message+')');return {};}}

const liveMapChange=()=>process.env.AAC_LIVE_MAP_CHANGE==='1';
export function createServerControl({currentMap=()=>'',getSession,log,getName,serverId,map,game,root,here,trackerKey,launcherBase,onIdentity=null,event=null}){
 const env=process.env;const settingsPath=settingsPathOf(env);
 let settings=readServerSettings(settingsPath);
 const saveSettings=()=>{if(!settingsPath)return false;const tmp=settingsPath+'.tmp';fs.writeFileSync(tmp,JSON.stringify(settings,null,1));fs.renameSync(tmp,settingsPath);return true;};
 // Server admin password: AAC_ADMIN_PASSWORD, else derived from the server key and name (stable across restarts,
 // shown to super-admins in the admin panel), else random for this run (local test servers without a key).
 const adminPassword=env.AAC_ADMIN_PASSWORD||(trackerKey?deriveSecret(trackerKey,'aac-admin:'+serverId).slice(0,20):crypto.randomBytes(10).toString('hex'));
 const controlKey=env.AAC_CONTROL_KEY||(trackerKey?deriveSecret(trackerKey,'aac-control'):'');
 let serverClass={class:'unauthorized',label:'Unauthorized',tracked:false,reasons:[]},config={},address='';
 const jobs=[];
 const queue=fn=>new Promise((resolve,reject)=>{jobs.push({fn,resolve,reject});setTimeout(()=>reject(new Error('server busy')),8000).unref?.();});
 // Called by the frame loop right after a tick.
 const runQueued=()=>{while(jobs.length){const j=jobs.shift();try{j.resolve(j.fn(getSession()));}catch(e){j.reject(e);}}};

 // --- ini overrides (startup): admin password and the persisted settings from the admin panel -------------------
 const iniOverrides=(text,setSectionKey)=>{
  text=setSectionKey(text,'Engine.AccessControl','AdminPassword',adminPassword);
  for(const sec of ['Engine.GameInfo','AGP_Gameplay.AGP_GameTeamObjective'])text=setSectionKey(text,sec,'MaxAdmins','4');
  const tl=Number(settings.timeLimit);if(tl>=1&&tl<=60)for(const sec of ['AGP_Gameplay.AGP_GameTeamObjective','Engine.GameInfo'])text=setSectionKey(text,sec,'TimeLimit',String(Math.round(tl)));
  const rpm=Number(settings.roundsPerMatch);if(rpm>=1&&rpm<=20)text=setSectionKey(text,'AGP_Gameplay.AGP_GameTeamObjective','RoundsPerMatch',String(Math.round(rpm)));
  const rot=(settings.mapRotation||[]).filter(m=>MAP_NAME.test(m)).slice(0,30);
  if(rot.length>1&&!liveMapChange()){
   // Original map rotation: [AGP_Gameplay.AGP_MapList] Maps=... with bCycleMaps on (the engine travels by itself).
   text=text.replace(/\[AGP_Gameplay\.AGP_MapList\][\s\S]*?(?=\r?\n\[|$)/,'');
   text+='\r\n[AGP_Gameplay.AGP_MapList]\r\nMapNum='+rot.length+'\r\n'+rot.map(m=>'Maps='+m+'.aao').join('\r\n')+'\r\n';
   text=setSectionKey(text,'AGP_Gameplay.AGP_GameTeamObjective','bCycleMaps','True');
   const mbc=Number(settings.matchesBeforeCycle)||1;text=setSectionKey(text,'AGP_Gameplay.AGP_GameTeamObjective','MatchesBeforeCycle',String(Math.max(1,Math.min(10,mbc))));}
  return text;};

 // --- live objects -----------------------------------------------------------------------------------------------
 const notEntry=o=>!/^Entry\./i.test(o.path)&&!o.values?.bDeleteMe;/* destroyed actors wait for GC */
 const one=(s,cls)=>s.liveObjects(cls,[]).filter(notEntry)[0]?.address||0;
 const players=s=>{const out=[];
  for(const pc of s.liveObjects('PlayerController',['bDeleteMe']).filter(notEntry)){const pri=s.readProperties(pc.address,['PlayerReplicationInfo']).PlayerReplicationInfo;if(!pri)continue;
   const p=s.readProperties(pri,['PlayerName','Score','Ping','PlayerID','bAdmin','bIsSpectator','bOnlySpectator','bBot','Team','Kills','Deaths']);if(p.bBot)continue;
   const team=p.Team?s.readProperties(p.Team,['TeamIndex']).TeamIndex:255;
   out.push({controller:pc.address,pri,path:pc.path,name:String(p.PlayerName||'').trim(),id:p.PlayerID,score:Math.round(p.Score||0),ping:(p.Ping||0)*4,admin:!!p.bAdmin,
    spectator:!!(p.bIsSpectator||p.bOnlySpectator),team:team===0?'assault':team===1?'defense':'spectator'});}
  return out;};
 const findPlayer=(s,name)=>players(s).find(p=>p.name.toLowerCase()===String(name).trim().toLowerCase());
 const readConfig=s=>{const gi=one(s,'GameInfo'),gri=one(s,'GameReplicationInfo');
  const g=gi?s.readProperties(gi,['bMPCheatsEnabled','ForceGameplay','bTournamentMode','TimeLimit','RoundsPerMatch','MaxPlayers','MinHonor','MaxHonor','bRequireAuthorization']):{};
  const r=gri?s.readProperties(gri,['bAllowForceclassing']):{};
  const pk=s.exec('GET Engine.GameEngine ServerPackages');const packages=pk.ok?((/\(([^)]*)\)/.exec(pk.lines.join(' '))||[])[1]||'').split(',').map(x=>x.replace(/"/g,'').trim()).filter(Boolean):[];
  const forceGameplay=['FORCE_None','FORCE_Normal','FORCE_MILES'][g.ForceGameplay]??String(g.ForceGameplay??'');
  return {cheats:!!g.bMPCheatsEnabled,forceClass:!!r.bAllowForceclassing,forceGameplay,tournament:!!g.bTournamentMode,timeLimit:g.TimeLimit,roundsPerMatch:g.RoundsPerMatch,
   maxPlayers:g.MaxPlayers,minHonor:g.MinHonor,maxHonor:g.MaxHonor,packages,mutators:[]};};
 const applyClass=s=>{const want=MODE_BITS[serverClass.class]??0;const cur=s.serverModeFlags?.();if(cur!==null&&cur!==undefined&&((cur&0x53f)!==want))s.serverModeFlags(want);};

 // Publish info additions (aa-server.mjs passes them to the relay): the key proves who runs the server.
 const publishInfo=()=>({key:trackerKey||env.AAC_SERVER_KEY||undefined,config});
 // Before publishing (the engine is live, the frame loop not yet running): read the configuration once.
 const prepare=()=>{try{config=readConfig(getSession());}catch(e){log('config: '+e.message);}return config;};
 // After publishing: ask the launcher backend which class it gave this server, set the engine's mode bits.
 const fetchClass=async addr=>{address=addr;
  try{const r=await fetch(launcherBase+'/api/servers',{headers:trackerKey?{'X-Tracker-Key':trackerKey}:{},signal:AbortSignal.timeout(5000)});const d=await r.json();  // the key also lists private (ranked match) servers
  const me=(d.servers||[]).find(x=>x.address===addr);
   if(me&&me.class){serverClass={class:me.class,label:me.classLabel,tracked:!!me.tracked,reasons:me.classReasons||[]};}}
  catch(e){log('class: '+e.message);}
  log(`server class: ${serverClass.label}${serverClass.reasons.length?' ('+serverClass.reasons.join('; ')+')':''}${serverClass.tracked?' · stats tracked':' · stats not tracked'}`);
  await queue(s=>applyClass(s)).catch(()=>{});};
 // The mode bits are re-applied every few seconds: a map change re-runs the original server-mode setup.
 setInterval(()=>{if(getSession())queue(s=>applyClass(s)).catch(()=>{});},5000).unref?.();

 // --- bans and admins on join --------------------------------------------------------------------------------------
 const activeBan=name=>{const n=String(name).toLowerCase();return (settings.bans||[]).find(b=>String(b.name).toLowerCase()===n&&(!b.until||b.until>Date.now()/1000));};
 const kick=(s,p,reason)=>s.callFunction(one(s,'GameInfo'),'KickByController',{C:p.controller,Reason:reason,bMaybeFail:false});
 const identity=async(ip,name='')=>{if(!trackerKey)return null;try{const r=await fetch(launcherBase+'/api/game/identity?address='+encodeURIComponent(ip)+'&name='+encodeURIComponent(name),{headers:{'X-Tracker-Key':trackerKey},signal:AbortSignal.timeout(5000)});return r.ok?await r.json():null;}catch{return null;}};
 // AA 2.8.5 admins: AGP_GameInfo.Login checks the AdminName/Password (SuperAdmin, a spectator admin) or PAPassword
 // (player admin) URL options at connect time; every admin command (HumanController.ServerAdminCommand: Kick,
 // RestartMap, ForceClass, CommandPost...) then checks PlayerReplicationInfo.bAdmin. A staff player who is already in
 // the game is made a player admin: bPlayerAdmin + bAdmin on his PRI (replicated) and the engine's private copy of
 // both (test-core setAdminFlags), what a PAPassword login gives.
 // Staff see "You do not have sufficient rights to be a player administrator on this official server" when they join
 // (owner, 4 Nov): Default.ini says player admins need the (gone) AA authorization. AAC_ADMIN_NO_PLAYER_FLAG=1 sets only
 // bAdmin (what the admin commands check) and leaves bPlayerAdmin off; off by default until a test with staff clients
 // shows the commands still work and the message is gone (DEVICE-LOG 4 Nov, OWNER-TASKS 11).
 const playerAdminFlag=process.env.AAC_ADMIN_NO_PLAYER_FLAG!=='1';
 const adminLogin=(s,p)=>{const pri=s.readProperties(p.controller,['PlayerReplicationInfo']).PlayerReplicationInfo;if(!pri)return {ok:false,error:'no PRI'};
  const r=s.setAdminFlags(pri,true,playerAdminFlag);if(!r.ok)return r;const gi=one(s,'GameInfo');if(gi){const n=s.readProperties(gi,['NumAdmins']).NumAdmins;if(Number.isInteger(n))s.writeProperty(gi,'NumAdmins',n+1);}
  return {ok:!!s.readProperties(pri,['bAdmin']).bAdmin};};
 // PAC Anticheat 1.0 on our servers: banned accounts / networks / computers are kicked; on tracked servers a native PC
 // client has to come through our app (desktop app or XP launcher: it checks in with the MAC and machine id) and play
 // under its account name (stats are credited by name). AAC_PAC_REQUIRE_APP=0 turns the app rule off.
 const requireApp=()=>process.env.AAC_PAC_REQUIRE_APP!=='0';
 // every PAC kick is labelled (owner, 6 Nov 2026): the player sees "[PAC Anticheat] ..." in the kick notification
 const pacKick=async(name,reason)=>{reason='[PAC Anticheat] '+String(reason).replace(/^\[PAC Anticheat\] /,'');await queue(s=>{const p=findPlayer(s,name);if(p){kick(s,p,reason);log('pac: '+name+' kicked ('+reason+')');}}).catch(()=>{});};
 // PAC heartbeat: every 60 s each player on the server is checked again: a ban that came meanwhile kicks; on tracked
 // servers a native client whose app (desktop 0.1.4+ / XP launcher) stopped beating for 4 minutes is kicked (launcher
 // closed while the game runs). Apps without heartbeats (older desktop builds) are only checked at join until
 // AAC_PAC_HEARTBEAT=strict requires the beats from everyone.
 // Capture the connection before async account lookup; discard results after reconnect/travel.
 const identityPlayer=name=>onIdentity?queue(s=>findPlayer(s,name)).catch(()=>null):Promise.resolve(null);
 const publishIdentity=async(name,before,who)=>{
  if(!onIdentity||!before||!who)return;
  await queue(s=>{const current=findPlayer(s,name);
   if(current&&current.controller===before.controller&&current.pri===before.pri&&current.id===before.id&&current.path===before.path)
    onIdentity({pri:current.pri,id:current.id},who);
  }).catch(()=>{});
 };
 const joined=new Map();
 setInterval(async()=>{if(!trackerKey||!joined.size)return;
  for(const [name,ip] of [...joined]){
   const here=await queue(s=>!!findPlayer(s,name)).catch(()=>true);if(!here){joined.delete(name);continue;}
   const before=await identityPlayer(name);
   const who=await identity(ip,name);if(!who)continue;
   await publishIdentity(name,before,who);
   if(who.banned){joined.delete(name);await pacKick(name,'Banned'+(who.reason?': '+String(who.reason).replace(/^PAC (Anticheat|Ban): /,'').slice(0,80):''));continue;}
   if(who.native&&requireApp()&&serverClass.tracked&&(who.heartbeat||process.env.AAC_PAC_HEARTBEAT==='strict')&&(who.beatAge==null||who.beatAge>240)){
    joined.delete(name);await pacKick(name,'PAC heartbeat lost: keep the AAO285 launcher open while you play');}}
 },60000).unref?.();
 const onJoin=async(name,ip)=>{const before=await identityPlayer(name);const who=await identity(ip,name);const account=who?.account||null;
  // log (docs/LOGGING.md): which account and which launcher session this player is; session_id joins this line to the
  // player's launcher / browser log and to the backend's request log
  try{event?.('app',who?.banned?'WARN':'INFO','player.identified',`${name}: ${!who?'backend gave no answer':account?'account '+account:'no account'}${who?.banned?' (banned)':''}`,
   {name,address:ip,account,role:who?.role||null,native:!!who?.native,banned:!!who?.banned,reason:who?.banned?who.reason||null:undefined},{session_id:who?.session||undefined,account_id:who?.accountId||undefined});}catch{}
  await publishIdentity(name,before,who);
  if(who?.banned)return pacKick(name,'Banned'+(who.reason?': '+String(who.reason).replace(/^PAC (Anticheat|Ban): /,'').slice(0,80):''));
  if(who?.native&&requireApp()&&serverClass.tracked){
   if(!account)return pacKick(name,'Join through the AAO285 launcher: aao285.gg/downloads');
   if(account.toLowerCase()!==String(name).toLowerCase())return pacKick(name,'Play under your account name ('+account+')');}
  // Browser clients (audit 4 Nov): on tracked servers the game page must come from a signed-in launcher (the relay
  // socket has an account) and play under that account's name; otherwise a banned or waiting player could join from
  // a private window. No answer from the backend (who===null) lets the player in, as before.
  if(who&&!who.native&&requireApp()&&serverClass.tracked&&process.env.AAC_PAC_BROWSER_ACCOUNT!=='0'){
   if(!account)return pacKick(name,'Sign in at play.aao285.gg to play on official servers');
   if(account.toLowerCase()!==String(name).toLowerCase())return pacKick(name,'Play under your account name ('+account+')');}
  joined.set(name,ip);
  const ban=activeBan(account||name)||(account&&account.toLowerCase()!==name.toLowerCase()?activeBan(name):null);
  if(ban){await queue(s=>{const p=findPlayer(s,name);if(p){kick(s,p,'Banned from this server'+(ban.reason?': '+ban.reason:''));log(`ban: ${name} kicked (${ban.reason||'banned'})`);}}).catch(()=>{});return;}
  if(who?.admin&&account&&account.toLowerCase()===name.toLowerCase()){staffOn.set(name.toLowerCase(),who.role);
   // Not automatic any more (owner, 5 Nov 2026: "I see the others in the Score table but not myself"): the stock scoreboard
   // leaves out a PRI with bAdmin, so staff play as normal players and type !admin in the game chat when they need the
   // admin commands (!admin off ends it). AAC_STAFF_AUTO_ADMIN=1 brings the login at join back.
   if(process.env.AAC_STAFF_AUTO_ADMIN==='1')await queue(s=>{const p=findPlayer(s,name);if(!p)return;const r=adminLogin(s,p);log(`admin: ${name} (${who.role}) ${r.ok?'logged in as server admin':'admin login failed: '+(r.error||'refused')}`);}).catch(()=>{});
   else log(`admin: ${name} (${who.role}) is staff; !admin in the chat makes him server admin`);}};
 const staffOn=new Map();
 // Lines only this player sees (PlayerController.ClientMessage: his console and message area), e.g. the map vote's
 // list and answers (map-vote.mjs). Not chat: nobody else gets them and the chat handler's limit does not apply.
 const tell=(name,lines)=>queue(s=>{const p=findPlayer(s,name);if(!p)return false;
  for(const line of (Array.isArray(lines)?lines:[lines]).slice(0,40)){const text=String(line).replace(/[\x00-\x1f]/g,' ').slice(0,200);if(text)s.callFunction(p.controller,'ClientMessage',{S:text});}
  return true;}).catch(()=>false);
 const onChat=(name,text)=>{const t=String(text||'').trim().toLowerCase();if(t!=='!admin'&&t!=='!admin off')return false;const role=staffOn.get(String(name||'').toLowerCase());if(!role)return false;
  const on=t==='!admin';queue(s=>{const p=findPlayer(s,name);if(!p)return;let r;
   if(on)r=adminLogin(s,p);else{const pri=s.readProperties(p.controller,['PlayerReplicationInfo']).PlayerReplicationInfo;r=pri?s.setAdminFlags(pri,false,false):{ok:false,error:'no PRI'};}
   log(`admin: ${name} (${role}) ${on?'logged in as server admin':'is a player again'} by chat${r&&r.ok===false?' (failed: '+(r.error||'refused')+')':''}`);}).catch(()=>{});return true;};
 // (quiet: no "<name> is server admin" message in the game any more, owner 4 Nov)
 const joinWatch=line=>{const m=/^Evaluating incoming player IP: "([\d.]+):\d+"/.exec(line);return m?m[1]:null;};

 // --- commands (admin panel) ---------------------------------------------------------------------------------------
 // A map counts only when its file is in this server's game root too (owner 9 Nov 2026: the vote offered Army_Raid,
 // a community map with a preload list but no file on the VDS; the server travelled there and then crashed at every
 // start). Without a Maps folder (a test checkout) the preload lists alone decide, as before.
 const knownMaps=()=>{const out=new Set();for(const base of [here,root]){try{for(const f of fs.readdirSync(path.join(base,'preload')))if(/^[A-Za-z0-9_]+\.json$/.test(f)&&!f.startsWith('_'))out.add(f.slice(0,-5));}catch{}}
  // co-op and ES2 maps of the original game (map-kinds.mjs, census 12 Nov 2026) need no preload list to be offered
  for(const m of EXTRA_KNOWN)out.add(m);
  const files=mapFiles(root);return [...out].filter(m=>!files||files.has(m.toLowerCase())).concat(out.has(map)?[]:[map]).sort();};  // plus this server's own start map
 const status=s=>{const gi=one(s,'GameInfo'),gri=one(s,'GameReplicationInfo');const g=gi?s.readProperties(gi,['TimeLimit','RoundsPerMatch','MaxPlayers']):{};
  const r=gri?s.readProperties(gri,['RemainingTime','ElapsedTime','RemainingRounds','bMatchHasBegun']):{};const li=s.liveObjects('LevelInfo',[]).filter(notEntry)[0];
  const title=li?s.readProperties(li.address,['Title']).Title:'';const level=li?li.path.split('.')[0]:map;
  return {name:getName(),map:level,title,game,address,class:serverClass,config,settings:{...settings,bans:undefined},bans:settings.bans||[],maps:knownMaps(),
   timeLimit:g.TimeLimit,roundsPerMatch:g.RoundsPerMatch,maxPlayers:g.MaxPlayers,remainingTime:r.RemainingTime,elapsedTime:r.ElapsedTime,remainingRounds:r.RemainingRounds,
   players:players(s).map(({controller,pri,path,...p})=>p)};};
 const clean=t=>String(t||'').replace(/[\r\n\t]+/g,' ').replace(/[^\x20-\x7e -ſ]/g,'').trim().slice(0,200);
 const command=async c=>{const a=String(c.action||'');
  if(a==='status')return queue(status);
  // Diagnostics (control key, localhost only): declared properties of a game class matching a pattern, with the
  // values of its live objects, e.g. to find the round start "Mission Preparation Period" timer.
  if(a==='props'){const cls=String(c.class||'').replace(/[^\w]/g,'').slice(0,60),pat=String(c.pattern||'').slice(0,60);if(!cls)throw Error('no class');
   return queue(s=>{const decl=s.properties?s.properties(cls,pat||null):[];const names=decl.map(x=>x.split(':')[0]).filter(n=>/^\w+$/.test(n)).slice(0,60);
    const live=s.liveObjects(cls,[]).filter(notEntry).slice(0,3).map(o=>({path:o.path,values:s.readProperties(o.address,names)}));return {declared:decl,live};});}
  if(a==='say'){const text=clean(c.text);if(!text)throw Error('empty message');return queue(s=>s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:text}));}
  if(a==='kick'||a==='ban'){const name=clean(c.name),reason=clean(c.reason)||(a==='ban'?'Banned by an admin':'Kicked by an admin');if(!name)throw Error('no player');
   if(a==='ban'){const hours=Number(c.hours)||0;settings.bans=(settings.bans||[]).filter(b=>String(b.name).toLowerCase()!==name.toLowerCase());
    settings.bans.unshift({name,reason,by:clean(c.by)||'admin',at:Math.floor(Date.now()/1000),until:hours>0?Math.floor(Date.now()/1000+hours*3600):null});settings.bans.length=Math.min(settings.bans.length,500);saveSettings();}
   return queue(s=>{const p=findPlayer(s,name);if(!p)return {ok:a==='ban',kicked:false,note:'not on the server'};const r=kick(s,p,reason);s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:`${p.name} was ${a==='ban'?'banned':'kicked'} by an admin${c.reason?': '+clean(c.reason):''}`});return {ok:r.ok,kicked:r.ok};});}
  if(a==='unban'){const name=clean(c.name).toLowerCase();const before=(settings.bans||[]).length;settings.bans=(settings.bans||[]).filter(b=>String(b.name).toLowerCase()!==name);saveSettings();return {ok:true,removed:before-settings.bans.length};}
  // Map change and map restart. Live (AAC_LIVE_MAP_CHANGE=1): after the 10 s warning the original server travel runs
  // (SERVERTRAVEL <map> / ?restart); players stay connected and load the next map (browser clients need the startup.wasm
  // and launcher.js of 2026-11-04: they used to crash or leave on the travel). Otherwise (fallback) the server saves the
  // map and restarts its process; players rejoin.
  if(a==='map'||a==='restartmap'){const m=a==='map'?String(c.map||''):(settings.map||map);if(!MAP_NAME.test(m)||!knownMaps().includes(m))throw Error('unknown map');
   if(a==='map'){settings.map=m;if(!saveSettings())throw Error('no settings file for this server (AAC_SERVER_ID)');}
   if(liveMapChange()){
    await queue(s=>s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:a==='map'?`Warning: the server is changing missions to ${m.replace(/_/g,' ')} in 10 seconds.`:'Warning: the server restarts the mission in 10 seconds.'}));
    setTimeout(()=>{log(`${a==='map'?'map change to '+m:'map restart'}: server travel`);queue(s=>s.exec(a==='map'?'SERVERTRAVEL '+m:'SERVERTRAVEL ?restart')).catch(e=>log('travel: '+e.message));},10000);
    return {ok:true,note:a==='map'?'the server changes the map in 10 s; players stay connected':'the mission restarts in 10 s'};}
   await queue(s=>s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:a==='map'?`Warning: the server is changing missions to ${m.replace(/_/g,' ')} in 10 seconds. Rejoin after the change.`:'Warning: the server restarts the mission in 10 seconds. Rejoin after the restart.'}));
   setTimeout(()=>{log(`${a==='map'?'map change to '+m:'map restart'}: restarting the server process`);process.exit(0);},10000);return {ok:true,note:'the server restarts in 10 s; players rejoin'};}
  if(a==='timelimit'||a==='rounds'){const n=Math.round(Number(c.value));const [lo,hi,prop]=a==='timelimit'?[1,60,'TimeLimit']:[1,20,'RoundsPerMatch'];if(!(n>=lo&&n<=hi))throw Error(`value ${lo}-${hi}`);
   settings[a==='timelimit'?'timeLimit':'roundsPerMatch']=n;saveSettings();
   // Written into the live game and its replicated info (console SET is refused on this server); saved for restarts.
   return queue(s=>{const ok=[one(s,'GameInfo'),one(s,'GameReplicationInfo')].filter(Boolean).map(o=>s.writeProperty(o,prop,n).ok);return {ok:ok.length>0&&ok.every(Boolean),note:'applies from the next round'};});}
  if(a==='settings'){// persisted, applied at the next start (name, start map, rotation)
   const next={...settings};if(c.name!==undefined){const n=clean(c.name).slice(0,60);if(!n||/["=$`\\]/.test(n))throw Error('bad name');next.name=n;}
   if(c.map!==undefined){if(c.map&&!knownMaps().includes(c.map))throw Error('unknown map');next.map=c.map||undefined;}
   if(c.mapRotation!==undefined){const r=(Array.isArray(c.mapRotation)?c.mapRotation:[]).filter(m=>knownMaps().includes(m)).slice(0,30);next.mapRotation=r;}
   for(const [k,lo,hi] of [['timeLimit',1,60],['roundsPerMatch',1,20]])if(c[k]!==undefined&&c[k]!==''){const n=Math.round(Number(c[k]));if(!(n>=lo&&n<=hi))throw Error(`${k} ${lo}-${hi}`);next[k]=n;}
   settings=next;if(!saveSettings())throw Error('no settings file for this server (AAC_SERVER_ID)');return {ok:true,settings:{...settings,bans:undefined},note:'restart the server to apply name, map and rotation'};}
  if(a==='restart'){setTimeout(()=>{log('restart requested from the admin panel');process.exit(0);},500);return {ok:true,note:'restarting'};}
  throw Error('unknown action');};
 const startHttp=()=>{const port=Number(env.AAC_CONTROL_PORT||0);if(!port)return;if(!controlKey){log('control: no key (AAC_TRACKER_KEY or AAC_CONTROL_KEY), channel off');return;}
  const srv=http.createServer((req,res)=>{const send=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
   const key=String(req.headers['x-control-key']||'');if(key.length!==controlKey.length||!crypto.timingSafeEqual(Buffer.from(key),Buffer.from(controlKey)))return send(403,{error:'forbidden'});
   let body='';req.on('data',d=>{body+=d;if(body.length>20000)req.destroy();});
   req.on('end',async()=>{try{const c=req.method==='GET'?{action:'status'}:JSON.parse(body||'{}');const r=await command(c);if(c.action!=='status')log(`control: ${c.action}${c.name?' '+clean(c.name):''}${c.map?' '+c.map:''} by ${clean(c.by)||'?'}`);send(200,r??{ok:true});}
    catch(e){send(400,{error:String(e.message||e).slice(0,200)});}});});
  srv.on('error',e=>log('control: '+e.message));srv.listen(port,'127.0.0.1',()=>log(`control channel on 127.0.0.1:${port}`));};

 // Map rotation with live map change: the original AGP_MapList/bCycleMaps never fires here (the GRI's RemainingRounds
 // does not count down on this engine, so the match never ends), so the server counts finished rounds itself
 // ("Recording round ended stat", only while players are on) and after roundsPerMatch rounds (default 8) travels to the
 // next map of settings.mapRotation, with the 10 s warning.
 let roundsDone=0,rotating=false;
 const onRoundEnded=playersOn=>{if(playersOn)halfTime();const rot=(settings.mapRotation||[]).filter(m=>MAP_NAME.test(m)&&knownMaps().includes(m));
  if(!liveMapChange()||rot.length<2||rotating||!playersOn)return;roundsDone++;const per=Number(settings.roundsPerMatch)>=1?Math.round(settings.roundsPerMatch):8;
  if(roundsDone<per)return;roundsDone=0;rotating=true;const cur=currentMap().toLowerCase();const i=rot.findIndex(m=>m.toLowerCase()===cur);const next=rot[(i+1)%rot.length];
  log(`rotation: ${per} rounds played, next map ${next}`);
  queue(s=>s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:`Match over. Next mission: ${next.replace(/_/g,' ')} in 10 seconds.`})).catch(()=>{});
  setTimeout(()=>{queue(s=>s.exec('SERVERTRAVEL '+next)).catch(e=>log('rotation: '+e.message)).finally(()=>{rotating=false;});},10000);};
 // Round start freeze ("Mission Preparation Period"): AGP_GameInfo.iDelayedRoundStartTimeSeconds, 10 s in the
 // original game; the owner wants 7 s on every server (5 Nov, was 5 s on 4 Nov). Set after each map load, checked every 20 s.
 const PREP=Math.max(1,Math.min(30,Math.round(Number(env.AAC_ROUND_PREP??7))||7));
 let prepNow=null;  // the freeze the game really uses now (the chat countdown follows it; null until first read)
 const applyPrep=()=>queue(s=>{const gi=one(s,'GameInfo');if(!gi)return;const cur=s.readProperties(gi,['iDelayedRoundStartTimeSeconds']).iDelayedRoundStartTimeSeconds;
  if(Number.isInteger(cur))prepNow=cur;
  if(!Number.isInteger(cur)||cur===PREP)return;const r=s.writeProperty(gi,'iDelayedRoundStartTimeSeconds',PREP);if(!(r&&r.ok===false))prepNow=PREP;log(`round start freeze ${cur} s -> ${PREP} s${r&&r.ok===false?' failed: '+r.error:''}`);}).catch(()=>{});
 setInterval(applyPrep,20000).unref?.();
 // Half time (owner, 4 Nov): on public servers the teams switch sides after half of the match's rounds (RoundsPerMatch,
 // e.g. 12 -> after round 6): every player on a team asks for the other team through the original
 // AGP_GameTeam.RequestChangeTeam (applied at the next round start, as a menu switch). Ranked match servers keep their
 // own team order (match-mode.mjs). AAC_SWAP_SIDES=0 turns it off.
 let halfRounds=0,halfDone=false;
 const swapSidesOn=()=>env.AAC_SWAP_SIDES!=='0'&&!env.AAC_MATCH_ID&&!/^mm/i.test(String(env.AAC_SERVER_ID||''));
 const swapSides=()=>queue(s=>{const game=s.liveObjects('AGP_GameTeam',[]).filter(notEntry)[0];if(!game)return;let n=0;
  for(const p of players(s)){if(p.team==='spectator')continue;const r=s.callFunction(game.address,'RequestChangeTeam',{Other:p.controller,Num:p.team==='assault'?1:0});if(r.ok)n++;else log(`half time: ${p.name}: ${r.error}`);}
  log(`half time: ${n} player(s) switch sides next round`);
  if(n)s.callFunction(one(s,'GameInfo'),'AdminSay',{Msg:'Half time: teams switch sides from the next round.'});}).catch(e=>log('half time: '+e.message));
 const halfTime=()=>{if(!swapSidesOn()||halfDone)return;halfRounds++;
  queue(s=>{const gi=one(s,'GameInfo');return gi?s.readProperties(gi,['RoundsPerMatch']).RoundsPerMatch:0;}).then(per=>{
   const half=Math.floor((Number(per)||0)/2);if(half>=1&&halfRounds===half){halfDone=true;swapSides();}}).catch(()=>{});};
 // Fast grenades (owner, 4 Nov; experiment): AA 2.8.5 blocks a quick weapon -> grenade switch until
 // HumanController.NextSwapAllowed; 2.5 allowed it. With AAC_FAST_GRENADE=1 (default on public servers) the server
 // clears it 5 times a second. If the client checks it as well, this has no effect (to be tested in game).
 const fastGrenade=env.AAC_FAST_GRENADE!=='0';
 if(fastGrenade)setInterval(()=>{if(jobs.length||!(globalThis.aacPlayersActive?.()??true))return;queue(s=>{for(const pc of s.liveObjects('HumanController',['bDeleteMe']).filter(notEntry)){
  const v=s.readProperties(pc.address,['NextSwapAllowed']).NextSwapAllowed;if(typeof v==='number'&&v>0)s.writeProperty(pc.address,'NextSwapAllowed',0);}}).catch(()=>{});},200).unref?.();
 const onLevel=()=>{roundsDone=0;halfRounds=0;halfDone=false;setTimeout(applyPrep,3000);};
 return {onRoundEnded,onLevel,knownMaps,prepSeconds:()=>prepNow??PREP,settings:()=>settings,adminPassword,iniOverrides,runQueued,pending:()=>jobs.length>0,prepare,publishInfo,fetchClass,joinWatch,onJoin,onChat,tell,startHttp,serverClass:()=>serverClass,command};
}
