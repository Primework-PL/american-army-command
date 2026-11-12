// Tracker tab bridge (game-tracker.mjs): request parsing, the wire rows, paging over the backend's own page size,
// writing an answer a few rows per tick with the question's number last, and that a newer question drops the old one.
import assert from 'node:assert/strict';
import {createGameTracker,parseRequest,listRow,listAnswer,clansAnswer,pacAnswer,profileAnswer,clanAnswer,seenText,kdTone,TRACKER_ROWS} from './game-tracker.mjs';
assert.deepEqual(parseRequest('7 l 3 1 zib i'),{n:7,kind:'list',page:3,period:'30d',q:'zib i'});
assert.deepEqual(parseRequest('8 l 1 0'),{n:8,kind:'list',page:1,period:'all',q:''});
assert.deepEqual(parseRequest('9 l 2 9 a|b'),{n:9,kind:'list',page:2,period:'all',q:'a b'});
assert.deepEqual(parseRequest('9 c 2 2 aac'),{n:9,kind:'clans',page:2,period:'7d',q:'aac'});
assert.deepEqual(parseRequest('9 a 1 zib'),{n:9,kind:'pac',page:1,q:'zib'});
assert.deepEqual(parseRequest('9 a 1'),{n:9,kind:'pac',page:1,q:''});
assert.deepEqual(parseRequest('10 p m 2 H.Blacksmith'),{n:10,kind:'profile',tab:'m',page:2,name:'H.Blacksmith'});
assert.deepEqual(parseRequest('11 k 1 AAC'),{n:11,kind:'clan',page:1,tag:'AAC'});
assert.equal(parseRequest('p o 1 name'),null);assert.equal(parseRequest('5 p o 1'),null);assert.equal(parseRequest('5 p z 1 x'),null);assert.equal(parseRequest('5 x 1'),null);assert.equal(parseRequest('5 k 1'),null);
assert.equal(listRow({position:3,name:'zi|bi',country:'pl',honor:47,score:12345,kills:800,deaths:400,seconds:36000,online:true,inGame:true,clan:'AAC'}),'3|zi bi|PL|47|12345|800|400|10.0|2|AAC');
assert.equal(listRow({position:1,name:'x',country:null,honor:10,score:0,kills:0,deaths:0,seconds:0}),'1|x||10|0|0|0|0.0|0|');
assert.equal(listAnswer({rows:[],page:1,count:0,totals:{players:5,kills:9}}).head,'L|1|1|0|5|9|0|0');
// the site's K/D tiers: red under 1, orange under 1.7, light green under 2, green from 2
assert.deepEqual([0,0.99,1,1.69,1.7,1.99,2,9,null].map(kdTone),['l','l','m','m','g','g','t','t','']);
const cl=clansAnswer({rows:[{position:2,tag:'AAC',name:'Army Command',country:'pl',members:5,avgHonor:33,score:900,kills:80,deaths:40,seconds:7200,online:2}],page:1,count:1,total:4});
assert.equal(cl.head,'C|1|1|1|4');assert.equal(cl.rows[0],'2|AAC|Army Command|PL|5|33|900|80|40|2.0|2');
assert.equal(pacAnswer([],1,'z').head,'A|1|1|-1');
const pc=pacAnswer([{name:'Cheat',guid8:'ABCD1234',status:'cheater',banned:true,banType:'anticheat'},{name:'Ok',guid8:'00000001',status:'weird'}],1,'ch');
assert.equal(pc.head,'A|1|1|2');assert.deepEqual(pc.rows,['Cheat|ABCD1234|cheater|1|anticheat','Ok|00000001|clean|0|']);
assert.equal(seenText({inGame:true}),'In game now');assert.equal(seenText({lastSeen:1000},1000+3*86400),'3 days ago');assert.equal(seenText({}),'-');
const P={name:'zibi',country:'pl',vip:true,tracked:true,serviceNo:'AAC-000001',created:1762000000,online:true,clan:{tag:'AAC'},positions:{global:2,country:1},friends:['Bart','Showtime'],
 stats:{score:1500,kills:100,deaths:50,kd:2,hours:12.34,rounds:80,killsPerHour:8,deathsPerHour:4,scorePerHour:120,honorPoints:1400,honor:{level:23,percent:41.6,need:500,toGo:292},rank:{name:'Private'}},
 combat:{objectives:4,wins:30,headshots:11,grenadeKills:2,bestRound:6,multi3:5,multi5:1},
 medalBook:[{id:'marksman',tier:0,value:100,steps:[500,2000,10000]},{id:'founder',tier:3,value:0,steps:[]},{id:'winner',tier:1,value:30,steps:[25,100,250]}],
 maps:[{map:'Bridge',score:900,kills:60,deaths:30,seconds:7200,rounds:40,medals:[{tier:2},{tier:1}]},{map:'Pipeline',score:600,kills:40,deaths:null,seconds:3600,rounds:40}],
 matches:[{at:1762300000,server:'AAO285.gg | Public',map:'Bridge',score:120,kills:9,deaths:4,seconds:1500}],
 ranked:{season:{name:'Season 1'},ratings:{'5v5':{elo:1480,level:6,peak:1520,matches:10,wins:6},'1v1':{elo:null,matches:0,wins:0}},matches:[{kills:12,deaths:8},{kills:4,deaths:8}]},
 banned:{permanent:false,until:1765000000,pac:true}};
