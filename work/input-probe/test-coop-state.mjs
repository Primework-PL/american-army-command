import assert from 'node:assert/strict';
import {createCoopTracker} from './coop-state.mjs';
const lo=o=>!/^Entry\./.test(o.path);
let rem=600;const ctrls=[{address:1,path:'SF.NPCGruntController3'},{address:2,path:'SF.NPCBaseCivilianController1'},{address:3,path:'SF.NPCCommandoController0'},{address:4,path:'SF.HumanController0'}];
const pawns={1:11,3:13,4:14};const health={11:100,13:0,14:100};
const objs=[{address:50,path:'SF.AGP_DestroyableObjective1',v:{bRequiredToWin:true,bDisabled:false,AccomplishedBy:255,AttackDescription:'Thermite the Mortars.'}},
 {address:51,path:'SF.AGP_DestroyableObjective2',v:{bRequiredToWin:true,bDisabled:false,AccomplishedBy:0,AttackDescription:'Thermite the Mortars.'}},
 {address:52,path:'SF.AGP_ActivatedObjective0',v:{bRequiredToWin:false,bDisabled:true,AccomplishedBy:255,AttackDescription:'Free Captured POW'}}];
const s={liveObjects(cls){if(cls==='GameInfo')return [{address:9,path:'SF.AAOGame0'}];if(cls==='GameReplicationInfo')return [{address:8,path:'SF.GRI',values:{RemainingTime:rem}}];
  if(cls==='Controller')return ctrls;if(cls==='AGP_Objective')return objs;return [];},
 readProperties(a,names){if(names.includes('Pawn'))return {Pawn:pawns[a]||0};if(names.includes('Health'))return {Health:health[a]};return objs.find(o=>o.address===a).v;}};
const t=createCoopTracker();
let r=t.read(s,lo);
assert.equal(r.alive,1);assert.equal(r.down,1);assert.equal(r.objDone,1);assert.equal(r.objTotal,2);assert.deepEqual(r.lines,['Thermite the Mortars|1|2']);
// the dead commando's controller is destroyed: still counted as down this round
ctrls.splice(2,1);rem=590;r=t.read(s,lo);assert.equal(r.down,1);assert.equal(r.alive,1);
// new round: time jumps up -> counts start over
rem=900;r=t.read(s,lo);assert.equal(r.down,0);assert.equal(r.alive,1);
console.log('coop state: enemies alive/down across waves and rounds, required objectives grouped');
