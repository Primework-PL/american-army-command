// Map vote rules (map-vote.mjs): maplist one map per line with pages, answers only to the player who asked, public
// lines without names, votemap by number / name / part, yes, more than half, timeout, cooldown, console and chat.
import assert from 'node:assert/strict';
import {createMapVote} from './map-vote.mjs';

const MAPS=['Bridge','Pipeline','Urban_Assault','Mountain_Pass','SF_Snake_Plain','Insurgent_Camp','Radio_Tower','River_Basin',
 'Dusk','Border','Hospital','Interdiction','Collapsed_Tunnel','JRTC_Farm','Weapons_Cache','Pool_Day','Rummage'];
// said: public chat lines; told: [name, line] private lines
function setup(n=22,opts={}){const said=[],told=[],changed=[];let t=0;const timers=[];let playersOn=n;
 const v=createMapVote({maps:()=>MAPS,currentMap:()=>'Urban_Assault',players:()=>playersOn,say:s=>said.push(s),tell:(name,lines)=>{for(const l of lines)told.push([name,l]);},change:m=>{changed.push(m);},
  now:()=>t,setTimer:(f,ms)=>{const x={f,at:t+ms,done:false};timers.push(x);return x;},clearTimer:x=>{x.done=true;},...opts});
 const advance=ms=>{t+=ms;for(const x of timers)if(!x.done&&x.at<=t){x.done=true;x.f();}};
 const mine=name=>told.filter(x=>x[0]===name).map(x=>x[1]);
 return {v,said,told,mine,changed,advance,setPlayers:k=>{playersOn=k;}};}
const tick=()=>new Promise(r=>setTimeout(r,0));
const noNames=(lines,...names)=>{for(const l of lines)for(const n of names)assert.ok(!new RegExp('\\b'+n+'\\b').test(l),`public line names ${n}: ${l}`);};

// thresholds: more than half
{const {v}=setup(22);assert.equal(v.needed(),12);}
{const {v}=setup(1);assert.equal(v.needed(),2,'never fewer than 2 yes');}
{const {v}=setup(2);assert.equal(v.needed(),2);}
{const {v}=setup(5);assert.equal(v.needed(),3);}

// maplist from the console: only the asker gets it, one map per line, numbered and aligned, 10 per page, nothing public
{const {v,said,told,mine}=setup();assert.equal(v.onCommand('zibi','maplist'),true);assert.equal(said.length,0,'nothing in the public chat');
 assert.ok(told.every(x=>x[0]==='zibi'));
 assert.deepEqual(mine('zibi'),['Maps, page 1 of 2 (17 maps):',' 1  Bridge',' 2  Pipeline',' 3  Urban Assault  (playing now)',' 4  Mountain Pass',' 5  SF Snake Plain',' 6  Insurgent Camp',' 7  Radio Tower',' 8  River Basin',' 9  Dusk','10  Border',
  'Next page: maplist 2   Vote: votemap <number>']);
 assert.ok(mine('zibi').every(l=>/^[\x20-\x7e]+$/.test(l)&&l.length<=72),'short ASCII lines');
 told.length=0;v.onCommand('zibi','maplist 2');assert.deepEqual(mine('zibi'),['Maps, page 2 of 2 (17 maps):','11  Hospital','12  Interdiction','13  Collapsed Tunnel','14  JRTC Farm','15  Weapons Cache','16  Pool Day','17  Rummage','First page: maplist 1   Vote: votemap <number>']);
 told.length=0;v.onCommand('zibi','maps 9');assert.equal(mine('zibi')[0],'Maps, page 2 of 2 (17 maps):','a page past the end shows the last one');}
// a short list has no pages
{const {v,mine}=setup(4,{maps:()=>['Bridge','Pipeline','Urban_Assault']});v.onCommand('a','maplist');assert.deepEqual(mine('a'),['Maps (3):','1  Bridge','2  Pipeline','3  Urban Assault  (playing now)','Vote: votemap <number>']);}
// typed in the chat (phones): the answer still goes only to the asker
{const {v,said,mine}=setup();assert.equal(v.onChat('zibi','!maplist 2'),true);assert.equal(said.length,0);assert.equal(mine('zibi')[1],'11  Hospital');
 assert.equal(v.onChat('zibi','map list'),true);}

// votemap by number, 22 players: 12 yes needed, starter counts; public lines never name anyone
{const {v,said,mine,changed}=setup(22);v.onCommand('zibi','votemap 2');
 assert.equal(said.at(-1),'Map vote: change to Pipeline? Type yes in the chat to agree (1/12, 60 s).');assert.deepEqual(mine('zibi'),['Your vote for Pipeline is counted.']);
 for(let i=1;i<11;i++)v.onCommand('p'+i,i%2?'yes':'voteyes');assert.equal(said.at(-1),'Map vote: Pipeline 11/12 yes.');assert.deepEqual(mine('p3'),['Your yes for Pipeline is counted.']);
 const before=said.length;v.onCommand('p1','yes');assert.equal(said.length,before,'the same player counts once');assert.equal(mine('p1').at(-1),'Your yes is already counted.');
 v.onChat('p11','YES');await tick();assert.equal(said.at(-1),'Map vote passed (12 of 22): Pipeline in 10 s.');assert.deepEqual(changed,['Pipeline']);
 noNames(said,'zibi','p1','p3','p11');assert.ok(said.every(l=>l.length<=100&&/^[\x20-\x7e]+$/.test(l)),'short ASCII chat lines');
 v.onCommand('x','votemap 1');assert.equal(mine('x').at(-1),'The map is already changing.');v.onLevel();v.onCommand('x','votemap 1');assert.match(said.at(-1),/^Map vote: change to Bridge?/);}

