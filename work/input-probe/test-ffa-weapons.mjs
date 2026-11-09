// Deathmatch weapons (ffa-mode.mjs), bug of 8 Nov (owner, 9 Nov: the 2nd player "nie ma broni i musi wpisac AR"): a player
// who joins mid-round gets no kit from RestartPlayer; with the default class R the server only logged "keeps the spawn
// kit (no weapon)" for ever. Now a living pawn without a weapon gets its class kit (newTeamClass) in ~1-2 s, R / AR / S
// alike, and a pawn that has a weapon is never touched.
import assert from 'node:assert/strict';
process.env.AAC_FFA_SPREAD='0';delete process.env.AAC_FFA_CLASS;delete process.env.AAC_FFA_DEFAULT_CLASS;
const {createFFA}=await import('./ffa-mode.mjs');

function world(players){
 const objs=new Map();let n=100;const add=(classes,path,props)=>{const a=++n;objs.set(a,{classes,path,props});return a;};
 add(['LevelInfo'],'Urban_Assault.LevelInfo0',{bAllowRespawn:true,bUnlimitedRespawn:true,bAllowLateJoin:true});
 const game=add(['GameInfo'],'Urban_Assault.AGP_GameTeamObjective0',{$state:'MatchInProgress',RemainingTime:900,bWaitingToStartMatch:false});
 const team=add(['TeamInfo'],'Urban_Assault.TeamInfo0',{TeamIndex:0});
 const ctrl={};
 for(const p of players){const pawn=add(['Pawn'],'Urban_Assault.AGP_Pawn'+n,{Weapon:p.weapon?777:0,Health:100});
  const pri=add(['PlayerReplicationInfo'],'Urban_Assault.PRI'+n,{PlayerName:p.name,Team:team,bOnlySpectator:false,bIsSpectator:false});
  ctrl[p.name]=add(['HumanController'],'Urban_Assault.HumanController'+n,{Pawn:pawn,PlayerReplicationInfo:pri});}
 const calls=[];
 const session={
  liveObjects:(cls)=>[...objs].filter(([,o])=>o.classes.includes(cls)).map(([address,o])=>({address,path:o.path,values:o.props})),
  readObject:(a,fields)=>{const o=objs.get(a);return o?{...o.props}:{};},
  writeProperty:(a,k,v)=>{const o=objs.get(a);if(o)o.props[k]=v;return {ok:true};},
  callFunction:(a,fn,args)=>{calls.push({a,fn,args});return {ok:true};},
  loadObject:(name)=>({ok:true,object:9000}),
  scriptReturn:()=>({ok:true}),scriptNop:()=>({ok:true}),
 };
 return {session,ctrl,calls};
}
const run=(w,chat=[])=>{const ffa=createFFA({getSession:()=>w.session});for(const [who,t] of chat)ffa.onChat(who,t);for(let t=0;t<=5000;t+=1000)ffa.tick(1e6+t);return w.calls;};
const classCalls=(calls,ctrl)=>calls.filter(c=>c.a===ctrl&&c.fn==='newTeamClass');

{const w=world([{name:'Tomiak',weapon:false}]);const calls=run(w);
 assert.equal(classCalls(calls,w.ctrl.Tomiak).length>=1,true,'R player without a weapon gets the class kit');
 assert.ok(calls.some(c=>c.a===w.ctrl.Tomiak&&c.fn==='SwitchToBestWeapon'),'and the weapon is raised');}
{const w=world([{name:'zibi',weapon:true},{name:'TwojaWiesz',weapon:false}]);const calls=run(w);
 assert.equal(classCalls(calls,w.ctrl.zibi).length,0,'a player with a weapon keeps it');
 assert.equal(classCalls(calls,w.ctrl.TwojaWiesz).length>=1,true,'the second player gets a weapon too');}
{const w=world([{name:'Sniper',weapon:false}]);const calls=run(w,[['Sniper','!s']]);
 assert.equal(classCalls(calls,w.ctrl.Sniper).length>=1,true,'S choice without a weapon gets the kit');}
console.log('PASS ffa weapons: R / S player without a weapon gets the class kit in ~1-2 s, a player with a weapon is not touched');
