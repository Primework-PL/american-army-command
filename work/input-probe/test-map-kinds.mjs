// map-kinds.mjs: the map list of a server follows its kind, never mixed (owner 14 Nov 2026): Co-op = the AI maps, ES2 =
// the ES2 maps, every other kind = the classic maps; titles players know; the map vote uses it (header, votemap by title).
import assert from 'node:assert/strict';
import {COOP_MAPS,ES2_MAPS,EXTRA_KNOWN,NOT_VOTABLE,isCoopMap,isES2Map,listTitle,mapKind,mapTitle,mapsForKind,voteTitle} from './map-kinds.mjs';
import {createMapVote} from './map-vote.mjs';

const KNOWN=['Bridge','ES2Border','ES2Bridge','ES2McKenna','Interdiction','Pipeline','Recruiting_Station','SFCourtyard','SFHospitalSE','SFSnakePlain','SFextraction','SFhospital','Urban_Assault'];
assert.deepEqual(mapsForKind(KNOWN,'coop'),['Interdiction','SFSnakePlain']);
assert.deepEqual(mapsForKind(KNOWN,'es2'),['ES2Border','ES2Bridge','SFCourtyard','SFextraction','SFhospital','Urban_Assault']);
for(const kind of ['standard','mapvote','ffa','',undefined])
 assert.deepEqual(mapsForKind(KNOWN,kind),['Bridge','Pipeline','SFCourtyard','SFHospitalSE','SFextraction','SFhospital','Urban_Assault'],String(kind));
assert.deepEqual(mapsForKind(['sfsnakeplain','BRIDGE',42,null],'COOP'),['sfsnakeplain']);  // file names in any case
assert.deepEqual(mapsForKind(['es2border','Bridge'],'ES2'),['es2border']);
assert.deepEqual(mapsForKind(null,'coop'),[]);
// coop and classic never share a map; ES2 = the ES2 files (only there) + the classic maps with ES2 objects (also Public)
const groups=m=>['coop','es2','standard'].reduce((n,k)=>n+mapsForKind([m],k).length,0);
for(const m of KNOWN)assert.equal(groups(m),NOT_VOTABLE.includes(m)?0:['Urban_Assault','SFCourtyard','SFhospital','SFextraction'].includes(m)?2:1,m);
for(const m of KNOWN)assert.ok(!(mapsForKind([m],'coop').length&&mapsForKind([m],'es2').length),'coop and es2 never share '+m);
for(const m of NOT_VOTABLE)assert.equal(groups(m),0,m);
assert.ok(isCoopMap('SFSnakePlain')&&isCoopMap('interdiction')&&!isCoopMap('ES2Border')&&!isCoopMap('SFHospitalSE')&&!isCoopMap('Bridge'));
assert.ok(isES2Map('ES2Bridge')&&isES2Map('es2border')&&!isES2Map('urban_assault')&&!isES2Map('SFhospital')&&!isES2Map('Bridge'));
assert.equal(mapKind('Urban_Assault'),'classic');assert.equal(mapKind('ES2Border'),'es2');assert.equal(mapKind('Interdiction'),'coop');
assert.equal(listTitle('coop'),'Co-op maps');assert.equal(listTitle('ES2'),'ES2 maps');assert.equal(listTitle('mapvote'),'Maps');assert.equal(listTitle(),'Maps');
for(const m of [...COOP_MAPS,...ES2_MAPS])assert.ok(EXTRA_KNOWN.includes(m),m);
assert.equal(new Set(EXTRA_KNOWN).size,EXTRA_KNOWN.length);
// titles
assert.equal(mapTitle('SFSnakePlain'),'SF Snake Plain');assert.equal(mapTitle('Bridge'),'Bridge Crossing');assert.equal(mapTitle('Mountain_Pass_SE'),'Mountain Pass SE');assert.equal(mapTitle('ES2Bridge'),'ES2 Bridge');
assert.equal(voteTitle('Urban_Assault'),'Urban Assault');assert.equal(voteTitle('Urban_Assault','mapvote'),'Urban Assault');assert.equal(voteTitle('Urban_Assault','es2'),'ES2 Urban Assault');assert.equal(voteTitle('ES2Bridge','es2'),'ES2 Bridge');assert.equal(voteTitle('ES2Border'),'ES2 Border');assert.equal(voteTitle('Pipeline'),'Pipeline');

