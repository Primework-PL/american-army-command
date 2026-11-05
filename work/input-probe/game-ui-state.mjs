// Optional native-engine UI bridge. Counts come from STS2 events, never from Score_Kills/Score_Deaths (points).
// Enabled only with AAC_GAME_UI=1; every client must have the same AAO285UI package before deployment.
export function playerEventCounts(session,levelObject=()=>true){
 const result=new Map();
 for(const o of session.liveObjects('STS2_PlayerStatsInfo',['PlayerName','Kills','Deaths']).filter(levelObject)){
  const name=String(o.values.PlayerName||'').trim().toLowerCase();if(!name)continue;
  if(!Number.isInteger(o.values.Kills)||!Number.isInteger(o.values.Deaths))continue;
  result.set(name,{kills:Math.max(0,o.values.Kills),deaths:Math.max(0,o.values.Deaths)});
 }
 return result;
}
export function createGameUIState({getSession,levelObject,log=()=>{}}){
 let actor=0,game=0,next=0,used=0,lastError='';const events=[];
 const check=r=>{if(!r?.ok)throw new Error(r?.error||'engine call failed');return r;};
 return {
  onKill(event){events.push({...event,queued:Date.now()});if(events.length>8)events.shift();},
  tick(now=Date.now()){
   if(now<next)return;next=now+250;const s=getSession();if(!s)return;
   try{
    const g=s.liveObjects('GameInfo',[]).find(levelObject);if(!g)return;
    if(game!==g.address){game=g.address;actor=0;used=0;events.length=0;}
    const liveActor=s.liveObjects('AAOGameState',[]).find(levelObject)?.address||0;
    if(actor!==liveActor){actor=0;used=0;}
    if(!actor){
     actor=liveActor;
     if(!actor)throw new Error('AAOGameState not created by AAOBootstrap');
     log('game UI: replicated state ready');
    }
    const counts=playerEventCounts(s,levelObject);
    const players=s.liveObjects('PlayerReplicationInfo',['PlayerName']).filter(levelObject).filter(p=>p.values.PlayerName).slice(0,64);
    for(let i=0;i<Math.max(used,players.length);i++){
     const p=players[i],v=p&&counts.get(p.values.PlayerName.trim().toLowerCase());
     check(s.callFunction(actor,'UpdatePlayer',{Slot:i,P:p?.address||0,K:v?.kills??-1,D:v?.deaths??-1}));
    }
    used=players.length;
    while(events.length){const e=events.shift();if(now-e.queued>8000)continue;
     check(s.callFunction(actor,'AddKill',{KillerName:e.killer,VictimName:e.victim,Weapon:e.weapon,
      KillerTeam:e.killerTeam??255,VictimTeam:e.victimTeam??255,bHeadshot:!!e.headshot,bSuicide:!!e.suicide,bTeamkill:!!e.teamkill}));}
    lastError='';
   }catch(e){next=now+5000;if(e.message!==lastError){log('game UI: '+e.message);lastError=e.message;}}
  }
 };
}