const prof=profileAnswer(P,'o',1,null,1762400000);
assert.equal(prof.head,'P|zibi|PL|23|41|1|AAC|AAC-000001|1|2|1|2025-11-01|Online now|o|1|1|Banned until 2025-12-06 (PAC anti-cheat)|292|1,2,2/3,2');
assert.equal(prof.head.split('|').length,19);
assert.equal(prof.rows[0],'S|1500|100|50|12h 20m|80|1');assert.equal(prof.rows[1],'R|5v5|1480|6|1520|10|60|16|16|Season 1');
assert.equal(prof.rows[2],'G|2025-11-04 23:46|AAO285.gg Public|Bridge|120|9|4|25m');assert.equal(prof.rows[9],'');
assert.equal(prof.rows[10],'M|Bridge|900|60|30|2.0|40|3|6');assert.equal(prof.rows[11],'M|Pipeline|600|40||1.0|40|0|0');
const st=profileAnswer(P,'s',1,null,1762400000);assert.equal(st.head.split('|')[13],'s');assert.equal(st.rows.length,22);
assert.equal(st.rows[0],'K|Kills|100|k');assert.equal(st.rows[2],'K|K/D ratio|2.00|t');assert.equal(st.rows[10],'K|Win rate|38%|');assert.ok(st.rows.every(r=>r.length<=120));
assert.deepEqual(profileAnswer(P,'m',5).head.split('|').slice(13,16),['m','1','1']);
// medals: the earned ones first, tiers and the next step
assert.deepEqual(profileAnswer(P,'d').rows,['D|Founder|3|1|0|0','D|Mission accomplished|1|3|30|100','D|Marksman|0|3|100|500']);
assert.deepEqual(profileAnswer(P,'f').rows,['F|Bart','F|Showtime']);
const pb=profileAnswer(P,'b',1,{status:'cheater',guid8:'ABCD1234',bans:[{type:'anticheat',reason:'PAC Anticheat: PAC-7 memory',at:1762000000,until:null,active:true,by:'PAC'},{type:'ban',reason:'language',at:1761000000,until:1761500000,active:false,lifted:1761200000,by:'Staff'}]});
assert.deepEqual(pb.rows,['B0|cheater|ABCD1234|2','B|Anti-cheat|2025-11-01|Permanent|PAC-7 memory|PAC|1','B|Ban|2025-10-20|Lifted|language|Staff|0']);
assert.equal(profileAnswer(P,'b',1,null).rows[0],'B0|||0');
assert.ok(!JSON.stringify([prof,st,pb]).includes('@'));
const ca=clanAnswer({tag:'AAC',name:'Army Command',country:'pl',position:1,online:1,leader:'zibi',created:1762000000,avgHonor:30,totals:{score:5000,kills:300,deaths:150,seconds:36000},
 members:[{name:'zibi',country:'pl',honor:84,role:'leader',score:320,kills:31,deaths:11,online:true,inGame:false}]});
assert.equal(ca.head,'K|AAC|Army Command|PL|1|30|5000|300|150|10.0|1|1|1|1|zibi|2025-11-01');assert.equal(ca.rows[0],'zibi|PL|84|leader|320|31|11|1');

// engine + backend doubles
const people=Array.from({length:60},(_,i)=>({position:i+1,name:'P'+(i+1),country:'pl',honor:10,score:1000-i,kills:100-i,deaths:1,seconds:3600}));
const asked=[];
const makeFetch=per=>async path=>{asked.push(path);const u=new URL('http://x'+path);
 if(u.pathname.startsWith('/api/stats/player/')){if(u.pathname.endsWith('/Nobody'))throw Object.assign(new Error('404'),{status:404});return {name:'P1',stats:{},combat:{}};}
 if(u.pathname==='/api/pac/search')return {results:[{name:'P1',guid8:'AAAAAAAA',status:'clean'}]};
 if(u.pathname==='/api/stats/clans')return {rows:[{position:1,tag:'AAC',name:'x',members:1}],perPage:25,count:1,total:1};
 if(u.pathname.startsWith('/api/stats/clan/'))return {tag:'AAC',name:'x',members:[]};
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
 // clans, anti-cheat search, a clan, a jacket
 for(const [rq,head] of [['50 c 1 0','C|1|1|1|1'],['51 a 1 P1','A|1|1|1'],['52 a 1 x','A|1|1|-1'],['53 k 1 AAC','K|AAC|x||0|0|0|0|0|0.0|1|1|0|0||'],['54 p o 1 P1',null]]){
  calls.length=0;link.values={ReqSerial:link.values.ReqSerial+100,Request:rq,OwnerID:7};t=await run(b,t+10000);
  if(head)assert.equal(calls.find(c=>c.fn==='SetHead').args.S,head,rq);assert.equal(calls.at(-1).fn,'Done',rq);}
 calls.length=0;asked.length=0;link.values={ReqSerial:1,Request:'41 l 2 0',OwnerID:7};t=await run(b,t+10000);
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
 calls.length=0;link.values={ReqSerial:5,Request:'45 p o 1 Nobody',OwnerID:7};t=await run(b,t+10000);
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
