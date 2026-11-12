// Tracker tab pictures (avatar-slot.mjs watchPics, AAOPicture): a clan's logo and banner come from the clan profile's
// data URLs, a player's banner from the jacket; pixels first, then ReadyId; no picture = never ready; an account
// avatar asked by name (negative WantId) is not cleared by the PlayerID check.
import assert from 'node:assert/strict';
import {createAvatarWatch} from './avatar-slot.mjs';
let clock=0;const tick=ms=>{clock+=ms;};const settle=()=>new Promise(r=>setTimeout(r,5));
const DATA='data:image/png;base64,AAAA';
const asked=[];
const fetchImpl=async url=>{const u=String(url);asked.push(u);
 if(u.startsWith('data:'))return {status:200,blob:async()=>({data:u})};
 if(u.endsWith('/api/stats/clan/AAC'))return {status:200,json:async()=>({tag:'AAC',logo:DATA,banner:DATA})};
 if(u.endsWith('/api/stats/clan/NOPIC'))return {status:200,json:async()=>({tag:'NOPIC',logo:null,banner:'https://evil.example/x.png'})};
 if(u.endsWith('/api/stats/player/zibi'))return {status:200,json:async()=>({name:'zibi',banner:DATA})};
 if(u.endsWith('/api/avatar/zibi'))return {status:200,headers:{get:()=>'image/png'},blob:async()=>({})};
 return {status:404,json:async()=>({}),headers:{get:()=>''}};};
const logo={address:1,path:'Transient.AAOPicture0',values:{WantId:0,ReadyId:0,Slot:11,WantName:'',Kind:0,PicW:64,PicH:64}};
const banner={address:2,path:'Transient.AAOPicture1',values:{WantId:0,ReadyId:0,Slot:12,WantName:'',Kind:0,PicW:512,PicH:128}};
const avatar={address:3,path:'Transient.AAOAvatars0',values:{WantId:0,ReadyId:0,Slot:13,WantName:''}};
const order=[],sizes=new Map();let withAvatar=false;   // no avatar object yet: the pictures must load all the same
const session={liveObjects:c=>c==='AAOPicture'?[logo,banner,{address:9,path:'AAO285UI.Default__AAOPicture',values:{WantId:-5,ReadyId:0,Slot:1,WantName:'x',Kind:1,PicW:64,PicH:64}}]:c==='AAOAvatars'?(withAvatar?[avatar]:[]):[],
 setTexturePixels(slot,bgra){order.push('pixels'+slot);sizes.set(slot,bgra.length);return {ok:true};},
 writeProperty(a,n,v){assert.equal(n,'ReadyId');for(const o of [logo,banner,avatar])if(o.address===a)o.values.ReadyId=v;order.push('ready'+a);return {ok:true};}};
const watch=createAvatarWatch({base:'https://play.example/x/worker.mjs',fetchImpl,now:()=>clock,decode:async()=>new Uint8Array(64*64*4),decodePic:async(blob,w,h)=>new Uint8Array(w*h*4)});
const run=async()=>{for(let i=0;i<4;i++){tick(300);watch(session);await settle();}};
// a clan with pictures: logo 64x64 and banner 512x128, one profile request for both
Object.assign(logo.values,{WantId:-101,WantName:'AAC',Kind:1});Object.assign(banner.values,{WantId:-102,WantName:'AAC',Kind:2});
await run();
assert.equal(logo.values.ReadyId,-101);assert.equal(banner.values.ReadyId,-102);
assert.equal(sizes.get(11),64*64*4);assert.equal(sizes.get(12),512*128*4);
assert.ok(order.indexOf('pixels11')<order.indexOf('ready1')&&order.indexOf('pixels12')<order.indexOf('ready2'));
assert.equal(asked.filter(u=>u.endsWith('/api/stats/clan/AAC')).length,1);
// a clan without pictures (and a banner that is not a data URL): never ready, nothing fetched from outside
Object.assign(logo.values,{WantId:-201,WantName:'NOPIC',Kind:1});Object.assign(banner.values,{WantId:-202,WantName:'NOPIC',Kind:2});
await run();
assert.equal(logo.values.ReadyId,-101);assert.equal(banner.values.ReadyId,-102);assert.ok(!asked.some(u=>u.includes('evil.example')));
// a player's banner in the same banner slot
Object.assign(banner.values,{WantId:-303,WantName:'zibi',Kind:3});await run();assert.equal(banner.values.ReadyId,-303);
withAvatar=true;
// an account avatar by name: ready and kept (no PlayerID behind a negative id)
Object.assign(avatar.values,{WantId:-404,WantName:'zibi'});await run();assert.equal(avatar.values.ReadyId,-404);await run();assert.equal(avatar.values.ReadyId,-404);
assert.equal(watch.state().off,false);
console.log('tracker pictures: ok');
