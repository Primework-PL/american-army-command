// Map vote rules (map-vote.mjs): maplist pages, votemap by number / name / part, yes, more than half, timeout, cooldown.
import assert from 'node:assert/strict';
import {createMapVote} from './map-vote.mjs';

const MAPS=['Bridge','Pipeline','Urban_Assault','Mountain_Pass','SF_Snake_Plain','Insurgent_Camp','Radio_Tower','River_Basin',
 'Dusk','Border','Hospital','Interdiction','Collapsed_Tunnel','JRTC_Farm','Weapons_Cache','Pool_Day','Rummage'];
function setup(n=22,opts={}){const said=[],changed=[];let t=0;const timers=[];let playersOn=n;
 const v=createMapVote({maps:()=>MAPS,currentMap:()=>'Urban_Assault',players:()=>playersOn,say:s=>said.push(s),change:m=>{changed.push(m);},
  now:()=>t,setTimer:(f,ms)=>{const x={f,at:t+ms,done:false};timers.push(x);return x;},clearTimer:x=>{x.done=true;},...opts});
 const advance=ms=>{t+=ms;for(const x of timers)if(!x.done&&x.at<=t){x.done=true;x.f();}};
 return {v,said,changed,advance,setPlayers:k=>{playersOn=k;}};}
const tick=()=>new Promise(r=>setTimeout(r,0));

// thresholds: more than half
{const {v}=setup(22);assert.equal(v.needed(),12);}
{const {v}=setup(1);assert.equal(v.needed(),1);}
{const {v}=setup(2);assert.equal(v.needed(),2);}
{const {v}=setup(5);assert.equal(v.needed(),3);}

// maplist: numbered, 15 per page, next page hint
{const {v,said}=setup();assert.equal(v.onChat('zibi','maplist'),true);
 assert.match(said[0],/^Maps 1\/2: 1 Bridge · 2 Pipeline · 3 Urban Assault/);assert.ok(said.every(l=>l.length<=120),'short chat lines');
 assert.match(said.at(-1),/more: maplist 2/);said.length=0;v.onChat('zibi','!maplist 2');assert.match(said[0],/^Maps 2\/2: 16 Pool Day · 17 Rummage/);}

// votemap by number, 22 players: 12 yes needed, starter counts
{const {v,said,changed}=setup(22);v.onChat('zibi','votemap 2');assert.match(said.at(-1),/zibi votes for Pipeline\. Type yes to agree \(1\/12, 60 s\)/);
 for(let i=1;i<11;i++)v.onChat('p'+i,'yes');assert.match(said.at(-1),/Pipeline: 11\/12 yes/);
 v.onChat('p1','yes');assert.match(said.at(-1),/11\/12/,'the same player counts once');
 v.onChat('p11','YES');await tick();assert.match(said.at(-1),/Map vote passed \(12 needed\): changing to Pipeline/);assert.deepEqual(changed,['Pipeline']);
 v.onChat('x','votemap 1');assert.match(said.at(-1),/already changing/);v.onLevel();v.onChat('x','votemap 1');assert.match(said.at(-1),/x votes for Bridge/);}

// by name and by a unique part; ambiguous and unknown names; current map
{const {v,said}=setup(4);v.onChat('a','votemap mountain pass');assert.match(said.at(-1),/votes for Mountain Pass/);}
{const {v,said}=setup(4);v.onChat('a','vote map snake');assert.match(said.at(-1),/votes for SF Snake Plain/);}
{const {v,said}=setup(4);v.onChat('a','votemap r');assert.match(said.at(-1),/More than one map fits "r"/);}
{const {v,said}=setup(4);v.onChat('a','votemap nowhere');assert.match(said.at(-1),/No map "nowhere"/);}
{const {v,said}=setup(4);v.onChat('a','votemap 99');assert.match(said.at(-1),/No map number 99: maplist shows 1 to 17/);}
{const {v,said}=setup(4);v.onChat('a','votemap urban assault');assert.match(said.at(-1),/Urban Assault is the current map/);}
{const {v,said}=setup(4);v.onChat('a','votemap');assert.match(said.at(-1),/Type votemap <number or name>/);}

// alone on the server: passes at once
{const {v,said,changed}=setup(1);v.onChat('solo','votemap 1');await tick();assert.match(said.at(-1),/passed/);assert.deepEqual(changed,['Bridge']);}

// players leave during the vote: the threshold follows the server
{const {v,said,changed,setPlayers}=setup(10);v.onChat('a','votemap 1');v.onChat('b','yes');v.onChat('c','yes');setPlayers(6);v.onChat('d','yes');await tick();
 assert.match(said.at(-1),/passed \(4 needed\)/);assert.deepEqual(changed,['Bridge']);}

// one vote at a time; timeout; starter cooldown 90 s; others may start
{const {v,said,advance}=setup(10);v.onChat('a','votemap 1');v.onChat('b','votemap 2');assert.match(said.at(-1),/A vote for Bridge is running: type yes \(1\/6\)/);
 advance(60000);assert.match(said.at(-1),/Map vote for Bridge failed: 1\/6 yes/);
 v.onChat('a','votemap 2');assert.match(said.at(-1),/a: wait 90 s before the next vote/);
 v.onChat('b','votemap 2');assert.match(said.at(-1),/b votes for Pipeline/);advance(60000);advance(90000);v.onChat('a','votemap 4');assert.match(said.at(-1),/a votes for Mountain Pass/);}

// other chat is not a command; yes without a vote does nothing
{const {v,said}=setup(4);assert.equal(v.onChat('a','hello all'),false);assert.equal(v.onChat('a','yes'),true);assert.equal(said.length,0);}

console.log('PASS map vote: maplist pages, votemap by number / name / part, yes, more than half (22 -> 12), live threshold, timeout, cooldown');
