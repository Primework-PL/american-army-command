// map-kinds.mjs: the map list of a server follows its kind (Co-op: only maps with the game's own AI; PvP: everything
// else, ES2 maps tagged), with the titles players know; and the map vote uses it (list header, names, votemap by title).
import assert from 'node:assert/strict';
import {COOP_MAPS,ES2_MAPS,EXTRA_KNOWN,NOT_VOTABLE,isCoopMap,isES2Map,mapTitle,mapsForKind,voteTitle} from './map-kinds.mjs';
import {createMapVote} from './map-vote.mjs';

const KNOWN=['Bridge','ES2Border','ES2Bridge','ES2McKenna','Interdiction','Pipeline','Recruiting_Station','SFCourtyard','SFHospitalSE','SFSnakePlain','SFextraction','SFhospital','Urban_Assault'];
assert.deepEqual(mapsForKind(KNOWN,'coop'),['ES2Border','Interdiction','SFSnakePlain']);
for(const kind of ['standard','mapvote','ffa','',undefined])
 assert.deepEqual(mapsForKind(KNOWN,kind),['Bridge','ES2Bridge','Pipeline','SFCourtyard','SFHospitalSE','SFextraction','SFhospital','Urban_Assault'],String(kind));
assert.deepEqual(mapsForKind(['sfsnakeplain','BRIDGE',42,null],'COOP'),['sfsnakeplain']);  // file names in any case
assert.deepEqual(mapsForKind(null,'coop'),[]);
// no map is on both lists; maps that cannot run are on none
for(const m of KNOWN)assert.ok(mapsForKind([m],'coop').length+mapsForKind([m],'standard').length<=1,m);
for(const m of NOT_VOTABLE)assert.equal(mapsForKind([m],'coop').length+mapsForKind([m],'standard').length,0,m);
assert.ok(isCoopMap('SFSnakePlain')&&isCoopMap('interdiction')&&!isCoopMap('SFHospitalSE')&&!isCoopMap('Bridge'));
assert.ok(isES2Map('ES2Bridge')&&isES2Map('urban_assault')&&isES2Map('SFhospital')&&!isES2Map('SFHospitalSE')&&!isES2Map('Bridge'));
for(const m of [...COOP_MAPS,...ES2_MAPS])assert.ok(EXTRA_KNOWN.includes(m),m);
assert.equal(new Set(EXTRA_KNOWN).size,EXTRA_KNOWN.length);
// titles
assert.equal(mapTitle('SFSnakePlain'),'SF Snake Plain');assert.equal(mapTitle('Bridge'),'Bridge Crossing');assert.equal(mapTitle('Mountain_Pass_SE'),'Mountain Pass SE');assert.equal(mapTitle('ES2Bridge'),'ES2 Bridge');
assert.equal(voteTitle('Urban_Assault','mapvote'),'Urban Assault  [ES2]');assert.equal(voteTitle('ES2Border','coop'),'ES2 Border');assert.equal(voteTitle('Pipeline','standard'),'Pipeline');

// the vote on a Co-op server: its own header, only co-op maps, titles; a PvP map cannot be voted there
function setup(kind,current){const said=[],told=[],changed=[];
 const v=createMapVote({maps:()=>mapsForKind(KNOWN,kind),currentMap:()=>current,players:()=>2,say:s=>said.push(s),tell:(n,lines)=>told.push(...lines),change:m=>changed.push(m),
  title:m=>voteTitle(m,kind),listTitle:kind==='coop'?'Co-op maps':'Maps',setTimer:()=>0,clearTimer:()=>{}});
 return {v,said,told,changed};}
{const {v,said,told,changed}=setup('coop','SFSnakePlain');v.onCommand('a','maplist');
 assert.deepEqual(told,['Co-op maps (3):','1  ES2 Border','2  Interdiction','3  SF Snake Plain  (playing now)','Vote: votemap <number>']);
 told.length=0;v.onCommand('a','votemap bridge');assert.match(told[0],/^No map "bridge"/,'a PvP map is not on a co-op server');
 told.length=0;v.onCommand('a','votemap 9');assert.match(told[0],/No map number 9: maplist shows 1 to 3/);
 v.onCommand('a','votemap snake plain');assert.match(told.at(-1),/SF Snake Plain is the current map/);
 v.onCommand('a','votemap 2');assert.equal(said.at(-1),'Map vote: Interdiction. To agree type yes in the console (~) (1/2, 60 s).');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));assert.deepEqual(changed,['Interdiction']);assert.equal(said.at(-1),'Map vote passed (2 of 2): changing to Interdiction.');}
// the same vote on a PvP server: no co-op map, ES2 maps tagged in the list, the tag is not part of sentences or names
{const {v,said,told,changed}=setup('mapvote','Pipeline');v.onCommand('a','maplist');
 assert.deepEqual(told,['Maps (8):','1  Bridge Crossing','2  ES2 Bridge  [ES2]','3  Pipeline  (playing now)','4  SF Courtyard  [ES2]','5  SF Hospital SE','6  SF Extraction  [ES2]','7  SF Hospital  [ES2]','8  Urban Assault  [ES2]','Vote: votemap <number>']);
 told.length=0;v.onCommand('a','votemap snake');assert.match(told[0],/^No map "snake"/,'a co-op map is not on a PvP server');
 v.onCommand('a','votemap es2 bridge');assert.equal(said.at(-1),'Map vote: ES2 Bridge. To agree type yes in the console (~) (1/2, 60 s).');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));assert.deepEqual(changed,['ES2Bridge']);v.onLevel();
 v.onCommand('a','votemap bridge crossing');assert.match(said.at(-1),/^Map vote: Bridge Crossing\./,'votemap by the title');
 v.onCommand('b','yes');await new Promise(r=>setTimeout(r,0));v.onLevel();told.length=0;
 v.onCommand('a','votemap hospital');assert.match(told[0],/More than one map fits "hospital": SF Hospital SE, SF Hospital/);}
console.log('PASS map kinds: co-op servers offer only co-op maps, PvP servers the rest with ES2 tagged, titles, vote by title');
