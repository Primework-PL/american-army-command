// Optional native-engine UI bridge. Counts come from STS2 events, never from Score_Kills/Score_Deaths (points).
// Enabled only with AAC_GAME_UI=1; every client must have the same AAO285UI package before deployment.
import {createCoopTracker} from './coop-state.mjs';
export function createGameUIState({getSession,levelObject,log=()=>{},freeForAll=false,coop=false}){
 const coopTracker=coop?createCoopTracker():null;let coopKey='',coopNext=0;
 let actor=0,game=0,next=0,lastError='',spawnTried=0;const events=[];const countries=new Map();
 let talking=[],talkKey='';let info=[],infoDone=[];const streak=new Map(),streakDone=new Map();  // Deathmatch STREAK: kills since the last death;  // Server info rows (AAOGameState.InfoRows)  // team voice: names talking now (aa-server polls /api/voice/talking)
 const check=r=>{if(!r?.ok)throw new Error(r?.error||'engine call failed');return r;};
 return {
  // Identity producer must capture this exact PRI and PlayerID before resolving the account.
  onIdentity({pri,id},who){
   if(!Number.isInteger(pri)||!pri||!Number.isInteger(id))return;
   const code=who?.account&&typeof who.country==='string'?who.country.toUpperCase():'';
   const t=who?.tracker, valid=!!who?.account&&t&&[t.kills,t.deaths].every(v=>Number.isInteger(v)&&v>=0&&v<=2147483647);
   const tracker=valid?{kills:t.kills,deaths:t.deaths}:null;
   const r=who?.ranked;
   const ranked=who?.account&&r?.mode==='5v5'&&(r.level===null||Number.isInteger(r.level)&&r.level>=1&&r.level<=10)&&Number.isFinite(r.progress)&&r.progress>=0&&r.progress<=1?r:null;
   const tier={staff:1,vip:2,veteran:3}[who?.tier]||0;
   countries.set(pri,{id,tracker,ranked,tier,code:/^[A-Z]{2}$/.test(code)?code:'',account:typeof who?.account==='string'?who.account.slice(0,64):''});
  },
  // Tracker tab (game-tracker.mjs): the signed-in account of the player with this PlayerID, '' when not signed in
  accountOf(id){for(const e of countries.values())if(e.id===id)return e.account||'';return '';},
  setInfo(rows){info=(rows||[]).slice(0,12).map(r=>String(r).slice(0,120));},
  setTalking(names){talking=(names||[]).map(n=>String(n).toLowerCase()).slice(0,16);},
  onKill(event){if(freeForAll){const k=String(event.killer||'').toLowerCase(),v=String(event.victim||'').toLowerCase();
    if(v)streak.set(v,0);if(k&&k!==v&&!event.suicide)streak.set(k,(streak.get(k)||0)+1);}
   events.push({...event,queued:Date.now()});if(events.length>8)events.shift();},
  tick(now=Date.now()){
   if(now<next)return;next=now+250;const s=getSession();if(!s)return;
   try{
    const g=s.liveObjects('GameInfo',[]).find(levelObject);if(!g)return;
    if(game!==g.address){game=g.address;actor=0;coopKey='';events.length=0;countries.clear();talkKey='';infoDone=[];streak.clear();streakDone.clear();}
    const liveActor=s.liveObjects('AAOGameState',[]).find(levelObject)?.address||0;
    if(actor!==liveActor){actor=0;infoDone=[];coopKey='';}
    if(!actor){
     actor=liveActor;
          if(!actor&&spawnTried!==g.address){spawnTried=g.address;
      // AAOBootstrap added AFTER the level started (GameInfo.AddMutator), not on the map URL: with ?Mutator= the game
      // kept every spawn weapon in WaitingForReplication. Its PostBeginPlay spawns AAOGameState.
      const r=s.callFunction(g.address,'AddMutator',{mutname:'AAO285UI.AAOBootstrap',bUserAdded:false});
      log('game UI: AddMutator AAOBootstrap '+(r.ok?'ok':'failed: '+r.error));
      // local design previews only (AAC_UI_FIXTURE=1 with a --layout-fixture package): synthetic roster for screenshots
      if(process.env.AAC_UI_FIXTURE==='1'){const f=s.callFunction(g.address,'AddMutator',{mutname:'AAO285UI.AAOLayoutFixture',bUserAdded:false});log('game UI: AddMutator AAOLayoutFixture '+(f.ok?'ok':'failed: '+f.error));}
      actor=s.liveObjects('AAOGameState',[]).find(levelObject)?.address||0;}
     if(!actor)throw new Error('AAOGameState not created');
     log('game UI: replicated state ready');
    }
    // Deathmatch: the Score page shows one shared list (AAOGameState.bFreeForAll, replicated to every client)
    if(freeForAll)check(s.writeProperty(actor,'bFreeForAll',true));
    if(countries.size){
     const roster=s.liveObjects('PlayerReplicationInfo',['PlayerID','bDeleteMe']).filter(levelObject);
     for(const [pri,entry] of countries){
      const current=roster.find(p=>p.address===pri);
      if(!current||current.values?.PlayerID!==entry.id){countries.delete(pri);continue;}
      // Repeat after native Timer has registered/reordered slots; no display-name matching.
      check(s.callFunction(actor,'SetRanked',{P:pri,bAvailable:!!entry.ranked,RankLevel:entry.ranked?.level??0,Progress:entry.ranked?.level?entry.ranked.progress:0}));
      check(s.callFunction(actor,'SetTracker',{P:pri,K:entry.tracker?.kills??-1,D:entry.tracker?.deaths??-1}));
      check(s.callFunction(actor,'SetAccount',{P:pri,Account:entry.account}));
      check(s.callFunction(actor,'SetCountry',{P:pri,Code:entry.code}));
      check(s.callFunction(actor,'SetTier',{P:pri,T:entry.tier|0}));
     }
    }
    // Server info rows: written once per change (a new map makes a new AAOGameState: infoDone resets with the actor)
    if(info.length||infoDone.length)for(let i=0;i<12;i++){const v=info[i]||'';if(infoDone[i]===v)continue;check(s.callFunction(actor,'SetInfoRow',{I:i,S:v}));infoDone[i]=v;}
    if(freeForAll&&streak.size){for(const p of s.liveObjects('PlayerReplicationInfo',['PlayerName']).filter(levelObject)){const n=String(p.values?.PlayerName||'').toLowerCase();
      const v=Math.min(255,streak.get(n)||0);if(streakDone.get(p.address)===v)continue;check(s.callFunction(actor,'SetStreak',{P:p.address,N:v}));streakDone.set(p.address,v);}}
    // Co-op (AAC_KIND=coop): enemy AI alive / down, required objectives (coop-state.mjs), once a second, written on change
    if(coopTracker&&now>=coopNext){coopNext=now+1000;const c=coopTracker.read(s,levelObject);const key=JSON.stringify(c);
     if(key!==coopKey){check(s.callFunction(actor,'SetCoop',{AliveN:c.alive,DownN:c.down,ObjD:c.objDone,ObjT:c.objTotal}));
      for(let i=0;i<4;i++)check(s.callFunction(actor,'SetCoopObj',{I:i,S:c.lines[i]||''}));coopKey=key;}}
    // Team voice: PlayerID + 1 of everyone talking -> AAOGameState.SpeakIds (replicated; clients filter by team)
    {const ids=[];if(talking.length)for(const p of s.liveObjects('PlayerReplicationInfo',['PlayerID','PlayerName']).filter(levelObject))
      if(talking.includes(String(p.values?.PlayerName||'').toLowerCase())&&ids.length<16)ids.push((p.values.PlayerID|0)+1);
     const key=ids.join(',');if(key!==talkKey){check(s.writeProperty(actor,'SpeakIds',[...ids,...Array(16-ids.length).fill(0)]));talkKey=key;}}
    // AAOGameState.Timer reads the authoritative PlayerStatsIndex in UnrealScript.
    // Do not overwrite it by matching display names (which can be reused).
    while(events.length){const e=events.shift();if(now-e.queued>8000)continue;
     check(s.callFunction(actor,'AddKill',{KillerName:e.killer,VictimName:e.victim,Weapon:e.weapon,
      KillerTeam:e.killerTeam??255,VictimTeam:e.victimTeam??255,bHeadshot:!!e.headshot,bSuicide:!!e.suicide,bTeamkill:!!e.teamkill}));}
    lastError='';
   }catch(e){next=now+5000;if(e.message!==lastError){log('game UI: '+e.message);lastError=e.message;}}
  }
 };
}
