// Free-for-all deathmatch on a team server (owner, 5 Nov 2026: "deathmatch", option 2: keep the stock team mode
// AGP_GameTeamObjective, whose menus and spawning work, and make everyone an enemy). AAC_FFA=1 turns it on.
//
// Step 1, instant respawn: the stock rules (disassembled with tools/aao285-ucc `dis`) are
//   AGP_GameInfo.CanRespawn        = Level.bAllowRespawn
//   AGP_GameInfo.IsUnlimitedRespawn = Level.bUnlimitedRespawn
//   AGP_GameTeam.CanRespawn        = bAllowRespawn && (bUnlimitedRespawn || FindPlayerStart(C) != None)
// so the map's LevelInfo gets both flags (checked every 2 s, also after a map change).
// The flags alone are not enough: a dead player waits for the next round (checked 5 Nov on a local server). So a player
// who had a pawn and lost it is started again after AAC_FFA_RESPAWN_S seconds (default 2) with the game's own
// GameInfo.RestartPlayer(aPlayer) after the map's spawn points are freed (AGP_PlayerStart._NumSpawned = 0; each allows
// MaxSpawns per round); spectators and players still choosing are never touched.
// Next steps (not here yet): spawn points spread over the map, everyone shown as an enemy, no teamkill penalty.
export const ffaOn=(env=process.env)=>env.AAC_FFA==='1';
export function createFFA({getSession,levelObject=()=>true,log=()=>{}}){
 let next=0,level=0,lastError='';const respawnMs=Math.max(0,Number(process.env.AAC_FFA_RESPAWN_S??2))*1000,life=new Map();
 // Test only (AAC_FFA_TEST_KILL=<seconds>): every player's pawn is killed once that long after it appears, and the log
 // says when the controller has a pawn again (the respawn check; no shooting needed).
 const testKill=Number(process.env.AAC_FFA_TEST_KILL||0)*1000,seen=new Map();
 const testTick=(s,now)=>{for(const c of s.liveObjects('HumanController',[]).filter(levelObject)){const k=c.address,st=seen.get(k)||{};seen.set(k,st);const pawn=s.readObject(c.address,['Pawn']).Pawn;
   if(pawn&&!st.first){st.first=now;st.pawn=pawn;log('ffa test: '+c.path+' has pawn '+pawn);}
   if(pawn&&st.first&&!st.killed&&now-st.first>=testKill){const r=s.callFunction(pawn,'Died',{Killer:0});st.killed=now;log('ffa test: killed '+c.path+' ('+(r.ok?'ok':r.error)+')');}
   if(st.killed&&!st.back&&pawn&&pawn!==st.pawn){st.back=now;log('ffa test: '+c.path+' respawned after '+((now-st.killed)/1000).toFixed(1)+' s (pawn '+pawn+')');}
   if(st.killed&&!st.back&&!st.dead&&!pawn){st.dead=now;log('ffa test: '+c.path+' is dead (no pawn)');}}};
 return {tick(now=Date.now()){if(now<next)return;next=now+1000;const s=getSession();if(!s)return;
  try{const L=s.liveObjects('LevelInfo',[]).filter(levelObject);
   for(const l of L){const v=s.readObject(l.address,['bAllowRespawn','bUnlimitedRespawn']);if(v.bAllowRespawn===true&&v.bUnlimitedRespawn===true)continue;
    for(const k of ['bAllowRespawn','bUnlimitedRespawn']){const r=s.writeProperty(l.address,k,true);if(!r.ok)throw new Error(k+': '+r.error);}
    if(level!==l.address){level=l.address;log('ffa: instant respawn on ('+l.path+')');}}
   // instant respawn
   const game=s.liveObjects('GameInfo',[]).find(levelObject);
   if(game)for(const c of s.liveObjects('HumanController',[]).filter(levelObject)){const v=s.readObject(c.address,['Pawn','PlayerReplicationInfo']);
    const st=life.get(c.address)||{};life.set(c.address,st);
    if(v.Pawn){st.alive=true;st.deadAt=0;continue;}
    if(!st.alive||!v.PlayerReplicationInfo)continue;
    const pri=s.readObject(v.PlayerReplicationInfo,['bOnlySpectator','bIsSpectator','PlayerName']);if(pri.bOnlySpectator||pri.bIsSpectator)continue;
    if(!st.deadAt){st.deadAt=now;continue;}
    if(now-st.deadAt<respawnMs)continue;
    // every AGP_PlayerStart allows MaxSpawns per round (_NumSpawned counts them): free them again first
    for(const ps of s.liveObjects('AGP_PlayerStart',['_NumSpawned']).filter(levelObject))if(ps.values._NumSpawned)s.writeProperty(ps.address,'_NumSpawned',0);
    // AGP_GameTeam.FindPlayerStart returns the player's own StartSpot only while bWaitingToStartMatch (before a round):
    // set for this one call, then back
    const waiting=s.readObject(game.address,['bWaitingToStartMatch']).bWaitingToStartMatch;
    if(!waiting)s.writeProperty(game.address,'bWaitingToStartMatch',true);
    let r;try{r=s.callFunction(game.address,'RestartPlayer',{aPlayer:c.address});}finally{if(!waiting)s.writeProperty(game.address,'bWaitingToStartMatch',false);}
    st.deadAt=now;
    if(!r.ok)throw new Error('RestartPlayer: '+r.error);
    if(s.readObject(c.address,['Pawn']).Pawn)log('ffa: respawned '+(pri.PlayerName||c.path));}
   if(testKill)testTick(s,now);
   lastError='';}
  catch(e){next=now+10000;if(e.message!==lastError){lastError=e.message;log('ffa: '+e.message);}}}};
}
