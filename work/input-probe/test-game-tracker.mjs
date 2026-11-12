// Tracker tab bridge (game-tracker.mjs): request parsing, the wire rows, paging over the backend's own page size,
// writing an answer a few rows per tick with the question's number last, and that a newer question drops the old one.
import assert from 'node:assert/strict';
import {createGameTracker,parseRequest,listRow,listAnswer,profileAnswer,seenText,TRACKER_ROWS} from './game-tracker.mjs';
assert.deepEqual(parseRequest('7 l 3 1 zib i'),{n:7,kind:'list',page:3,period:'30d',q:'zib i'});
assert.deepEqual(parseRequest('8 l 1 0'),{n:8,kind:'list',page:1,period:'all',q:''});
assert.deepEqual(parseRequest('9 l 2 9 a|b'),{n:9,kind:'list',page:2,period:'all',q:'a b'});
assert.deepEqual(parseRequest('10 p H.Blacksmith'),{n:10,kind:'profile',name:'H.Blacksmith'});
assert.equal(parseRequest('p name'),null);assert.equal(parseRequest('5 p'),null);assert.equal(parseRequest('5 x 1'),null);
assert.equal(listRow({position:3,name:'zi|bi',country:'pl',honor:47,score:12345,kills:800,deaths:400,seconds:36000,online:true,inGame:true,clan:'AAC'}),'3|zi bi|PL|47|12345|800|400|10.0|2|AAC');
assert.equal(listRow({position:1,name:'x',country:null,honor:10,score:0,kills:0,deaths:0,seconds:0}),'1|x||10|0|0|0|0.0|0|');
assert.equal(listAnswer({rows:[],page:1,count:0,totals:{players:5,kills:9}}).head,'L|1|1|0|5|9|0|0');
assert.equal(seenText({inGame:true}),'In game now');assert.equal(seenText({lastSeen:1000},1000+3*86400),'3 days ago');assert.equal(seenText({}),'-');
const prof=profileAnswer({name:'zibi',country:'pl',vip:true,serviceNo:'AAC-000001',created:1762000000,online:true,clan:{tag:'AAC'},positions:{global:2,country:1},
 stats:{score:1500,kills:100,deaths:50,hours:12.34,rounds:80,killsPerHour:8,scorePerHour:120,honor:{level:23,percent:41.6},rank:{name:'Private'}},
 combat:{objectives:4,wins:30,headshots:11,grenadeKills:2,bestRound:6},medals:[1,2,3],
 maps:[{map:'Bridge',score:900,kills:60,deaths:30,seconds:7200,rounds:40},{map:'Pipeline',score:600,kills:40,deaths:null,seconds:3600,rounds:40}],
 matches:[{at:1762300000,map:'Bridge',score:120,kills:9,deaths:4}]},1762400000);
assert.equal(prof.head,'P|zibi|PL|23|42|1|AAC|AAC-000001|1|2|1|2025-11-01|Online now|Private');
assert.equal(prof.rows[0],'S|1500|100|50|12.3|80|8|120');assert.equal(prof.rows[1],'C|4|30|11|2|6|3');
assert.equal(prof.rows[2],'M|Bridge|900|60|30|2.0|40');assert.equal(prof.rows[3],'M|Pipeline|600|40||1.0|40');
assert.equal(prof.rows[11],'');assert.equal(prof.rows[12],'G|2025-11-04|Bridge|120|9|4');assert.ok(prof.rows.length<=22);
assert.ok(!JSON.stringify(prof).includes('@'));

// engine + backend doubles
const people=Array.from({length:60},(_,i)=>({position:i+1,name:'P'+(i+1),country:'pl',honor:10,score:1000-i,kills:100-i,deaths:1,seconds:3600}));
const asked=[];
const makeFetch=per=>async path=>{asked.push(path);const u=new URL('http://x'+path);
 if(u.pathname.startsWith('/api/stats/player/')){if(u.pathname.endsWith('/Nobody'))throw Object.assign(new Error('404'),{status:404});return {name:'P1',stats:{},combat:{}};}
 const q=u.searchParams.get('q')||'',list=people.filter(p=>p.name.includes(q)),page=Number(u.searchParams.get('page'));
 return {rows:list.slice((page-1)*per,page*per),perPage:per,count:list.length,totals:{players:60,kills:999},me:u.searchParams.get('me')==='Acc40'?{position:40}:null};};
