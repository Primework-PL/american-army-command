import assert from 'node:assert/strict';
import {createGameUIState} from './game-ui-state.mjs';
let roster=[{address:30,path:'Bridge.PlayerReplicationInfo',values:{PlayerName:'Tester'}}];
let actorAddress=20;
const calls=[];let stats=[{address:40,path:'Bridge.STS2_PlayerStatsInfo',values:{PlayerName:'Tester',Kills:2,Deaths:1,Score_Kills:20,Score_Deaths:-10}}];
const session={liveObjects(cls){return cls==='GameInfo'?[{address:10,path:'Bridge.GameInfo'}]:cls==='AAOGameState'?(actorAddress?[{address:actorAddress,path:'Bridge.AAOGameState'}]:[]):cls==='PlayerReplicationInfo'?roster:stats;},
 callFunction(actor,fn,args){calls.push({actor,fn,args});return {ok:true};}};
const level=o=>!o.path.startsWith('Entry.');
const bridge=createGameUIState({getSession:()=>session,levelObject:level});
bridge.tick(1000);
// Counts are authored inside UnrealScript using PlayerStatsIndex, never by name matching in JS.
assert.equal(calls.length,0);
bridge.onKill({killer:'A',victim:'B',weapon:'M4A1'});bridge.tick(Date.now());
assert.equal(calls.at(-1).fn,'AddKill');assert.equal(calls.at(-1).actor,20);
actorAddress=21;bridge.onKill({killer:'A',victim:'B'});bridge.tick(Date.now()+300);
assert.equal(calls.at(-1).actor,21);
console.log('game UI state: ok');
