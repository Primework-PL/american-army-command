// Co-op F1 menu data (owner, 8 Nov 2026: Co-op design, COOP-PROPOSAL.md): enemy AI alive / down and the mission
// objectives, read from the level every second and written into AAOGameState by game-ui-state.mjs (replicated, so the
// original ArmyOps.exe shows it too).
// Probe on SF Snake Plain (DEVICE-LOG [MAC] 21:20): the AI has no PlayerReplicationInfo; every NPC controller has
// iNPCTeamID 2 (civilians too), so the controller CLASS decides who is an enemy. Enemies come in waves, so "total" is
// every enemy controller seen this round; a new round (GRI.RemainingTime jumps up) or a new level starts over.
export const ENEMY_CONTROLLERS=/^(NPCGruntController|NPCNCOController|NPCCommandoController|NPCMortarSpotterController|NPCSniperController|NPCBaseSoldierController)\d*$/;
const shortPath=p=>String(p||'').replace(/^[^.]*\./,'');
export function createCoopTracker(){
 let level='',lastRemaining=null;const seen=new Set();
 return {
  read(s,levelObject){
   const gi=s.liveObjects('GameInfo',[]).find(levelObject);const lv=gi?String(gi.address):'';
   if(lv!==level){level=lv;seen.clear();lastRemaining=null;}
   const gri=s.liveObjects('GameReplicationInfo',['RemainingTime']).find(levelObject);const rem=Number(gri?.values?.RemainingTime);
   if(Number.isFinite(rem)){if(lastRemaining!==null&&rem>lastRemaining+5)seen.clear();lastRemaining=rem;}
   let alive=0;
   for(const c of s.liveObjects('Controller',[]).filter(levelObject)){
    if(!ENEMY_CONTROLLERS.test(shortPath(c.path)))continue;
    seen.add(c.address);
    let pawn=0;try{pawn=s.readProperties(c.address,['Pawn']).Pawn;}catch{}
    if(pawn){let h=0;try{h=Number(s.readProperties(pawn,['Health']).Health);}catch{}if(h>0)alive++;}
   }
   // required objectives, grouped by their description (e.g. "Thermite the Stingers." x5 -> one line 2 / 5)
   const groups=new Map();let done=0,total=0;
   for(const o of s.liveObjects('AGP_Objective',[]).filter(levelObject)){
    let v;try{v=s.readProperties(o.address,['bRequiredToWin','bDisabled','AccomplishedBy','AttackDescription']);}catch{continue;}
    if(!v.bRequiredToWin||v.bDisabled)continue;
    const ok=Number(v.AccomplishedBy)!==255;total++;if(ok)done++;
    const name=String(v.AttackDescription||'Objective').replace(/[.\s]+$/,'').slice(0,40)||'Objective';
    const g=groups.get(name)||{name,done:0,total:0};g.total++;if(ok)g.done++;groups.set(name,g);
   }
   return {alive,down:Math.max(0,seen.size-alive),objDone:done,objTotal:total,
    lines:[...groups.values()].slice(0,4).map(g=>`${g.name}|${g.done}|${g.total}`)};
  }
 };
}
