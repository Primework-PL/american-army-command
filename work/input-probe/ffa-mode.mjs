// Free-for-all deathmatch on a team server (owner, 5 Nov 2026: "deathmatch", option 2: keep the stock team mode
// AGP_GameTeamObjective, whose menus and spawning work, and make everyone an enemy). AAC_FFA=1 turns it on.
//
// Step 1, instant respawn: the stock rules (disassembled with tools/aao285-ucc `dis`) are
//   AGP_GameInfo.CanRespawn        = Level.bAllowRespawn
//   AGP_GameInfo.IsUnlimitedRespawn = Level.bUnlimitedRespawn
//   AGP_GameTeam.CanRespawn        = bAllowRespawn && (bUnlimitedRespawn || FindPlayerStart(C) != None)
// so the map's LevelInfo gets both flags (checked every 2 s, also after a map change), and bAllowLateJoin: without it
// AGP_GameInfo.ShouldSpectate keeps a player who joined mid-round watching (RestartPlayer then does nothing).
// The flags alone are not enough: a dead player waits for the next round (checked 5 Nov on a local server). So a player
// who had a pawn and lost it is started again after AAC_FFA_RESPAWN_S seconds (default 2) with the game's own
// GameInfo.RestartPlayer(aPlayer) (also players on a team who joined mid-round) after the map's spawn points are freed (AGP_PlayerStart._NumSpawned = 0; each allows
// MaxSpawns per round); spectators and players still choosing are never touched.
// Step 2, spread spawns: the player is started at the candidate spot farthest from every living pawn (his StartSpot is
// moved there for the RestartPlayer call and put back; SetLocation on a freshly spawned pawn always fails).
// AAC_FFA_SPREAD=0 keeps the team spawn.
// Step 4, no teamkill punishment: AGP_GameTeam.RecordFriendlyFire (broadcast "Attacked Teammate", radio, ROE points,
// then CheckFriendlyFireLimit's kick / kill) returns at once on this server, and the game's ROE-kick switches are off
// (bEnableROEKick, bEnableROEKickTimer, bEnableROEKickDeath; FFScoreLimit very high).
// Step 5 (owner, 5 Nov): one match of AAC_TIME_LIMIT (20) minutes, RoundsPerMatch 1 (aa-server ini), the winner by kills
// (STS2 counts) announced in its last seconds; no "Cease Fire" message (AGP_Pawn.TakeDamage statement blanked).
// Clients: everyone an enemy + dead bodies gone after 20 s (gpu-init-worker watchFFA).
// Step 6: weapon class by chat (r / ar / s), applied after every respawn; nobody stays without a weapon.
import fs from 'node:fs';import path from 'node:path';
// real kill / death counts per player name from the server's stats objects (Score_Kills / Score_Deaths are points)
const playerEventCounts=(session,levelObject=()=>true)=>{const out=new Map();
 for(const o of session.liveObjects('STS2_PlayerStatsInfo',['PlayerName','Kills','Deaths']).filter(levelObject)){const n=String(o.values.PlayerName||'').trim().toLowerCase();
  if(n&&Number.isInteger(o.values.Kills))out.set(n,{kills:Math.max(0,o.values.Kills),deaths:Math.max(0,o.values.Deaths|0)});}
 return out;};
