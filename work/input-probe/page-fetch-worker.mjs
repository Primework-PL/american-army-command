// Helper worker for page-prefetch.mjs: downloads the preload list with parallel range requests into shared memory.
import {runFetcher} from './page-prefetch.mjs';
self.onmessage=async ({data})=>{
 const {shared,base,parallel,runPages}=data;const etags=new Map();
 const fetchRange=async(path,start,end)=>{const own=/^System\/AAO[^/]*\.u$/i.test(path);// our packages: never an old cached range (gpu-init-worker readRange)
  const r=await fetch(new URL('raw-files/'+path,base),{headers:{Range:'bytes='+start+'-'+(end-1)},cache:own?'no-store':'default'});
  if(r.status!==206&&r.status!==200)throw Error('HTTP '+r.status);let bytes=new Uint8Array(await r.arrayBuffer());if(r.status===200)bytes=bytes.subarray(start,end);
  return {bytes,etag:r.headers.get('ETag')};};
 const t0=performance.now();
 await runFetcher(shared,{fetchRange,parallel,runPages,onEtag:(p,e)=>etags.set(p,e)});
 // Files the engine reads from the browser store: compare their ETag with the server's (HEAD, small, after the
 // downloads) so a changed file is noticed; the engine worker drops its stored pages.
 const verify=[...(data.verify||[])];await Promise.all(Array.from({length:6},async()=>{while(verify.length){const path=verify.pop();
  try{const r=await fetch(new URL('raw-files/'+path,base),{method:'HEAD',cache:'no-cache'});const e=r.ok&&r.headers.get('ETag');if(e)etags.set(path,e);}catch{}}}));
 self.postMessage({done:true,ms:Math.round(performance.now()-t0),etags:[...etags]});
};
