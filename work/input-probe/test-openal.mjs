// OpenAL state machine for ALAudio: device/context, buffers (PCM to float planes), sources, play/stop by game time,
// streaming queue (processed count, unqueue), errors, strings and entry resolution.
import {createOpenAL,OPENAL_FUNCTIONS} from './openal.mjs';
const mem=new DataView(new ArrayBuffer(1<<20));let top=0x1000;const allocate=n=>{const p=top;top+=(n+15)&~15;return p;};
let t=0;const ops=[];let nextAddress=0xf0000000;const registered=new Map();
const al=createOpenAL({view:()=>mem,allocate,register:(name,fn)=>{const a=nextAddress+=8;registered.set(name,a);return a;},now:()=>t,emit:op=>ops.push(op)});
const ok=(c,m)=>{if(!c)throw new Error('FAIL '+m);};
const call=(name,...args)=>al.call(name,args.map(x=>typeof x==='number'&&!Number.isInteger(x)?f2u(x):x));
const f2u=x=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,x,true);return b.getUint32(0,true);};
const str=p=>{let s='';for(let i=0;p&&i<200;i++){const c=mem.getUint8(p+i);if(!c)break;s+=String.fromCharCode(c);}return s;};
ok(OPENAL_FUNCTIONS.every(n=>al.exports[n]),'every ALAudio entry resolves');ok(al.resolve('EAXSet')===0,'EAX not offered');
const dev=call('alcOpenDevice',0).value;ok(dev,'device');const ctx=call('alcCreateContext',dev,0).value;ok(ctx,'context');call('alcMakeContextCurrent',ctx);
ok(call('alcGetCurrentContext').value===ctx,'current context');ok(str(call('alGetString',0xB003).value)==='WebAudio','renderer string');
ok(call('alIsExtensionPresent',0).value===0,'no AL extensions');
const ids=allocate(64);call('alGenBuffers',2,ids);const b1=mem.getUint32(ids,true),b2=mem.getUint32(ids+4,true);ok(b1&&b2&&b1!==b2,'buffers');
// 1 s of 16-bit mono at 8000 Hz, 0.5 s of 8-bit stereo at 8000 Hz
const pcm=allocate(16000);for(let i=0;i<8000;i++)mem.setInt16(pcm+i*2,i%2?16384:-16384,true);
call('alBufferData',b1,0x1101,pcm,16000,8000);const buf=ops.find(o=>o.op==='buffer'&&o.buffer===b1);ok(buf&&buf.planes.length===1&&buf.planes[0].length===8000&&buf.planes[0][1]===0.5,'PCM16 to float');
const pcm8=allocate(8000);for(let i=0;i<8000;i++)mem.setUint8(pcm8+i,255);call('alBufferData',b2,0x1102,pcm8,8000,8000);
ok(ops.find(o=>o.op==='buffer'&&o.buffer===b2).planes.length===2,'stereo planes');
const q=allocate(8);call('alGetBufferi',b1,0x2004,q);ok(mem.getInt32(q,true)===16000,'buffer size');
call('alBufferData',999,0x1101,pcm,2,8000);ok(call('alGetError').value===0xA001,'invalid buffer name');ok(call('alGetError').value===0,'error cleared');
const sids=allocate(16);call('alGenSources',1,sids);const s=mem.getUint32(sids,true);ok(s,'source');
call('alSourcei',s,0x1009,b1);call('alSourcef',s,0x100A,0.5);call('alSource3f',s,0x1004,1.5,2,3);
call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1011,'initial');
t=10;call('alSourcePlay',s);ok(ops.some(o=>o.op==='play'&&o.source===s&&o.gain===0.5&&o.position[0]===1.5),'play op with gain/position');
t=10.5;call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1012,'playing at 0.5 s');
t=11.01;call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1014,'stopped after its 1 s');
call('alSourcef',s,0x1003,f2u(2));t=20;call('alSourcePlay',s);t=20.6;call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1014,'pitch 2 halves the length');
call('alSourcei',s,0x1007,1);call('alSourcef',s,0x1003,f2u(1));t=30;call('alSourcePlay',s);t=45;call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1012,'looping keeps playing');
call('alSourceStop',s);call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1014,'stopped');
// Streaming: queue b1 (1 s) and b2 (0.5 s); after 1.2 s one is processed and can be unqueued.
call('alSourcei',s,0x1007,0);call('alSourcei',s,0x1009,0);const qb=allocate(8);mem.setUint32(qb,b1,true);mem.setUint32(qb+4,b2,true);call('alSourceQueueBuffers',s,2,qb);
call('alGetSourcei',s,0x1015,q);ok(mem.getInt32(q,true)===2,'queued 2');t=50;call('alSourcePlay',s);t=51.2;call('alGetSourcei',s,0x1016,q);ok(mem.getInt32(q,true)===1,'processed 1');
const out=allocate(8);call('alSourceUnqueueBuffers',s,1,out);ok(mem.getUint32(out,true)===b1,'unqueued first');call('alGetSourcei',s,0x1015,q);ok(mem.getInt32(q,true)===1,'one left');
call('alSourceUnqueueBuffers',s,1,out);ok(call('alGetError').value===0xA003,'cannot unqueue unprocessed');
t=51.6;call('alGetSourcei',s,0x1010,q);ok(mem.getInt32(q,true)===0x1014,'stream ends');
// Source limit like a sound card's voices
const many=allocate(256);call('alGenSources',40,many);ok(call('alGetError').value===0xA005,'voice limit');
call('alListenerfv',0x100F,(()=>{const p=allocate(24);[0,0,-1,0,1,0].forEach((x,i)=>mem.setFloat32(p+i*4,x,true));return p;})());ok(ops.some(o=>o.op==='listener'&&o.orientation),'listener orientation');
const iv=allocate(8);call('alcGetIntegerv',dev,0x1010,1,iv);ok(mem.getInt32(iv,true)===28,'mono sources');
console.log('PASS openal: device/context, PCM8/16 buffers, play/stop by game time and pitch, looping, streaming queue, errors, voice limit, listener');
