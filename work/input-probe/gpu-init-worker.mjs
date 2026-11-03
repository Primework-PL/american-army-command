import {probeGraphics} from './gpu-backend.mjs';import {createDeviceBackend} from './d3d-device.mjs';import {createWebGPUContext,createWebGPUBackend} from './d3d-webgpu.mjs';
import {testEngine} from './test-core.mjs';import {virtualNetwork,udpRelayLink} from './virtual-network.mjs';
let started=false;
const runId=crypto.randomUUID();
async function report(result){
 self.postMessage(result);
 try{
  const response=await fetch(new URL('__test-result',import.meta.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,...result})});
  if(!response.ok)self.postMessage({status:'REPORT_ERROR',error:'Nie udało się zapisać wyniku testu: HTTP '+response.status,result});
 }catch(error){self.postMessage({status:'REPORT_ERROR',error:error.message,result});}
}
let liveSession=null;const pendingInput=[];const logTail=[];
// Sound: OpenAL operations from the engine, sent to the page once per frame (PCM planes are transferred, not copied).
const audioOps=[];const flushAudio=()=>{if(!audioOps.length)return;const ops=audioOps.splice(0);const transfer=[];for(const o of ops)if(o.planes)for(const p of o.planes)transfer.push(p.buffer);self.postMessage({status:'AUDIO',ops},transfer);};
function applyInput(m){if(!liveSession)return pendingInput.push(m);
 // Diagnostics: summary of the next N draws (formats, stage ops, blend/alpha states) as an EXEC reply.
 if(m.kind==='drawdump'){const out=[],n=m.count||300;globalThis.aacSlotCounts={};globalThis.aacCallSeq=[];globalThis.aacDrawDump=p=>{const rs=p.renderStates;
   out.push({t:p.type,n:p.primitives,fvf:p.fvf,decl:!!p.elements,tex:p.textures.map(x=>x?x.resource.format+':'+x.resource.levels[0].width+'x'+x.resource.levels[0].height:0),
    st:p.stages.map(o=>[o[1],o[2],o[3],o[4],o[5],o[6],o[11]]),blend:[rs[27],rs[19],rs[20],rs[171]],at:[rs[15],rs[25],rs[24]],z:[rs[7],rs[14],rs[23]],light:rs[137],tf:(rs[60]>>>0).toString(16),fog:rs[28],cv:[rs[145],rs[148],rs[150]]});
   if(out.length>=n){globalThis.aacDrawDump=null;const slots=globalThis.aacSlotCounts;globalThis.aacSlotCounts=null;self.postMessage({status:'EXEC',id:m.id,command:'drawdump',ok:true,lines:[JSON.stringify({slots,arg1:globalThis.aacArg1Log,seq:globalThis.aacCallSeq}),...out.map(x=>JSON.stringify(x))]});}};return;}if(m.kind==='pages'){self.postMessage({status:'EXEC',id:m.id,command:'pages',ok:true,lines:[JSON.stringify(liveSession.pages?liveSession.pages():null)]});return;}if(m.kind==='sockets'){self.postMessage({status:'EXEC',id:m.id,command:'sockets',ok:true,lines:[JSON.stringify(liveSession.sockets?liveSession.sockets():null)]});return;}if(m.kind==='loadObject'){const r=liveSession.loadObject?liveSession.loadObject(String(m.name),m.className||'Texture',m.bytes||0x200):null;self.postMessage({status:'EXEC',id:m.id,command:'loadObject',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='textureData'){const r=liveSession.textureData?liveSession.textureData(m.object):null;self.postMessage({status:'EXEC',id:m.id,command:'textureData',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='findScript'){const r=liveSession.findScript?liveSession.findScript(String(m.text)):null;self.postMessage({status:'EXEC',id:m.id,command:'findScript',ok:!!r?.ok,lines:[JSON.stringify(r)]});return;}if(m.kind==='readMemory'){const r=liveSession.readMemory?liveSession.readMemory(m.address,m.length):null;self.postMessage({status:'EXEC',id:m.id,command:'readMemory',ok:!!r,lines:[r?btoa(String.fromCharCode(...new Uint8Array(r))):'']});return;}if(m.kind==='input'){self.postMessage({status:'EXEC',id:m.id,command:'input',ok:true,lines:[JSON.stringify(liveSession.input?liveSession.input():null)]});return;}if(m.kind==='props'){self.postMessage({status:'EXEC',id:m.id,command:'props '+m.className,ok:true,lines:liveSession.properties?liveSession.properties(String(m.className||''),m.pattern?String(m.pattern):''):[]});return;}if(m.kind==='exec'){const r=liveSession.exec?liveSession.exec(String(m.command||'')):{ok:false,error:'exec unavailable'};self.postMessage({status:'EXEC',id:m.id,command:m.command,...r});return;}if(m.kind==='key')liveSession.key(m.code,m.down,m.repeat);else if(m.kind==='move')liveSession.mouseMove(m.dx,m.dy,m.x,m.y);else if(m.kind==='button')liveSession.mouseButton(m.button,m.down);else if(m.kind==='wheel')liveSession.wheel(m.delta);}
function runLive(session,fpsLimit){
 const minFrameMs=fpsLimit>0?1000/fpsLimit:0;
 liveSession=session;pendingInput.splice(0).forEach(applyInput);let heapReports=0;let last=performance.now(),second=last,frames=0,failed=null;
 const frame=()=>{const now=performance.now();const r=session.tick((now-last)/1000);last=now;frames++;flushAudio();
  if(!r.ok){failed=r.error;self.postMessage({status:'LIVE_STOPPED',error:r.error,state:session.state()});
   // The stop is also saved on the launcher server (outputs/browser-init-<run>.json): browser, error and the last log
   // lines, so a crash in one browser (e.g. Safari's stack overflow) can be studied without its console.
   fetch(new URL('__test-result',import.meta.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,status:'FAIL',kind:'live-stopped',error:r.error,state:session.state(),userAgent:navigator.userAgent,logs:logTail.slice(-200)})}).catch(()=>{});return;}
  if(now-second>=1000){self.postMessage({status:'LIVE',ticksPerSecond:Math.round(frames*1000/(now-second)),state:session.state()});second=now;frames=0;
   // Every 10 s a heap line in the game log (realloc moves and copies, fragmentation) for performance checks.
   if(session.heap&&++heapReports%10===0){const h=session.heap();self.postMessage({status:'LOG',line:`[heap] live ${h.liveAllocations} blocks ${(h.liveBytes/1048576).toFixed(1)} MB, free ranges ${h.freeRanges}, realloc moves ${h.reallocMoves}, copied ${(h.reallocCopiedBytes/1048576).toFixed(1)} MB, reused ${h.reusedAllocations}, realloc calls ${h.reallocCalls} (null ${h.reallocNullCalls}, free ${h.reallocFreeCalls})`});}}
  const wait=minFrameMs-(performance.now()-now);if(wait>0)setTimeout(frame,wait);else next.port2.postMessage(0);};
 // Unlimited fps: the next frame comes from a MessageChannel task. Chained setTimeout(0) is clamped to 4 ms by browsers
 // (Safari too), which cost ~16% of every 25 ms frame; a message still lets input and network messages run in between.
 const next=new MessageChannel();next.port1.onmessage=frame;
 next.port2.postMessage(0);
}
// SetGammaRamp: 3x256 16-bit entries -> 3x64 values 0..1 for the page's SVG filter (what fullscreen D3D9 does on the GPU).
globalThis.aacGamma=ramp=>{const pick=c=>Array.from({length:64},(_,i)=>+(ramp[c*256+Math.round(i*255/63)]/65535).toFixed(4));self.postMessage({status:'GAMMA',r:pick(0),g:pick(1),b:pick(2)});};
self.onmessage=async ({data})=>{
 if(data&&data.kind){applyInput(data);return;}
 if(started)return;started=true;
 let probe=null;
 try{
  if(!self.crossOriginIsolated)throw Error('Serwer musi wysyłać nagłówki izolacji COOP/COEP.');
  const canvas=data.canvas;let graphicsBackend=null;
  // WebGPU when asked for (renderer 'webgpu', or 'auto' where available); a canvas takes one context type only, so
  // the WebGL probe runs only when WebGPU is not used. Any WebGPU setup failure falls back to WebGL2.
  const wanted=data.renderer||'webgl';
  if(wanted!=='webgl'){try{const gpu=await createWebGPUContext(canvas,{log:line=>self.postMessage({status:'LOG',line})});
   if(gpu){probe={renderer:'WebGPU',adapter:gpu.adapterInfo};self.postMessage({status:'RENDERER',renderer:'WebGPU',adapter:gpu.adapterInfo});
    graphicsBackend={source:'WebGPU device ('+gpu.adapterInfo+')',available:()=>true,createDevice:parameters=>{canvas.width=parameters.width;canvas.height=parameters.height;self.postMessage({status:'SIZE',width:parameters.width,height:parameters.height});return createWebGPUBackend(canvas,gpu,{log:line=>self.postMessage({status:'LOG',line})});}};}}
   catch(e){self.postMessage({status:'LOG',line:'[webgpu] unavailable: '+(e&&e.message||e)});}}
  if(!graphicsBackend){probe=probeGraphics(canvas);const gl=canvas.getContext('webgl2');self.postMessage({status:'RENDERER',renderer:'WebGL2'});
   graphicsBackend={source:'Live worker WebGL2 context after verified draw/readback',available:()=>!gl.isContextLost(),createDevice:parameters=>{canvas.width=parameters.width;canvas.height=parameters.height;self.postMessage({status:'SIZE',width:parameters.width,height:parameters.height});return createDeviceBackend(canvas);}};}
  await report({status:'RUNNING',message:'Test grafiki przeszedł. Trwa inicjalizacja oryginalnego silnika w workerze.',probe});
  let loadedFiles=0,loadedBytes=0;const read=async n=>{const response=await fetch(new URL(n,import.meta.url),{cache:'no-store'});if(!response.ok)throw Error('Missing '+n);const buffer=await response.arrayBuffer();loadedFiles++;loadedBytes+=buffer.byteLength;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,name:n});return buffer;};
  // Game files are fetched when the engine first opens them (synchronous requests are allowed in workers).
  const readSync=n=>{const x=new XMLHttpRequest();x.open('GET',new URL(n,import.meta.url),false);x.responseType='arraybuffer';x.send();if(x.status!==200)throw Error('Missing '+n);loadedFiles++;loadedBytes+=x.response.byteLength;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,name:n,lazy:true});return x.response;};
  // Byte range of a game file (synchronous; the page cache in paged-files.mjs asks only for what the engine reads).
  // Map data read in ranges counts in the launcher's progress bar (at most every 250 ms, so loading is not slowed).
  let lastProgress=0;const rangeProgress=n=>{const now=performance.now();if(now-lastProgress<250)return;lastProgress=now;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,name:n.replace(/^raw-files\//,''),lazy:true});};
  const readRange=(n,start,end)=>{const x=new XMLHttpRequest();x.open('GET',new URL(n,import.meta.url),false);x.responseType='arraybuffer';x.setRequestHeader('Range','bytes='+start+'-'+(end-1));x.send();
   if(x.status===206){loadedBytes+=x.response.byteLength;rangeProgress(n);return new Uint8Array(x.response);}if(x.status===200){loadedBytes+=x.response.byteLength;return new Uint8Array(x.response).slice(start,end);}throw Error('Missing '+n+' ('+x.status+')');};
  let logCount=0;const onLog=line=>{logCount++;logTail.push(line);if(logTail.length>300)logTail.splice(0,100);self.postMessage({status:'LOG',line,count:logCount});};
  // Live sessions get the virtual network: the guest's own host name resolves; americasarmy.com names stay unknown.
  // Game traffic (UDP) goes through the launcher's relay: the session gets its own virtual address for other players.
  let datagrams=null;if(data.live){try{const u=new URL('/net',self.location.href);u.protocol=u.protocol==='https:'?'wss:':'ws:';datagrams=await udpRelayLink(u.href,{log:onLog});}catch(error){onLog('[net] relay not available: '+error.message);}}
  const network=data.live?virtualNetwork({log:onLog,datagrams,...(datagrams?{guestAddress:datagrams.address}:{})}):undefined;
  // Preload list of the map being joined (preload/<Map>.json: the 1 MB game-file pages a load of that map reads, in
  // first-use order). They are fetched in parallel before the engine starts, so its reads hit memory instead of waiting
  // for ~1500 sequential range requests (the dominant cost on a remote server). Missing list: plain on-demand loading.
  let pageSeed=null;
  if(data.live&&data.preloadMap&&/^[A-Za-z0-9_]+$/.test(data.preloadMap)&&data.paged!==false){
   try{const res=await fetch(new URL('preload/'+data.preloadMap+'.json',import.meta.url));
    if(res.ok){const list=await res.json(),size=list.pageSize||1<<20,files=await (await fetch(new URL('files.json',import.meta.url))).json();
     // Consecutive pages of one file become one range request (at most 8 MB), 8 requests in flight.
     const runs=[];for(const k of list.pages||[]){const i=k.lastIndexOf('#'),path=k.slice(0,i),n=Number(k.slice(i+1)),last=runs[runs.length-1];
      if(last&&last.path===path&&last.to===n-1&&last.to-last.from<7)last.to=n;else runs.push({path,from:n,to:n});}
     // Only the first ~192 MB in first-use order: engine start and the start of the map. The page cache holds 256 MB;
     // the rest of a map (~1.1 GB of pages for Urban Assault) still loads on demand as the engine reaches it.
     let budget=192<<20;for(let i=0;i<runs.length;i++){budget-=(runs[i].to-runs[i].from+1)*size;if(budget<0){runs.length=i;break;}}
     pageSeed=new Map();let next=0;const started=performance.now();
     const worker=async()=>{while(next<runs.length){const r=runs[next++],len=files[r.path];if(len===undefined)continue;const start=r.from*size,end=Math.min(len,(r.to+1)*size);if(start>=end)continue;
       const resp=await fetch(new URL('raw-files/'+r.path,import.meta.url),{headers:{Range:'bytes='+start+'-'+(end-1)}});if(resp.status!==206&&resp.status!==200)continue;
       let buf=new Uint8Array(await resp.arrayBuffer());if(resp.status===200)buf=buf.subarray(start,end);
       for(let k=r.from;k<=r.to;k++){const a=(k-r.from)*size;if(a<buf.length)pageSeed.set(r.path+'#'+k,buf.subarray(a,Math.min(buf.length,a+size)));}
       loadedBytes+=buf.length;self.postMessage({status:'FILES',files:loadedFiles,bytes:loadedBytes,name:r.path});}};
     await Promise.all(Array.from({length:8},worker));
     onLog('[preload] '+data.preloadMap+': '+pageSeed.size+' pages in '+Math.round(performance.now()-started)+' ms');}}
   catch(err){onLog('[preload] failed: '+err.message);pageSeed=null;}}
  const r=await testEngine(read,undefined,{network,graphicsBackend,readSync:data.preload?undefined:readSync,readRange:data.preload||data.paged===false?undefined:readRange,pageSeed,ticks:data.ticks,map:data.map,press:data.press,moveTicks:data.after,interactive:!!data.live,onLog,onAudio:data.live&&data.audio!==false?op=>audioOps.push(op):undefined,iniOverrides:data.ini||{}});
  if(r.interactive){self.postMessage({status:'LIVE',message:'Silnik działa na żywo; sterowanie z klawiatury i myszy.'});runLive(r.interactive,Number(data.fpsLimit)||0);return;}
  await report({status:r.status,verificationStatus:r.verificationStatus,scope:'Test inicjalizacji; brak potwierdzonego renderowania Bridge i sterowania grą',completedMapReturns:r.loadMapReturns,probe,renderer:r.rendererReport,mainLoop:r.mainLoop,deviceSummary:r.deviceSummary,regressionNotes:r.regressionNotes});
 }catch(error){await report({status:'FAIL',error:error.message,probe});}
};
