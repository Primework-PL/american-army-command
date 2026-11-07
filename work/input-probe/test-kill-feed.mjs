// kill-feed.mjs: match-log kill lines -> kill feed events (weapon icon, headshot, grenade, suicide, team kill).
import assert from 'node:assert/strict';
import {parseKillLine,parseChatLine,describeKill,createKillFeed} from './kill-feed.mjs';

// chat log lines (BroadcastHandler.WritePRIChatLog via WriteChatLog)
assert.deepEqual(parseChatLine('20261104:221500 (MT: 1:23): DuelA_x1 (Team:0) (Say): votemap 3'),{name:'DuelA_x1',team:0,type:'Say',text:'votemap 3'});
assert.deepEqual(parseChatLine('20261104:221500 (MT: 0:05): zibi (Admin/Team:1) (TeamSay): yes'),{name:'zibi',team:1,type:'TeamSay',text:'yes'});
assert.equal(parseChatLine('20261104:221500 (MT: 0:00): Log file created.'),null);
assert.equal(parseChatLine('20261104:221500 (MT: 0:00): System (DeathMessage):A killed B'),null);

assert.deepEqual(parseKillLine('ScriptLog:20261104:123118:WineTest1:Killed:WineTest1:Engine.Suicided'),{killer:'WineTest1',victim:'WineTest1',damageType:'Engine.Suicided'});
assert.deepEqual(parseKillLine('ScriptLog:20261104:123118:a:b:Killed:c:AGP_Inventory.ProjectileDamage556mm'),{killer:'a:b',victim:'c',damageType:'AGP_Inventory.ProjectileDamage556mm'});
assert.equal(parseKillLine('ScriptLog:20261104:122018:PStart:WineTest1:ASSAULT WEST:AGP_Characters.ClassRifleman:1:1'),null);
assert.equal(parseKillLine('ServerStatus:20261104:123029:Round:Ended'),null);

// rifle kill: weapon from the killer's pawn, headshot only for bullets
let e=describeKill({killer:'A',victim:'B',damageType:'AGP_Inventory.ProjectileDamage556mm'},{killerTeam:0,victimTeam:1,weaponClass:'Weapon_M16A2_Rifle',headshot:true});
assert.deepEqual([e.weapon,e.weaponName,e.headshot,e.grenade,e.teamkill,e.suicide],['m16a2','M16A2',true,false,false,false]);
// unknown weapon class: generic bullet icon
e=describeKill({killer:'A',victim:'B',damageType:'AGP_Inventory.ProjectileDamage9x19mm'},{killerTeam:0,victimTeam:1});
assert.equal(e.weapon,'bullet');
// grenade: from the damage type even if the killer holds a rifle now; never a headshot
e=describeKill({killer:'A',victim:'B',damageType:'AGP_Inventory.GrenadeM67Damage'},{killerTeam:0,victimTeam:1,weaponClass:'Weapon_M16A2_Rifle',headshot:true});
assert.deepEqual([e.weapon,e.grenade,e.headshot],['frag',true,false]);
e=describeKill({killer:'A',victim:'B',damageType:'AGP_Gameplay.FragDamage'},{killerTeam:0,victimTeam:1,weaponClass:'Throw_RGD5_Frag'});
assert.deepEqual([e.weapon,e.weaponName,e.grenade],['frag','RGD-5 frag',true]);
// own grenade, suicide, fall
e=describeKill({killer:'A',victim:'A',damageType:'AGP_Gameplay.GrenadeExplosionDamage'},{killerTeam:0,victimTeam:0});
assert.deepEqual([e.weapon,e.suicide,e.teamkill,e.grenade],['frag',true,false,true]);
e=describeKill({killer:'A',victim:'A',damageType:'Engine.Suicided'},{killerTeam:1,victimTeam:1,weaponClass:'Weapon_M9_Pistol'});
assert.deepEqual([e.weapon,e.suicide],['suicide',true]);
e=describeKill({killer:'A',victim:'A',damageType:'AGP.FallDamage'});
assert.equal(e.weapon,'fall');
// team kill (ROE)
e=describeKill({killer:'A',victim:'B',damageType:'AGP_Inventory.ProjectileDamage762mm'},{killerTeam:1,victimTeam:1,weaponClass:'Weapon_AK47_Rifle'});
assert.deepEqual([e.weapon,e.teamkill],['ak47',true]);
// bled out after a shot: the shooter's weapon
e=describeKill({killer:'A',victim:'B',damageType:'AGP.BleedDamage'},{killerTeam:0,victimTeam:1,weaponClass:'Weapon_M24_Sniper'});
assert.equal(e.weapon,'m24');

