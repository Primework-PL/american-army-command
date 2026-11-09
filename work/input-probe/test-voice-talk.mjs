// Talking reports from launcher/voice.mjs (owner, 9 Nov 2026: "mowi gdzies jak duch ... zawsze musi sie swiecic gdy ktos
// mowi"): whoever talks must be reported to the game server (radio card in game), from key down to key up.
//  1. open mic, quiet speech that LiveKit's speech detection misses: the mic level gate still reports it, and clears it
//     after the hang time;
//  2. a failed report is retried at once (not at the next 2 s beat);
//  3. push-to-talk: on at key down, off at key up, nothing in between.
// LiveKit, the DOM and Web Audio are small fakes; timers are real (the whole test takes ~4 s).
import assert from 'node:assert/strict';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function fakeEl(){const e={children:[],dataset:{},style:{setProperty(){}},isConnected:true,hidden:false,className:'',textContent:'',
  classList:{s:new Set(),add(c){this.s.add(c);},remove(c){this.s.delete(c);},contains(c){return this.s.has(c);}},
  appendChild(c){this.children.push(c);return c;},remove(){},querySelector(){return null;},querySelectorAll(){return [];},setAttribute(){},replaceChildren(){}};return e;}
const docListeners={};
globalThis.document={createElement:fakeEl,head:fakeEl(),body:fakeEl(),activeElement:null,addEventListener(n,f){docListeners[n]=f;}};
let pttCb=null;
globalThis.window={addEventListener(){},aao285Desktop:{onPtt(cb){pttCb=cb;}}};
let amp=0;   // mic amplitude the fake analyser returns
globalThis.AudioContext=class{createMediaStreamSource(){return {connect(){}};}createAnalyser(){return {fftSize:512,getFloatTimeDomainData(b){b.fill(amp);}};}close(){return Promise.resolve();}};
globalThis.MediaStream=class{};
const track={mediaStreamTrack:{},muted:false,mute(){this.muted=true;return Promise.resolve();},unmute(){this.muted=false;return Promise.resolve();}};
class Room{constructor(){this.h={};this.localParticipant={identity:'me',name:'zibi',metadata:'{}',on(){},async setMicrophoneEnabled(){},getTrackPublication(){return {track};}};}
  on(n,f){this.h[n]=f;}async connect(){}async disconnect(){}}
window.LivekitClient={Room,RoomEvent:{},ParticipantEvent:{},Track:{Source:{Microphone:'mic'}},AudioPresets:{}};

const reports=[];let failNext=0,calls=0;
async function api(path,body){
  if(path==='servers')return {servers:[{address:'A',kind:'mapvote',playerList:[{name:'zibi',team:0}]}]};
  if(path==='voice/token')return {url:'wss://x',token:'t',canTalk:true};
  if(path==='voice/talking'){calls++;if(failNext>0){failNext--;throw Object.assign(new Error('roster'),{status:403});}reports.push({on:body.on,at:Date.now()});return {ok:true};}
  throw new Error('unexpected '+path);}
let voiceMode='open';
const {initVoice}=await import('./launcher/voice.mjs');
const v=initVoice({el:()=>fakeEl(),api,t:()=>'',me:()=>({username:'zibi'}),mode:()=>voiceMode,inGame:()=>true,address:()=>'A',pttKey:()=>'Ctrl',stage:()=>document.body});
await v.step();
assert.ok(v.connected,'voice room connected');
const last=()=>reports.at(-1)?.on;

// 1. open mic, quiet speech (LiveKit never fires IsSpeakingChanged here)
amp=0.002;await sleep(200);assert.equal(reports.length,0,'silence is not talking');
amp=0.012;let t0=Date.now();await sleep(150);
assert.equal(last(),true,'quiet speech is reported as talking');assert.ok(reports[0].at-t0<150,'reported within 150 ms');
amp=0.002;await sleep(400);assert.equal(last(),true,'short pause between words keeps the row');
await sleep(900);assert.equal(last(),false,'silence clears the report after the hang time');

// 2. a failed report is retried at once
failNext=2;calls=0;amp=0.03;t0=Date.now();await sleep(1200);
assert.equal(last(),true,'report delivered after 2 failures');assert.ok(calls>=3,'retried');
assert.ok(reports.at(-1).at-t0<1100,'retry well before the 2 s beat');
amp=0.002;await sleep(1300);assert.equal(last(),false,'open mic off again');

// 3. push-to-talk: exactly key down .. key up
voiceMode='ptt';v.settingsChanged();await sleep(50);reports.length=0;
amp=0.05;await sleep(200);assert.equal(reports.length,0,'ptt: a loud mic without the key is not talking');
pttCb(true);await sleep(30);assert.equal(last(),true,'ptt: on at key down');
await sleep(300);assert.equal(reports.length,1,'ptt: no flicker while held');
pttCb(false);await sleep(30);assert.equal(last(),false,'ptt: off at key up');

await v.stop();
console.log('PASS voice talk: open mic level gate catches quiet speech (on < 150 ms, off after the hang), failed reports retried at once, push-to-talk exactly key down .. key up');
process.exit(0);