// by name and by a unique part; errors and help go to the asker only
{const {v,said}=setup(4);v.onCommand('a','votemap mountain pass');assert.match(said.at(-1),/^Map vote: change to Mountain Pass?/);}
{const {v,said}=setup(4);v.onChat('a','vote map snake');assert.match(said.at(-1),/^Map vote: change to SF Snake Plain?/);}
for(const [arg,expect] of [['r',/More than one map fits "r"/],['nowhere',/No map "nowhere"/],['99',/No map number 99: maplist shows 1 to 17/],['urban assault',/Urban Assault is the current map/]]){
 const {v,said,mine}=setup(4);v.onCommand('a','votemap '+arg);assert.match(mine('a').at(-1),expect);assert.equal(said.length,0);}
{const {v,said,mine}=setup(4);v.onCommand('a','votemap');assert.match(mine('a')[0],/^Map vote: type maplist, then votemap <number>/);assert.match(mine('a')[1],/needs 2\+ players/);assert.match(mine('a')[2],/nobody sees who/);assert.equal(said.length,0);}
{const {v,mine}=setup(1);assert.equal(v.onChat('a','!vote'),true);assert.match(mine('a')[0],/^Map vote: type maplist/);assert.ok(v.help().length<=100);}

// alone on the server: no vote (owner 9 Nov); two players: both must agree
{const {v,said,mine,changed}=setup(1);v.onCommand('solo','votemap 1');await tick();assert.match(mine('solo').at(-1),/needs at least 2 players on the server \(now 1\)/);assert.equal(said.length,0);assert.deepEqual(changed,[]);assert.deepEqual(v.state(),{changing:false});}
{const {v,said,changed}=setup(2);v.onCommand('a','votemap 1');assert.match(said.at(-1),/\(1\/2, 60 s\)/);v.onCommand('b','yes');await tick();assert.match(said.at(-1),/passed \(2 of 2\)/);assert.deepEqual(changed,['Bridge']);}

// players leave during the vote: the threshold follows the server
{const {v,said,changed,setPlayers}=setup(10);v.onCommand('a','votemap 1');v.onCommand('b','yes');v.onCommand('c','yes');setPlayers(6);v.onCommand('d','yes');await tick();
 assert.match(said.at(-1),/passed \(4 of 6\)/);assert.deepEqual(changed,['Bridge']);}

// one vote at a time; timeout; starter cooldown 90 s (told to him only); others may start
{const {v,said,mine,advance}=setup(10);v.onCommand('a','votemap 1');v.onCommand('b','votemap 2');assert.equal(mine('b').at(-1),'A vote for Bridge is running: type yes to agree (1/6).');
 advance(60000);assert.equal(said.at(-1),'Map vote for Bridge failed: 1/6 yes.');
 const n=said.length;v.onCommand('a','votemap 2');assert.equal(mine('a').at(-1),'Wait 90 s before your next vote.');assert.equal(said.length,n);
 v.onCommand('b','votemap 2');assert.match(said.at(-1),/^Map vote: change to Pipeline?/);advance(60000);advance(90000);v.onCommand('a','votemap 4');assert.match(said.at(-1),/^Map vote: change to Mountain Pass?/);
 noNames(said,'a','b');}

// other chat is not a command; a bare yes in the chat with no vote is just chat; in the console it gets an answer
{const {v,said,told,mine}=setup(4);assert.equal(v.onChat('a','hello all'),false);assert.equal(v.onCommand('a','open Bridge'),false);
 assert.equal(v.onChat('a','yes'),true);assert.equal(said.length+told.length,0);
 assert.equal(v.onCommand('a','yes'),true);assert.equal(mine('a').at(-1),'No map vote is running. Type maplist, then votemap <number>.');assert.equal(said.length,0);}

// a flood of console commands is ignored after 8 in 10 s, and works again later
{const {v,told,advance}=setup(4);for(let i=0;i<30;i++)assert.equal(v.onCommand('spam','maplist'),true);assert.equal(told.filter(x=>x[1].startsWith('Maps,')).length,8);
 v.onCommand('other','maplist');assert.equal(told.filter(x=>x[0]==='other'&&x[1].startsWith('Maps,')).length,1,'others are not held back');
 advance(11000);told.length=0;v.onCommand('spam','maplist');assert.equal(told.filter(x=>x[1].startsWith('Maps,')).length,1);}

// without a private channel (an older server build) everything still works through the chat
{const said=[];const v=createMapVote({maps:()=>MAPS,currentMap:()=>'',players:()=>4,say:s=>said.push(s),change:()=>{}});
 v.onChat('a','maplist');assert.equal(said[0],'Maps, page 1 of 2 (17 maps):');assert.equal(said[1],' 1  Bridge');said.length=0;v.onChat('a','votemap 1');assert.equal(said.length,1);}

// owner 14 Nov 2026: tak counts, no does not, countdown 9..1 after the pass line
{const {v,said,changed,advance}=setup(2);v.onCommand('a','votemap 1');assert.equal(v.onChat('b','no'),false,'no is just chat');assert.equal(changed.length,0);
 v.onChat('b','Tak!');await tick();assert.match(said.at(-1),/passed \(2 of 2\): Bridge in 10 s/);assert.deepEqual(changed,['Bridge']);
 advance(9000);assert.equal(said.at(-1),'Map change in 1...');assert.ok(said.includes('Map change in 9...'));}
console.log('PASS map vote: private maplist one map per line with pages, public lines without names, console + chat, 2+ players, votemap by number / name / part, yes, more than half (22 -> 12), live threshold, timeout, cooldown, flood limit');
