import assert from 'node:assert/strict';
import {playerEventCounts,createGameUIState} from './game-ui-state.mjs';
let roster=[{address:30,path:'Bridge.PlayerReplicationInfo',values:{PlayerName:'Tester'}}];
let actorAddress=20;
const calls=[];let stats=[{address:40,path:'Bridge.STS2_PlayerStatsInfo',values:{PlayerName:'Tester',Kills:2,Deaths:1,Score_Kills:20,Score_Deaths:-10}}];
const session={liveObjects(cls){return cls==='GameInfo'?[{address:10,path:'Bridge.GameInfo'}]:cls==='AAOGameState'?(actorAddress?[{address:actorAddress,path:'Bridge.AAOGameState'}]:[]):cls==='PlayerReplicationInfo'?roster:stats;},
 callFunction(actor,fn,args){calls.push({actor,fn,args});return {ok:true};}};
const level=o=>!o.path.startsWith('Entry.');
assert.deepEqual(playerEventCounts(session,level).get('tester'),{kills:2,deaths:1});
const bridge=createGameUIState({getSession:()=>session,levelObject:level});
bridge.tick(1000);assert.deepEqual(calls.at(-1).args,{Slot:0,P:30,K:2,D:1});
// Missing source is explicitly unknown, not a fabricated zero or a score-point value.
stats=[];bridge.tick(1250);assert.deepEqual(calls.at(-1).args,{Slot:0,P:30,K:-1,D:-1});
// A departing player must not leave someone else's counters in an old replicated slot.
roster=[];bridge.tick(1500);assert.deepEqual(calls.at(-1).args,{Slot:0,P:0,K:-1,D:-1});
assert.equal(calls.length,3);
// Replaced replication actor is rediscovered even if the GameInfo address is reused.
roster=[{address:31,path:'Bridge.PlayerReplicationInfo',values:{PlayerName:'New'}}];
actorAddress=21;bridge.tick(1750);assert.equal(calls.at(-1).actor,21);
actorAddress=0;bridge.tick(2000);const beforeRecovery=calls.length;
actorAddress=22;bridge.tick(2250);assert.equal(calls.length,beforeRecovery);
bridge.tick(7000);assert.equal(calls.at(-1).actor,22);
console.log('game UI counts: ok');
