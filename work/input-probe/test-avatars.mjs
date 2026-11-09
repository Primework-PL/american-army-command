// In-game avatars, browser side (avatar-slot.mjs; docs/AVATARS-IN-GAME.md): a fake engine session and a fake API.
//  1. a card asks for a player with an own avatar -> pixels in the slot, then ReadyId = WantId (never the other way round);
//  2. a player without an own avatar (302 to the default) -> ReadyId stays 0 (the soldier is drawn);
//  3. the PlayerID of the shown face goes to someone else -> ReadyId cleared, the new player's picture loaded;
//  4. BGRA order and one download per name.
import assert from 'node:assert/strict';
import {createAvatarWatch,toBGRA,AVATAR_SIZE} from './avatar-slot.mjs';

const N=AVATAR_SIZE*AVATAR_SIZE*4;
assert.deepEqual([...toBGRA(new Uint8Array([10,20,30,0]))],[30,20,10,255]);

let clock=0;const tick=ms=>{clock+=ms;};
const fetched=[];
const fetchImpl=async url=>{const name=decodeURIComponent(String(url).split('/').pop());fetched.push(name);
 if(name==='nopic')return {status:0,headers:new Map(),blob:async()=>null};   // opaque redirect (manual)
 return {status:200,headers:new Map([['Content-Type','image/jpeg']]),blob:async()=>name};};
const decode=async name=>new Uint8Array(N).fill(name.length);
const logs=[];
const watch=createAvatarWatch({base:'https://play.example/gpu-init-worker.mjs',fetchImpl,decode,now:()=>clock,log:l=>logs.push(l)});

const card={address:100,path:'Transient.AAOAvatars0',values:{WantId:0,ReadyId:0,Slot:777}};
let pris=[{address:1,path:'Urban_Assault.PlayerReplicationInfo',values:{PlayerName:'Zibi',PlayerID:4}},
          {address:2,path:'Urban_Assault.PlayerReplicationInfo',values:{PlayerName:'nopic',PlayerID:7}}];
const order=[];let slotPixels=null;
const session={
 liveObjects(c){if(c==='AAOAvatars')return [card,{address:5,path:'AAO285UI.Default__AAOAvatars',values:{}}];if(c==='PlayerReplicationInfo')return pris;return [];},
 setTexturePixels(tex,bgra){assert.equal(tex,777);assert.equal(bgra.length,N);slotPixels=bgra;order.push('pixels');return {ok:true};},
 writeProperty(a,n,v){assert.equal(a,100);assert.equal(n,'ReadyId');card.values.ReadyId=v;order.push('ready='+v);return {ok:true};}};
const settle=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));};

// 1. own avatar
card.values.WantId=5;watch(session);await settle();tick(300);watch(session);
assert.equal(card.values.ReadyId,5);assert.deepEqual(order,['pixels','ready=5']);assert.equal(slotPixels[0],4);   // "zibi".length
// same card again: nothing new
tick(300);watch(session);assert.deepEqual(order,['pixels','ready=5']);

// 2. no own avatar: the soldier stays
card.values.WantId=8;tick(300);watch(session);await settle();tick(300);watch(session);tick(300);watch(session);
assert.equal(card.values.ReadyId,5);assert.equal(order.length,2);   // slot untouched, still Zibi's face for WantId 5 only

// 3. PlayerID 4 now belongs to someone else: cleared, then the new face
card.values.WantId=5;pris=[{address:3,path:'Urban_Assault.PlayerReplicationInfo',values:{PlayerName:'Kowalski',PlayerID:4}}];
tick(300);watch(session);assert.equal(card.values.ReadyId,0);
tick(300);watch(session);await settle();tick(300);watch(session);
assert.equal(card.values.ReadyId,5);assert.equal(slotPixels[0],8);   // "kowalski".length

// 4. one download per name (5 minutes), lower-case names, base URL
assert.deepEqual(fetched,['zibi','nopic','kowalski']);
assert.equal(logs.length,0);
console.log('test-avatars: PASS');