export const ffaOn=(env=process.env)=>env.AAC_FFA==='1';
export function createFFA({getSession,levelObject=()=>true,log=()=>{},settingsDir='',mapName=()=>'',say=null}){
 let next=0,level=0,lastError='',ffGame=0,announced=false;const pendingChat=[];const spread=process.env.AAC_FFA_SPREAD!=='0';let nodes=null,nodesLevel=0;const respawnMs=Math.max(0,Number(process.env.AAC_FFA_RESPAWN_S??2))*1000,life=new Map();
 // Test only (AAC_FFA_TEST_KILL=<seconds>): every player's pawn is killed once that long after it appears, and the log
 // says when the controller has a pawn again (the respawn check; no shooting needed).
 const testKill=Number(process.env.AAC_FFA_TEST_KILL||0)*1000,seen=new Map();
 const testTick=(s,now)=>{for(const c of s.liveObjects('HumanController',[]).filter(levelObject)){const k=c.address,st=seen.get(k)||{};seen.set(k,st);const pawn=s.readObject(c.address,['Pawn']).Pawn;
   if(pawn&&!st.first){st.first=now;st.pawn=pawn;log('ffa test: '+c.path+' has pawn '+pawn);}
   if(pawn&&st.first&&!st.ff&&now-st.first>=5000){st.ff=1;const pri=s.readObject(c.address,['PlayerReplicationInfo']).PlayerReplicationInfo;const g=s.liveObjects('GameInfo',[]).find(levelObject);
    const before=s.readObject(pri,['Score_ROE']).Score_ROE;const r=s.callFunction(g.address,'RecordFriendlyFire',{ShooterPRI:pri,VictimPawn:pawn,FFScore:100});
    log('ffa test: friendly fire 100 -> '+(r.ok?'ok':r.error)+', ROE '+before+' -> '+s.readObject(pri,['Score_ROE']).Score_ROE);}
   if(pawn&&st.first&&!st.killed&&now-st.first>=testKill){const r=s.callFunction(pawn,'Died',{Killer:0});st.killed=now;log('ffa test: killed '+c.path+' ('+(r.ok?'ok':r.error)+')');}
   if(st.killed&&!st.back&&pawn&&pawn!==st.pawn){st.back=now;log('ffa test: '+c.path+' respawned after '+((now-st.killed)/1000).toFixed(1)+' s (pawn '+pawn+')');}
   if(st.killed&&!st.back&&!st.dead&&!pawn){st.dead=now;log('ffa test: '+c.path+' is dead (no pawn)');}}};

 const dist2=(a,b)=>(a.X-b.X)**2+(a.Y-b.Y)**2+(a.Z-b.Z)**2;
 // Candidate spots of the current map (cached per LevelInfo): every player start of both teams, every coop / ESS
 // objective point (Urban_Assault has 40 spread over the map and no PathNode at all) and spots where players really
 // walked (recorded every 5 s, 256-unit grid, kept in <dir>/ffa-spots-<map>.json; dir = AAC_FFA_SPOTS_DIR or the folder of
 // the server settings file, /opt/aac/servers on the VDS).
 const spotsDir=process.env.AAC_FFA_SPOTS_DIR||(settingsDir||'');let walked=new Map(),walkedMap='',saveAt=0,recordAt=0;
 const spotsFile=m=>spotsDir&&/^[\w-]{1,64}$/.test(m)?path.join(spotsDir,'ffa-spots-'+m+'.json'):'';
 const loadWalked=m=>{if(walkedMap===m)return;walkedMap=m;walked=new Map();const f=spotsFile(m);if(!f)return;
  try{for(const v of JSON.parse(fs.readFileSync(f,'utf8')))if(Number.isFinite(v.X))walked.set(key(v),v);}catch{}};
 const key=v=>[v.X,v.Y,v.Z].map(x=>Math.round(x/256)).join(',');
 let nodesWalked=0;const spots=(s,lvl)=>{if(nodes&&nodesLevel===lvl&&walked.size-nodesWalked<20)return [...nodes,...walked.values()];nodesLevel=lvl;nodesWalked=walked.size;
  const loc=o=>s.readObject(o.address,['Location']).Location;
  const fixed=s.liveObjects('NavigationPoint',[]).filter(levelObject).map(loc).filter(v=>v&&Number.isFinite(v.X));
  // coop objective points can be in the air (owner fell from one at Alpha on Urban_Assault): used only with a spot a
  // player really walked within 400 units and 100 units of height
  const near=v=>[...walked.values()].some(w=>(w.X-v.X)**2+(w.Y-v.Y)**2<400**2&&Math.abs(w.Z-v.Z)<100);
  fixed.push(...s.liveObjects('AGP_CoopESSObjective',[]).filter(levelObject).map(loc).filter(v=>v&&Number.isFinite(v.X)&&near(v)));
  nodes=fixed;log('ffa: '+fixed.length+' fixed spawn spots + '+walked.size+' walked spots on this map');return [...nodes,...walked.values()];};
 const record=(s,now,mapName)=>{if(now<recordAt)return;recordAt=now+5000;loadWalked(mapName);let added=0;
  for(const p of s.liveObjects('Pawn',[]).filter(levelObject)){const v=s.readObject(p.address,['Location','Health','Physics']);
   if(!(v.Health>0)||v.Physics!==1||!v.Location)continue;const k=key(v.Location);if(walked.has(k))continue;walked.set(k,{X:v.Location.X,Y:v.Location.Y,Z:v.Location.Z});added++;}
  const f=spotsFile(mapName);if(added&&f&&now>saveAt){saveAt=now+60000;try{fs.writeFileSync(f+'.tmp',JSON.stringify([...walked.values()].slice(-4000)));fs.renameSync(f+'.tmp',f);}catch(e){log('ffa: spots not saved: '+e.message);}}};
 // the spot farthest from every living pawn (a little random among the best ones)
 const pickFar=(s,lvl,skip=new Set())=>{const list=spots(s,lvl).filter(v=>!skip.has(key(v)));if(list.length<4)return null;
  const others=s.liveObjects('Pawn',[]).filter(levelObject).map(p=>s.readObject(p.address,['Location','Health'])).filter(v=>v.Location&&v.Health>0).map(v=>v.Location);
  const ranked=list.map(v=>({v,d:others.length?Math.min(...others.map(o=>dist2(o,v))):Math.random()})).sort((a,b)=>b.d-a.d);
  const top=ranked.slice(0,Math.max(1,Math.min(5,Math.ceil(ranked.length/10))));return top[Math.floor(Math.random()*top.length)].v;};

 // Weapon class (owner, 5 Nov: "choose between R, S and AR"; a respawn without a weapon is critical): the player types
 // r / ar / s in chat (default r); it is applied with the game's own HumanController.AdminForceClass(Who, WhichClass)
 // right after every respawn (and at once when alive). Codes as the game knows them: R = ClassRifleman, AR =
 // ClassAutomaticRifleman, S24 = M24 sniper (Urban_Assault's sniper slots; "S" alone would be the M82).
 const CLASSES={r:{code:'R',label:'Rifleman (M16)'},ar:{code:'AR',label:'Automatic Rifleman (M249)'},s:{code:'S24',label:'Sniper (M24)'}};
 const choice=new Map(),told=new Set(),noWeapon=new Map(),forced=new Map();
 const tell=(s,ctrl,text)=>{try{s.callFunction(ctrl,'ClientMessage',{S:text});}catch{}};
 const forceClass=(s,ctrl,name,why)=>{const k=choice.get(String(name).toLowerCase())||'r';const c=CLASSES[k];
  const r=s.callFunction(ctrl,'AdminForceClass',{Who:name,WhichClass:c.code});log('ffa: '+name+' -> '+c.code+' ('+why+(r.ok?'':', '+r.error)+')');return r.ok;};
 return {onChat(name,text){const t=String(text||'').trim().toLowerCase().replace(/^[!\/]/,'');if(!CLASSES[t])return false;
  choice.set(String(name).toLowerCase(),t);pendingChat.push(String(name));return true;},
 tick(now=Date.now()){if(now<next)return;next=now+1000;const s=getSession();if(!s)return;
  try{const L=s.liveObjects('LevelInfo',[]).filter(levelObject);
   for(const l of L){const v=s.readObject(l.address,['bAllowRespawn','bUnlimitedRespawn','bAllowLateJoin']);if(v.bAllowRespawn===true&&v.bUnlimitedRespawn===true&&v.bAllowLateJoin===true)continue;
    for(const k of ['bAllowRespawn','bUnlimitedRespawn','bAllowLateJoin']){const r=s.writeProperty(l.address,k,true);if(!r.ok)throw new Error(k+': '+r.error);}
    if(level!==l.address){level=l.address;log('ffa: instant respawn on ('+l.path+')');}}
   if(spread)record(s,now,mapName());
   // no teamkill punishment (once per game object)
   const g0=s.liveObjects('GameInfo',[]).find(levelObject);
   if(g0&&ffGame!==g0.address){const r=s.scriptReturn?.('AGP_GameTeam','RecordFriendlyFire','0a');
    if(!r?.ok)throw new Error('RecordFriendlyFire: '+(r?.error||'scriptReturn missing'));
    for(const k of ['bEnableROEKick','bEnableROEKickTimer','bEnableROEKickDeath'])s.writeProperty(g0.address,k,false);
    // AGP_Pawn.TakeDamage 0x0b5a-0x0ba1: HumanController.NotifyAdminMessage("Cease Fire - You are hitting a friendly.")
    const cf=s.scriptNop?.('AGP_Pawn','TakeDamage',0x0b5a,0x0ba1,'Cease Fire');if(!cf?.ok)log('ffa: cease-fire message kept: '+(cf?.error||'scriptNop missing'));
    s.writeProperty(g0.address,'FFScoreLimit',1000000000);ffGame=g0.address;log('ffa: no teamkill punishment (RecordFriendlyFire off, ROE kicks off, no cease-fire message)');}
   // end of the deathmatch (one round of AAC_TIME_LIMIT minutes): the player with the most kills wins
   if(g0&&say){const rt=s.readObject(g0.address,['RemainingTime']).RemainingTime;
    if(rt>15)announced=false;
    else if(!announced&&rt>0&&rt<=5){announced=true;const counts=playerEventCounts(s,levelObject);
     const names=new Map(s.liveObjects('PlayerReplicationInfo',['PlayerName']).filter(levelObject).map(p=>[String(p.values.PlayerName||'').trim().toLowerCase(),String(p.values.PlayerName||'').trim()]));
     const top=[...counts.entries()].filter(([n])=>names.has(n)).sort((a,b)=>b[1].kills-a[1].kills||a[1].deaths-b[1].deaths);
     if(top.length){const [n,v]=top[0];const msg='Deathmatch over: '+names.get(n)+' wins with '+v.kills+' kills'+(top[1]?' ('+names.get(top[1][0])+' '+top[1][1].kills+')':'');say(msg);log('ffa: '+msg);}}}
   // instant respawn
   const game=s.liveObjects('GameInfo',[]).find(levelObject);
   const gameState=game?s.readObject(game.address,[]).$state:'';
   if(game)for(const c of s.liveObjects('HumanController',[]).filter(levelObject)){const v=s.readObject(c.address,['Pawn','PlayerReplicationInfo']);
    const st=life.get(c.address)||{};life.set(c.address,st);
    if(v.Pawn){st.alive=true;st.deadAt=0;continue;}
    if(!v.PlayerReplicationInfo)continue;
    // dead players, and players on a team who joined mid-round (they would watch until the round ends)
    const pri=s.readObject(v.PlayerReplicationInfo,['bOnlySpectator','bIsSpectator','PlayerName','Team']);if(pri.bOnlySpectator||(!pri.Team&&pri.bIsSpectator))continue;
    const tIdx=pri.Team?s.readObject(pri.Team,['TeamIndex']).TeamIndex:255;
    if(!st.alive&&!((tIdx===0||tIdx===1)&&gameState==='MatchInProgress'))continue;
    if(!st.deadAt){st.deadAt=now;continue;}
    if(now-st.deadAt<respawnMs)continue;
    // every AGP_PlayerStart allows MaxSpawns per round (_NumSpawned counts them): free them again first
    for(const ps of s.liveObjects('AGP_PlayerStart',['_NumSpawned']).filter(levelObject))if(ps.values._NumSpawned)s.writeProperty(ps.address,'_NumSpawned',0);
    // AGP_GameTeam.FindPlayerStart returns the player's own StartSpot only while bWaitingToStartMatch (before a round):
    // set for this one call, then back
    const waiting=s.readObject(game.address,['bWaitingToStartMatch']).bWaitingToStartMatch;
    if(!waiting)s.writeProperty(game.address,'bWaitingToStartMatch',true);
    // spread: the player's own start spot is moved to the chosen spot for this call (SetLocation on a fresh pawn fails;
    // the engine's spawn fits the new pawn at the start spot), then put back
    // a player who joined mid-round has no StartSpot (it is the class slot picked in the round's menu): he gets a
    // rifleman slot (any AGP_PlayerStart when none is called ClassRifleman*)
    if(!s.readObject(c.address,['StartSpot']).StartSpot){const ps=s.liveObjects('AGP_PlayerStart',[]).filter(levelObject);
     const pick=ps.find(p=>/ClassRifleman/i.test(p.path))||ps[0];if(pick){s.writeProperty(c.address,'StartSpot',pick.address);log('ffa: '+(pri.PlayerName||c.path)+' joined mid-round, slot '+pick.path);}}
    const spot=spread?s.readObject(c.address,['StartSpot']).StartSpot:0;const home=spot?s.readObject(spot,['Location']).Location:null;
    const at=home?pickFar(s,level):null;if(at)s.writeProperty(spot,'Location',{X:at.X,Y:at.Y,Z:at.Z+40});
    let r;try{r=s.callFunction(game.address,'RestartPlayer',{aPlayer:c.address});}finally{if(!waiting)s.writeProperty(game.address,'bWaitingToStartMatch',false);if(at)s.writeProperty(spot,'Location',home);}
    st.deadAt=now;
    if(!r.ok)throw new Error('RestartPlayer: '+r.error);
    const np=s.readObject(c.address,['Pawn']).Pawn;
    // a pawn cannot be moved in the tick it was made (SetLocation fails even by 1 unit): moved on the next tick
    if(np)forced.set(c.address,{name:pri.PlayerName||c.path,at:now+600,why:'respawn'});
    if(np)log('ffa: respawned '+(pri.PlayerName||c.path)+(at?' at '+[at.X,at.Y,at.Z].map(Math.round).join(','):'')+(at&&np?' (pawn at '+Object.values(s.readObject(np,['Location']).Location||{}).slice(0,3).map(Math.round).join(',')+')':''));}
   // weapon classes: after a respawn, after a chat choice, and for any living player without a weapon for 3 s
   if(game)for(const c of s.liveObjects('HumanController',[]).filter(levelObject)){const v=s.readObject(c.address,['Pawn','PlayerReplicationInfo']);if(!v.Pawn||!v.PlayerReplicationInfo)continue;
    const name=s.readObject(v.PlayerReplicationInfo,['PlayerName']).PlayerName||'';if(!name)continue;
    if(!told.has(name.toLowerCase())){told.add(name.toLowerCase());tell(s,c.address,'Deathmatch: type r (M16), ar (M249) or s (M24 sniper) in chat to choose your weapon.');}
    const f=forced.get(c.address);if(f&&now>=f.at){forced.delete(c.address);forceClass(s,c.address,name,f.why);continue;}
    const i=pendingChat.findIndex(n=>n.toLowerCase()===name.toLowerCase());if(i>=0){pendingChat.splice(i,1);if(forceClass(s,c.address,name,'chat'))tell(s,c.address,'Weapon: '+CLASSES[choice.get(name.toLowerCase())].label);continue;}
    const w=s.readObject(v.Pawn,['Weapon','Health']);if(w.Weapon||!(w.Health>0)){noWeapon.delete(c.address);continue;}
    if(!noWeapon.has(c.address))noWeapon.set(c.address,now);else if(now-noWeapon.get(c.address)>3000){noWeapon.delete(c.address);forceClass(s,c.address,name,'no weapon');}}
   if(testKill)testTick(s,now);
   lastError='';}
  catch(e){next=now+10000;if(e.message!==lastError){lastError=e.message;log('ffa: '+e.message);}}}};
}
