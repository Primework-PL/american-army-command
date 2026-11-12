// server-events.mjs: the game server's text lines that become structured events (docs/LOGGING.md), each in its file.
import assert from 'node:assert/strict';
import {classify,createServerEvents} from './server-events.mjs';
import {createLogger} from './aaolog.mjs';

const c=(line,ctx)=>{const e=classify(line,ctx);return e&&[e.stream,e.level,e.event,e.data];};
assert.deepEqual(c('Bringing Level Urban_Assault.myLevel up for play (0) appSeconds: 3.5...'),['app','INFO','map.change',{map:'Urban_Assault'}]);
assert.equal(c('Bringing Level Entry.myLevel up for play (0)'),null);
assert.deepEqual(c('Beginning delayed start',{players:4}),['app','INFO','round.prepare',{players:4}]);
assert.deepEqual(c('Recording round ended stat for 4 players',{players:4}),['app','INFO','round.end',{players:4}]);
assert.deepEqual(c('AACChat zibi: votemap 3'),['chat','INFO','chat.say',{name:'zibi',text:'votemap 3'}]);
assert.deepEqual(c('pac: Cheater1 kicked ([PAC Anticheat] Banned: aimbot)'),['security','WARN','player.kick',{name:'Cheater1',reason:'[PAC Anticheat] Banned: aimbot',by:'pac'}]);
assert.deepEqual(c('ban: Rude kicked (insults)'),['security','WARN','player.kick',{name:'Rude',reason:'insults',by:'server ban'}]);
assert.deepEqual(c('admin: zibi (owner) logged in as server admin'),['security','INFO','admin.login',{name:'zibi',role:'owner',by:'join'}]);
assert.deepEqual(c('admin: zibi (owner) logged in as server admin by chat'),['security','INFO','admin.login',{name:'zibi',role:'owner',by:'chat'}]);
assert.deepEqual(c('admin: zibi (owner) logged in as server admin by chat (failed: no PRI)'),['security','WARN','admin.login_failed',{name:'zibi',role:'owner',by:'chat'}]);
assert.deepEqual(c('admin: Mod (game_admin) admin login failed: refused'),['security','WARN','admin.login_failed',{name:'Mod',role:'game_admin',by:'join'}]);
assert.deepEqual(c('admin: zibi (owner) is a player again by chat'),['security','INFO','admin.logout',{name:'zibi',role:'owner',by:'chat'}]);
assert.equal(c('admin: zibi (owner) is staff; !admin in the chat makes him server admin'),null);
assert.deepEqual(c('control: kick Rude by zibi'),['security','INFO','admin.command',{action:'kick',target:'Rude',by:'zibi'}]);
assert.deepEqual(c('control: map Bridge by zibi'),['security','INFO','admin.command',{action:'map',target:'Bridge',by:'zibi'}]);
assert.deepEqual(c('control: restart by ?'),['security','INFO','admin.command',{action:'restart',target:null,by:'?'}]);
assert.deepEqual(c('slow frame: 180 ms (engine 150, control 20, ffa 5, ui 5) · gap before 190 ms · 12 player(s)'),['app','WARN','tick.slow',{ms:180,engine:150,control:20,ffa:5,ui:5,gap:190,players:12}]);
// tick rate: fine, dropping with players on, and an empty server sleeping at 10 ticks is not a drop
assert.deepEqual(c('alive · 64 ticks/s · tick 2.1 ms avg, 9 ms max',{tickRate:64,players:10}),['app','INFO','tick.stats',{ticks:64,avg:2.1,max:9,players:10,want:64}]);
assert.deepEqual(c('alive · 41 ticks/s · tick 14.0 ms avg, 120 ms max',{tickRate:64,players:10}),['app','WARN','tick.drop',{ticks:41,avg:14,max:120,players:10,want:64}]);
assert.equal(c('alive · 10 ticks/s · tick 1.0 ms avg, 3 ms max',{tickRate:64,players:0})[2],'tick.stats');
assert.deepEqual(c('map change to Bridge: server travel'),['app','INFO','map.travel',{map:'Bridge',how:'server travel'}]);
assert.deepEqual(c('map restart: restarting the server process'),['app','INFO','map.travel',{map:null,how:'restarting the server process'}]);
assert.deepEqual(c('rotation: 12 rounds played, next map Pipeline'),['app','INFO','map.rotation',{rounds:12,map:'Pipeline'}]);
assert.deepEqual(c('server class: Official · stats tracked'),['app','INFO','server.class',{class:'Official',tracked:true}]);
assert.deepEqual(c('server class: Modded (round time changed) · stats not tracked'),['app','INFO','server.class',{class:'Modded',tracked:false}]);
assert.deepEqual(c('team: zibi joined team 1 automatically (teams 3:4)'),['app','INFO','player.team',{name:'zibi',team:1}]);
assert.deepEqual(c('Critical: Assertion failed: x'),['app','ERROR','engine.critical',{text:'Assertion failed: x'}]);
// everything else stays text only
for(const line of ['Urban_Assault: Urban_Assault.aao (3 players)','ScriptLog: something','New Player zibi id=1','team: x: no such team','',null,undefined,42])assert.equal(classify(line),null);

// the glue: lines go to the right stream with the server's context; a broken logger never breaks the server
const got=[];const logger=createLogger({service:'game-pl1',write:(l,r,stream)=>got.push([stream,r.event,r.level])});
const ev=createServerEvents(logger,()=>({tickRate:64,players:8}));
ev.line('AACChat zibi: hooah');ev.line('control: kick Rude by zibi');ev.line('alive · 30 ticks/s · tick 20.0 ms avg, 200 ms max');ev.line('just text');
ev.emit('app','INFO','player.join','zibi joined',{name:'zibi'},{session_id:'sess-12345678'});
assert.deepEqual(got,[['chat','chat.say','INFO'],['security','admin.command','INFO'],['app','tick.drop','WARN'],['app','player.join','INFO']]);
assert.equal(createServerEvents({log(){throw new Error('x');},to(){throw new Error('y');}}).line('AACChat a: b'),null);
console.log('test-server-events.mjs: PASS');