// the feed: lines split over writes, events emitted after the tick (setImmediate), teams/weapon/headshots from the session
const objects={1:{PlayerReplicationInfo:11,Pawn:21},2:{PlayerReplicationInfo:12,Pawn:22},11:{PlayerName:'A',Team:31},12:{PlayerName:'B',Team:32},31:{TeamIndex:0},32:{TeamIndex:1},21:{Weapon:41},22:{Weapon:0},41:{$class:'Weapon_M4A1_Rifle_Mod'}};
let heads=0;
objects[3]={PlayerReplicationInfo:11,Pawn:21};  // ghost of A: destroyed controller (bDeleteMe) still in the object table
const session={liveObjects:cls=>cls==='PlayerController'?[{address:3,path:'Urban_Assault.HumanController',values:{bDeleteMe:true}},{address:1,path:'Urban_Assault.HumanController'},{address:2,path:'Urban_Assault.HumanController'}]:
  [{address:51,path:'Urban_Assault.STS2_PlayerStatsInfo',values:{PlayerName:'A',iESSCombatHeadshots:heads}}],
 readObject:(a,names)=>{const o=objects[a]||{};const out={$class:o.$class};for(const n of names)out[n]=o[n];return out;}};
const got=[];const feed=createKillFeed({getSession:()=>session,emit:ev=>got.push(ev),levelObject:o=>!o.values?.bDeleteMe});
await new Promise(r=>setTimeout(r,300));heads=1;  // the snapshot saw 0; the killing shot was a headshot
const enc=s=>new TextEncoder().encode(s);
feed.onMatchLog('logs/x.log',enc('ScriptLog:20261104:123118:A:Kil'));feed.onMatchLog('logs/x.log',enc('led:B:AGP_Inventory.ProjectileDamage556mm\r\n'));
assert.equal(got.length,0);await new Promise(r=>setImmediate(r));
assert.equal(got.length,1);
assert.deepEqual([got[0].killer,got[0].killerTeam,got[0].victim,got[0].victimTeam,got[0].weapon,got[0].headshot],['A',0,'B',1,'m4a1',true]);
feed.onMatchLog('logs/x.log',enc('ScriptLog:20261104:123120:A:Killed:B:AGP_Inventory.ProjectileDamage556mm\r\n'));await new Promise(r=>setImmediate(r));
assert.equal(got[1].headshot,false);  // counter unchanged since the last kill
// a player leaving dies as a suicide after his controller is gone: dropped
feed.onMatchLog('logs/x.log',enc('ScriptLog:20261104:123121:Gone:Killed:Gone:Engine.Suicided\r\n'));await new Promise(r=>setImmediate(r));
assert.equal(got.length,2);
feed.onMatchLog('logs/x.log',enc('ScriptLog:20261104:123122:B:Killed:B:Engine.Suicided\r\n'));await new Promise(r=>setImmediate(r));
assert.equal(got.length,3);assert.equal(got[2].suicide,true);
feed.stop();
// chat: prefix, line and newline arrive in separate writes; onChat runs after the tick
const said=[];const chat=createKillFeed({getSession:()=>null,emit:()=>{},onChat:(n,t,ty)=>said.push([n,t,ty])});
chat.onMatchLog('ChatLogs/ChatLog-x.log',enc('20261104:221500 (MT: 1:23): '));chat.onMatchLog('ChatLogs/ChatLog-x.log',enc('B (Team:1) (Whisper): maplist'));chat.onMatchLog('ChatLogs/ChatLog-x.log',enc('\n'));
assert.equal(said.length,0);await new Promise(r=>setImmediate(r));assert.deepEqual(said,[['B','maplist','Whisper']]);chat.stop();
console.log('kill feed ok');
