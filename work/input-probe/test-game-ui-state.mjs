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
// Countries bind to PRI identity, survive state-actor replacement, and clear on slot reuse/travel.
let now=Date.now()+1000;
roster[0].values.PlayerID=7;
bridge.onIdentity({pri:30,id:7},{account:'AccountDifferentFromNickname',country:'pl'});
bridge.tick(now);
// identity push = SetAccount, SetCountry, SetTier (account tier badge on the Score page, 6 Nov 2026)
assert.deepEqual(calls.at(-1),{actor:21,fn:'SetTier',args:{P:30,T:0}});
assert.deepEqual(calls.at(-2),{actor:21,fn:'SetCountry',args:{P:30,Code:'PL'}});
assert.deepEqual(calls.at(-3),{actor:21,fn:'SetAccount',args:{P:30,Account:'AccountDifferentFromNickname'}});
actorAddress=22;bridge.tick(now+=300);
assert.equal(calls.at(-1).actor,22);
bridge.onIdentity({pri:30,id:7},{account:null,country:'de'});bridge.tick(now+=300);
assert.equal(calls.at(-3).args.Account,'','missing authenticated account clears profile binding');
assert.equal(calls.at(-2).args.Code,'');
bridge.onIdentity({pri:30,id:7},{account:'Account',country:'invalid'});bridge.tick(now+=300);
assert.equal(calls.at(-2).args.Code,'');
roster[0].values.PlayerID=8;const count=calls.length;bridge.tick(now+=300);
assert.equal(calls.length,count,'reused PRI must not receive previous country');
bridge.onIdentity({pri:30,id:8},{account:'Account',country:'GB'});roster=[];
bridge.tick(now+=300);assert.equal(calls.length,count,'disconnected PRI removed');
roster=[{address:30,path:'Bridge.PRI',values:{PlayerID:8}}];
bridge.onIdentity({pri:30,id:8},{account:'Account',country:'GB'});
const originalLive=session.liveObjects;
session.liveObjects=function(cls,...args){return cls==='GameInfo'?[{address:11,path:'Urban_Assault.GameInfo'}]:originalLive.call(this,cls,...args);};
bridge.tick(now+=300);assert.equal(calls.length,count,'map travel clears cached identity');
console.log('game UI countries: exact PRI/ID, actor replacement, missing account, invalid code, disconnect and map travel ok');

// All-time totals must be validated separately from round points.
bridge.onIdentity({pri:30,id:8},{account:'Account',tracker:{kills:3412,deaths:2180}});
bridge.tick(now+=300);
// SetTracker is the 4th call from the end: SetTracker, SetAccount, SetCountry, SetTier
assert.deepEqual(calls.at(-4).args,{P:30,K:3412,D:2180});
for(const tracker of [null,{kills:-1,deaths:2},{kills:3.5,deaths:1},{kills:2147483648,deaths:0}]){
 bridge.onIdentity({pri:30,id:8},{account:'Account',tracker});bridge.tick(now+=300);
 assert.deepEqual(calls.at(-4).args,{P:30,K:-1,D:-1});
}
bridge.onIdentity({pri:30,id:8},{account:null,tracker:{kills:100,deaths:2}});bridge.tick(now+=300);
assert.deepEqual(calls.at(-4).args,{P:30,K:-1,D:-1});
bridge.onIdentity({pri:30,id:8},{account:'Account',tracker:{kills:0,deaths:0}});bridge.tick(now+=300);
assert.deepEqual(calls.at(-4).args,{P:30,K:0,D:0});
console.log('game UI tracker: validated all-time counts, absent vs real zero, no unauthenticated data');

// Missing ranked data differs from a real placement/unranked account.
for (const [ranked,account,available,level,progress] of [
 [{mode:'5v5',level:9,progress:0.4},'Account',true,9,0.4],
 [{mode:'5v5',level:null,progress:0},'Account',true,0,0],
 [null,'Account',false,0,0],
 [{mode:'1v1',level:9,progress:0.4},'Account',false,0,0],
 [{mode:'5v5',level:11,progress:0.4},'Account',false,0,0],
 [{mode:'5v5',level:2,progress:NaN},'Account',false,0,0],
 [{mode:'5v5',level:2,progress:1.1},'Account',false,0,0],
 [{mode:'5v5',level:2,progress:0.1},null,false,0,0],
]) {
 bridge.onIdentity({pri:30,id:8},{account,ranked});bridge.tick(now+=300);
 assert.deepEqual(calls.at(-5),{actor:22,fn:'SetRanked',args:{P:30,bAvailable:available,RankLevel:level,Progress:progress}});
}
console.log('game UI ranked: valid levels, unranked, missing, wrong mode and invalid payloads');
{// Deathmatch STREAK: kills since the last death per player, written with SetStreak once per change
 const calls=[];const roster=[{address:31,path:'Bridge.PlayerReplicationInfo',values:{PlayerName:'Ace'}},{address:32,path:'Bridge.PlayerReplicationInfo',values:{PlayerName:'Bob'}}];
 const session={liveObjects(cls){return cls==='GameInfo'?[{address:10,path:'Bridge.GameInfo'}]:cls==='AAOGameState'?[{address:20,path:'Bridge.AAOGameState'}]:cls==='PlayerReplicationInfo'?roster:[];},
  callFunction(actor,fn,args){calls.push({fn,args});return {ok:true};},writeProperty(){return {ok:true};}};
 const ui=createGameUIState({getSession:()=>session,levelObject:o=>!o.path.startsWith('Entry.'),freeForAll:true});
 ui.tick(1000);ui.onKill({killer:'Ace',victim:'Bob'});ui.onKill({killer:'Ace',victim:'Bob',teamkill:true});ui.tick(2000);
 const st=calls.filter(c=>c.fn==='SetStreak');assert.deepEqual(st.map(c=>[c.args.P,c.args.N]),[[31,2],[32,0]]);
 ui.onKill({killer:'Bob',victim:'Ace'});ui.tick(3000);const st2=calls.filter(c=>c.fn==='SetStreak').slice(2);assert.deepEqual(st2.map(c=>[c.args.P,c.args.N]),[[31,0],[32,1]]);
 console.log('game UI streak: kills since the last death, teamkills count on deathmatch, reset on death');}
