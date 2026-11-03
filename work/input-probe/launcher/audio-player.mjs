// Plays the game's OpenAL operations (from openal.mjs in the worker) through WebAudio on the page.
// Buffers become AudioBuffers; each OpenAL source is a gain -> panner chain (sources relative to the listener skip the
// panner); queued stream buffers are scheduled back to back. The worker keeps the authoritative state, so this side
// only renders sound and never reports back.
export function createAudioPlayer({volume=1}={}){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return {handle(){},resume(){},setVolume(){},hold(){},release(){},close(){},state:()=>({available:false})};
 const ctx=new AC({latencyHint:'interactive'});const master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
 const buffers=new Map(),sources=new Map();let distanceModel='inverse',ops=0;
 // Held (launcher, while the loading card still covers the map): sounds play on schedule but silent, so they start
 // with the picture; release() fades them in.
 let held=false;
 const MODELS={0xD001:'inverse',0xD002:'inverse',0xD003:'linear',0xD004:'linear',0:'inverse'};
 const source=id=>{let s=sources.get(id);if(!s){const gain=ctx.createGain(),panner=ctx.createPanner();panner.panningModel='HRTF';panner.distanceModel=distanceModel;
   gain.connect(panner);panner.connect(master);s={id,gain,panner,nodes:[],endAt:0,pitch:1,looping:false,relative:false};sources.set(id,s);}return s;};
 const route=s=>{try{s.gain.disconnect();}catch{}if(s.relative)s.gain.connect(master);else s.gain.connect(s.panner);};
 const setPos=(s,p)=>{if(!p)return;const [x,y,z]=p;if(s.panner.positionX){s.panner.positionX.value=x;s.panner.positionY.value=y;s.panner.positionZ.value=z;}else s.panner.setPosition(x,y,z);};
 const apply=(s,o)=>{if(o.gain!==undefined)s.gain.gain.value=Math.max(0,o.gain);if(o.pitch!==undefined){s.pitch=Math.max(0.01,o.pitch);for(const n of s.nodes)n.playbackRate.value=s.pitch;}
  if(o.position)setPos(s,o.position);if(o.relative!==undefined&&o.relative!==s.relative){s.relative=o.relative;route(s);}
  if(o.referenceDistance!==undefined)s.panner.refDistance=Math.max(0.0001,o.referenceDistance);if(o.rolloffFactor!==undefined)s.panner.rolloffFactor=Math.max(0,o.rolloffFactor);
  if(o.maxDistance!==undefined)s.panner.maxDistance=Math.min(1e7,Math.max(0.001,o.maxDistance));
  if(o.looping!==undefined){s.looping=o.looping;if(s.nodes.length===1)s.nodes[0].loop=s.looping;}};
 const stopNodes=s=>{for(const n of s.nodes){try{n.stop();}catch{}try{n.disconnect();}catch{}}s.nodes=[];s.endAt=0;};
 const schedule=(s,ids,offset=0)=>{let at=Math.max(ctx.currentTime,s.endAt||ctx.currentTime);
  for(const id of ids){const b=buffers.get(id);if(!b)continue;const n=ctx.createBufferSource();n.buffer=b;n.playbackRate.value=s.pitch;n.connect(s.gain);
   const skip=Math.min(Math.max(0,offset),b.duration);offset=Math.max(0,offset-b.duration);if(skip>=b.duration&&!s.looping)continue;
   if(s.looping&&ids.length===1)n.loop=true;n.start(at,skip);s.nodes.push(n);at+=(b.duration-skip)/s.pitch;n.onended=()=>{const i=s.nodes.indexOf(n);if(i>=0)s.nodes.splice(i,1);};}
  s.endAt=at;};
 const handlers={
  buffer:o=>{const ch=o.planes.length,frames=o.planes[0]?.length||0;if(!frames)return;const b=ctx.createBuffer(ch,frames,Math.min(384000,Math.max(3000,o.frequency)));
   o.planes.forEach((p,i)=>b.copyToChannel(p,i));buffers.set(o.buffer,b);},
  deleteBuffer:o=>buffers.delete(o.buffer),
  play:o=>{const s=source(o.source);stopNodes(s);apply(s,o);schedule(s,o.buffers,o.offset||0);},
  queue:o=>{const s=source(o.source);schedule(s,o.buffers,0);},
  unqueue:()=>{},
  update:o=>apply(source(o.source),o),
  stop:o=>{const s=sources.get(o.source);if(s)stopNodes(s);},pause:o=>{const s=sources.get(o.source);if(s)stopNodes(s);},ended:()=>{},
  deleteSource:o=>{const s=sources.get(o.source);if(s){stopNodes(s);try{s.gain.disconnect();s.panner.disconnect();}catch{}sources.delete(o.source);}},
  distanceModel:o=>{distanceModel=MODELS[o.model]||'inverse';for(const s of sources.values())s.panner.distanceModel=distanceModel;},
  listener:o=>{const l=ctx.listener;if(o.position){const [x,y,z]=o.position;if(l.positionX){l.positionX.value=x;l.positionY.value=y;l.positionZ.value=z;}else l.setPosition(x,y,z);}
   if(o.orientation){const [fx,fy,fz,ux,uy,uz]=o.orientation;if(l.forwardX){l.forwardX.value=fx;l.forwardY.value=fy;l.forwardZ.value=fz;l.upX.value=ux;l.upY.value=uy;l.upZ.value=uz;}else l.setOrientation(fx,fy,fz,ux,uy,uz);}
   if(o.gain!==undefined&&!held)master.gain.value=volume*Math.max(0,o.gain);},
 };
 return {
  handle(list){for(const o of list){ops++;try{handlers[o.op]?.(o);}catch(error){if(ops<20)console.warn('[audio]',o.op,error.message);}}},
  resume(){if(ctx.state!=='running')ctx.resume().catch(()=>{});},
  setVolume(v){volume=Math.max(0,Math.min(1,v));if(!held)master.gain.value=volume;},
  hold(){held=true;master.gain.cancelScheduledValues(ctx.currentTime);master.gain.value=0;},
  release(ms=300){if(!held)return;held=false;const t=ctx.currentTime,g=master.gain;g.cancelScheduledValues(t);g.setValueAtTime(0,t);g.linearRampToValueAtTime(volume,t+Math.max(0,ms)/1000);},
  close(){for(const s of sources.values())stopNodes(s);sources.clear();buffers.clear();ctx.close().catch(()=>{});},
  state:()=>({available:true,held,context:ctx.state,buffers:buffers.size,sources:sources.size,playing:[...sources.values()].filter(s=>s.nodes.length).length,ops})};
}