let link={address:500,path:'Map.AAOTrackerLink',values:{ReqSerial:0,Request:'',OwnerID:7}};
const calls=[];
const session={liveObjects:c=>c==='AAOTrackerLink'&&link?[link]:[],callFunction(a,fn,args){calls.push({a,fn,args});return {ok:true};}};
const run=async(bridge,from,ticks=12)=>{let t=from;for(let i=0;i<ticks;i++){bridge.tick(t+=200);await new Promise(r=>setTimeout(r,2));}return t;};
for(const per of [25,16]){
 calls.length=0;asked.length=0;link={address:500+per,path:'Map.AAOTrackerLink',values:{ReqSerial:1,Request:'41 l 2 0',OwnerID:7}};
 const b=createGameTracker({getSession:()=>session,levelObject:o=>!o.path.startsWith('Entry.'),fetchJson:makeFetch(per),accountOf:id=>id===7?'Acc40':''});
 let t=await run(b,1000);
 const rows=calls.filter(c=>c.fn==='SetRow'&&c.args.S);
 assert.equal(rows.length,20,'page 2 of 60 has 20 rows (backend page size '+per+')');
 assert.equal(rows[0].args.S.split('|')[0],'21');assert.equal(rows[19].args.S.split('|')[0],'40');
 assert.equal(calls.find(c=>c.fn==='SetHead').args.S,'L|2|3|60|60|999|40|2');
 assert.equal(calls.at(-1).fn,'Done');assert.equal(calls.at(-1).args.N,41);
 // never more than four property writes in one tick: Done comes alone, after the rows
 assert.ok(asked.every(p=>p.includes('me=Acc40')&&p.includes('per=20')));
 // the same question again (live refresh): nothing changed, only the number is written
 calls.length=0;link.values={ReqSerial:2,Request:'42 l 2 0',OwnerID:7};t=await run(b,t+10000);
 assert.deepEqual(calls.map(c=>c.fn),['Done']);assert.equal(calls[0].args.N,42);
 // last page is clamped, search has no "my place"
 calls.length=0;link.values={ReqSerial:3,Request:'43 l 99 0',OwnerID:7};t=await run(b,t+10000);
 assert.equal(calls.find(c=>c.fn==='SetHead').args.S,'L|3|3|60|60|999|40|2');
 assert.equal(calls.filter(c=>c.fn==='SetRow'&&c.args.S).length,20);
 calls.length=0;link.values={ReqSerial:4,Request:'44 l 1 0 P5',OwnerID:7};t=await run(b,t+10000);
 assert.equal(calls.find(c=>c.fn==='SetHead').args.S,'L|1|1|11|60|999|0|0');
 // unknown soldier / a bad question / the player left
 calls.length=0;link.values={ReqSerial:5,Request:'45 p Nobody',OwnerID:7};t=await run(b,t+10000);
 assert.equal(calls.find(c=>c.fn==='SetHead').args.S,'E|Soldier not found.');assert.equal(calls.at(-1).args.N,45);
 calls.length=0;link.values={ReqSerial:6,Request:'rubbish',OwnerID:7};t=await run(b,t+10000);assert.equal(calls.length,0);
 link=null;b.tick(t+=500);assert.equal(b.links(),0);
}
// rows per tick: an answer of 20 rows takes several ticks
{calls.length=0;link={address:900,path:'Map.AAOTrackerLink',values:{ReqSerial:1,Request:'1 l 1 0',OwnerID:0}};
 const b=createGameTracker({getSession:()=>session,levelObject:()=>true,fetchJson:makeFetch(20)});
 b.tick(1000);await new Promise(r=>setTimeout(r,5));b.tick(1200);assert.equal(calls.length,4);b.tick(1400);assert.equal(calls.length,8);
 assert.ok(!calls.some(c=>c.fn==='Done'));}
console.log('game tracker bridge: ok');
