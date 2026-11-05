// node desktop/test-native-watch.cjs: the ArmyOps.log watcher of native-game.js (no Electron, no game).
// 4 Nov 2026: in a ranked 1v1 on Tunnel the map took long to come up and the client wrote "has successfully joined"
// only later; after 75 s the launcher took the join for failed and closed the game in the middle of the first round.
const fs=require('fs');const os=require('os');const path=require('path');const assert=require('assert');
const {NativeGame}=require('./src/native-game.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aao-watch-'));const file=path.join(dir,'ArmyOps.log');
let now=1e12;const realNow=Date.now;Date.now=()=>now;
const timers=[];const realSI=global.setInterval,realCI=global.clearInterval;
global.setInterval=(fn)=>{timers.push(fn);return timers.length;};global.clearInterval=()=>{};
function run(lines,{kind='server',advance=0}={}){
 fs.writeFileSync(file,'');const g=new NativeGame({gameDir:()=>dir,helper:'x',log:()=>{}});const states=[];let closed=0;
 g.on('state',s=>states.push(s.state));g.close=()=>{closed++;};g.proc={};
 timers.length=0;g._watch(file,kind);const tick=timers[0];
 for(const [dt,l] of lines){now+=dt;if(l)fs.appendFileSync(file,l+'\r\n');tick();}
 now+=advance;tick();return {states,closed};}
// 1) the case from the test: map up after 9 s, no join line for 2 minutes -> no timeout, no close, joined
let r=run([[4000,'Log: Browse: play.aao285.gg:1720?Name=zibi'],[5000,'Log: Bringing Level tunnel.myLevel up for play/0...'],[60000,''],[30000,'']],{advance:40000});
assert.equal(r.closed,0,'closed while the map was up: '+r.states);assert(r.states.includes('joined'),'joined when the map is up: '+r.states);assert(!r.states.includes('failed'),r.states.join());
// 2) a server that never answers: no map for 75 s -> failed (timeout) and closed
r=run([[4000,'Log: Browse: play.aao285.gg:1720?Name=zibi'],[40000,''],[40000,'']]);
assert(r.states.includes('failed')&&r.closed>=1,'no timeout for a dead server: '+r.states);
// 3) owner, 5 Nov: Disconnect (or kick) after the map -> the game stays on its own main menu ('menu'), not closed;
//    joining a server again from that menu -> 'joined' again
r=run([[1000,'Log: Bringing Level tunnel.myLevel up for play/0...'],[5000,'Log: Browse: Entry.aao?disconnect'],[1000,'Log: Bringing Level Entry.myLevel up for play/0...'],[60000,'']]);
assert.equal(r.closed,0,'closed after Disconnect: '+r.states);assert(r.states.includes('menu'),'no menu state: '+r.states);
r=run([[1000,'Log: Bringing Level tunnel.myLevel up for play/0...'],[5000,'Log: Browse: Entry.aao?closed'],[3000,'Log: Bringing Level Urban_Assault.myLevel up for play/0...']]);
assert(r.closed===0&&r.states.filter(x=>x==='joined').length===2,'rejoin from the menu: '+r.states);
// 3b) a join that never gets in and the game falls back to its menu -> failed and closed (the launcher says why)
r=run([[1000,'Log: Browse: play.aao285.gg:1720?Name=zibi'],[3000,'Log: Browse: Entry.aao?failed']]);
assert(r.states.includes('failed')&&r.closed>=1,'failed join not closed: '+r.states);
// 4) offline map: playing, never a timeout
r=run([[1000,'Log: Bringing Level Urban_Assault.myLevel up for play/0...'],[200000,'']],{kind:'map'});
assert(r.states.includes('playing')&&r.closed===0,r.states.join());
Date.now=realNow;global.setInterval=realSI;global.clearInterval=realCI;fs.rmSync(dir,{recursive:true,force:true});
console.log('PASS native watch: long map load is not a failed join, dead server times out, Disconnect keeps the game on its menu, failed join closes, offline map plays');