// the vote on a Co-op server: its own header, only co-op maps, titles; a PvP or ES2 map cannot be voted there
function setup(kind,current){const said=[],told=[],changed=[];
 const v=createMapVote({maps:()=>mapsForKind(KNOWN,kind),currentMap:()=>current,players:()=>2,say:s=>said.push(s),tell:(n,lines)=>told.push(...lines),change:m=>changed.push(m),
  title:m=>voteTitle(m,kind),listTitle:listTitle(kind),setTimer:()=>0,clearTimer:()=>{}});
 return {v,said,told,changed};}
{const {v,said,told,changed}=setup('coop','SFSnakePlain');v.onCommand('a','maplist');
 assert.deepEqual(told,['Co-op maps (2):','1  Interdiction','2  SF Snake Plain  (playing now)','Vote: votemap <number>']);
 told.length=0;v.onCommand('a','votemap bridge');assert.match(told[0],/^No map "bridge"/,'a PvP map is not on a co-op server');
 told.length=0;v.onCommand('a','votemap es2 border');assert.match(told[0],/^No map "es2 border"/,'an ES2 map is not on a co-op server');
 told.length=0;v.onCommand('a','votemap 9');assert.match(told[0],/No map number 9: maplist shows 1 to 2/);
 v.onCommand('a','votemap snake plain');assert.match(told.at(-1),/SF Snake Plain is the current map/);
 v.onCommand('a','votemap 1');assert.equal(said.at(-1),'Map vote: change to Interdiction? Type yes in the chat to agree (1/2, 60 s).');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));assert.deepEqual(changed,['Interdiction']);assert.equal(said.at(-1),'Map vote passed (2 of 2): Interdiction in 10 s.');}
// the same vote on a Public (classic) server: no co-op map, no ES2 map, no tags
{const {v,said,told,changed}=setup('mapvote','Pipeline');v.onCommand('a','maplist');
 assert.deepEqual(told,['Maps (7):','1  Bridge Crossing','2  Pipeline  (playing now)','3  SF Courtyard','4  SF Hospital SE','5  SF Extraction','6  SF Hospital','7  Urban Assault','Vote: votemap <number>']);
 told.length=0;v.onCommand('a','votemap snake');assert.match(told[0],/^No map "snake"/,'a co-op map is not on a Public server');
 told.length=0;v.onCommand('a','votemap es2 bridge');assert.match(told[0],/^No map "es2 bridge"/,'an ES2 map is not on a Public server');
 v.onCommand('a','votemap urban');assert.equal(said.at(-1),'Map vote: change to Urban Assault? Type yes in the chat to agree (1/2, 60 s).');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));assert.deepEqual(changed,['Urban_Assault']);v.onLevel();
 v.onCommand('a','votemap bridge crossing');assert.match(said.at(-1),/^Map vote: change to Bridge Crossing\?/,'votemap by the title');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));v.onLevel();told.length=0;
 v.onCommand('a','votemap hospital');assert.match(told[0],/More than one map fits "hospital": SF Hospital SE, SF Hospital/);}
// the vote on an ES2 server: its own header, only the ES2 maps
{const {v,said,told,changed}=setup('es2','ES2Bridge');v.onCommand('a','maplist');
 assert.deepEqual(told,['ES2 maps (6):','1  ES2 Border','2  ES2 Bridge  (playing now)','3  ES2 SF Courtyard','4  ES2 SF Extraction','5  ES2 SF Hospital','6  ES2 Urban Assault','Vote: votemap <number>']);
 told.length=0;v.onCommand('a','votemap pipeline');assert.match(told[0],/^No map "pipeline"/,'a classic map without ES2 is not on an ES2 server');
 told.length=0;v.onCommand('a','votemap snake');assert.match(told[0],/^No map "snake"/,'a co-op map is not on an ES2 server');
 v.onCommand('a','votemap border');assert.equal(said.at(-1),'Map vote: change to ES2 Border? Type yes in the chat to agree (1/2, 60 s).');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));assert.deepEqual(changed,['ES2Border']);v.onLevel();
 v.onCommand('a','votemap urban');assert.match(said.at(-1),/^Map vote: change to ES2 Urban Assault\?/,'classic map with the ES2 mark on the ES2 server');}
console.log('PASS map kinds: Public = classic maps, Coop = AI maps, ES2 = ES2 maps, never mixed; titles, vote by title');
