// round-stats.mjs + kill-feed round lines: headshots, grenade kills, kills in one round (Tracker medals, 5 Nov 2026).
import assert from 'assert';import {createRoundStats} from './round-stats.mjs';import {parseRoundLine,parseKillLine} from './kill-feed.mjs';
assert.equal(parseRoundLine('ServerStatus:20261105:201500:Round:Started'),'started');
assert.equal(parseRoundLine('ServerStatus:20261105:201800:Round:Ended'),'ended');
assert.equal(parseRoundLine('ServerStatus:20261105:201800:RoundWinner:1'),null);
assert.equal(parseRoundLine('ScriptLog:20261105:201500:A:Killed:B:AGP_Inventory.ProjectileDamage556mm'),null);
assert.ok(parseKillLine('ScriptLog:20261105:201500:A:Killed:B:AGP_Inventory.ProjectileDamage556mm'));
const k=(killer,victim,o={})=>({killer,victim,suicide:false,teamkill:false,headshot:false,grenade:false,...o});
const s=createRoundStats();
s.onRound('started');
for(let i=0;i<5;i++)s.onKill(k('A','B'+i,{headshot:i<2}));
s.onKill(k('A','A',{suicide:true}));s.onKill(k('A','C',{teamkill:true}));s.onKill(k('C','D',{grenade:true}));
assert.equal(s.roundKills('A'),5);
s.onRound('ended');
assert.deepEqual(s.of('A'),{hs:2,gren:0,k3:1,k5:1,k10:0,best:5,fk:0,fd:0,kl:5,dt:1});   // 5 kills; the suicide is a death; the teamkill is no kill
assert.deepEqual(s.of('C'),{hs:0,gren:1,k3:0,k5:0,k10:0,best:1,fk:0,fd:0,kl:1,dt:1});   // teamkilled by A: still a death
assert.deepEqual(s.of('nobody'),{hs:0,gren:0,k3:0,k5:0,k10:0,best:0,fk:0,fd:0,kl:0,dt:0});
// next round: 3 kills, no Ended line before the next Started (map change) still closes the round
s.onRound('started');for(let i=0;i<3;i++)s.onKill(k('A','E'+i));s.onRound('started');
assert.deepEqual(s.of('A'),{hs:2,gren:0,k3:2,k5:1,k10:0,best:5,fk:0,fd:0,kl:8,dt:1});
// free-for-all: everyone on one team, so "teamkills" are the kills
const f=createRoundStats({ffa:true});f.onKill(k('X','Y',{teamkill:true}));assert.equal(f.of('X').best,1);
// deathmatch kills / deaths (tracker 'ffa' stats): every death counts (suicide, fall), only real kills count as kills
f.onKill(k('X','Z',{teamkill:true}));f.onKill(k('Y','Y',{suicide:true}));f.onKill(k(null,'Z'));
assert.equal(f.of('X').fk,2);assert.equal(f.of('Y').fd,2);assert.equal(f.of('Z').fd,2);assert.equal(f.of('Y').fk,0);
assert.equal(s.of('A').fk,0);assert.equal(s.of('B0').fd,0);assert.equal(s.of('B0').dt,1);   // team servers: no ffa counters, deaths still count
console.log('PASS round stats: round lines, kills per round 3/5/10, best round, headshots, grenades, teamkills only in FFA, deathmatch kills / deaths');
