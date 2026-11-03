// Parallel page download next to the engine. The engine worker reads game files synchronously, one range at a time,
// and while it runs its event loop is blocked, so it cannot drive parallel fetches itself. A helper worker
// (page-fetch-worker.mjs) downloads the map's preload list (pages in the engine's first-use order) with several range
// requests in flight and hands each page over through shared memory: a fixed pool of page slots plus small Int32
// tables. The engine side takes delivered pages out of the pool whenever it reads (into the browser store or the memory
// cache), waits with Atomics.wait for a page that is already on the way, and reads anything else itself.
//
// Shared layout (all SharedArrayBuffer):
//  ctrl  Int32[16]: 0 delivered (ring write count), 1 freed slots count, 2 stop, 3 fetcher finished, 4 KiB downloaded,
//        5 failed pages, 6 list pages the engine has read, 7 fetch-ahead limit in pages (0 = none)
//  state Int32[n] per list page: 0 queued, 1 in flight, 2 delivered, 3 taken by the engine, 4 claimed by the engine
//        (it fetches the page itself), 5 failed
//  slotOf Int32[n], ring Int32[slots], slotLen Int32[slots], slotFree Int32[slots], pool Uint8[slots*pageSize]
export const QUEUED=0,IN_FLIGHT=1,DELIVERED=2,TAKEN=3,CLAIMED=4,FAILED=5;
const sab=n=>new SharedArrayBuffer(n);
export function createPrefetchShared(pages,{slots=64,pageSize=1<<20,aheadPages=0}={}){
 const n=pages.length;const shared={pages,pageSize,slots,ctrl:sab(64),state:sab(4*Math.max(1,n)),slotOf:sab(4*Math.max(1,n)),ring:sab(4*slots),slotLen:sab(4*slots),slotFree:sab(4*slots),pool:sab(slots*pageSize)};
 new Int32Array(shared.slotFree).fill(1);new Int32Array(shared.ctrl)[7]=aheadPages;return shared;}
const views=s=>({ctrl:new Int32Array(s.ctrl),state:new Int32Array(s.state),slotOf:new Int32Array(s.slotOf),ring:new Int32Array(s.ring),slotLen:new Int32Array(s.slotLen),slotFree:new Int32Array(s.slotFree),pool:new Uint8Array(s.pool)});

// Engine side (synchronous).
export function createPrefetchClient(shared){
 const v=views(shared),{ctrl,state,slotOf,ring,slotLen,slotFree,pool}=v,{pages,pageSize,slots}=shared;const index=new Map();pages.forEach((p,j)=>index.set(p.path+'#'+p.page,j));
 let taken=0;
 // ctrl[6]: how many list pages the engine has read so far (the fetch-ahead window starts there).
 const seen=new Uint8Array(pages.length);let touched=0;const mark=j=>{if(!seen[j]){seen[j]=1;Atomics.store(ctrl,6,++touched);}};
 return {
  // Hand every delivered page to onPage(path, page, bytes); bytes is a view of the shared pool, valid only during the
  // call. Returns the number of pages taken.
  drain(onPage){let n=0;const d=Atomics.load(ctrl,0);while(taken<d){const j=ring[taken%slots],slot=slotOf[j],p=pages[j];
    try{onPage(p.path,p.page,pool.subarray(slot*pageSize,slot*pageSize+slotLen[slot]));}finally{Atomics.store(state,j,TAKEN);Atomics.store(slotFree,slot,1);taken++;n++;Atomics.add(ctrl,1,1);Atomics.notify(ctrl,1);}}
   return n;},
  // The engine read this page (moves the fetch-ahead window in memory-only mode).
  note(path,page){const j=index.get(path+'#'+page);if(j!==undefined)mark(j);},
  // 'pending': on the way (drain() after wait() delivers it); 'none': not in the list, failed, already taken, or not
  // started yet (then it is claimed here so the helper skips it, and the caller reads it itself).
  status(path,page){const j=index.get(path+'#'+page);if(j===undefined)return 'none';mark(j);const s=Atomics.load(state,j);
   if(s===IN_FLIGHT||s===DELIVERED)return 'pending';
   if(s===QUEUED)return Atomics.compareExchange(state,j,QUEUED,CLAIMED)===QUEUED?'none':this.status(path,page);
   return 'none';},
  // Block until something new is delivered (or timeoutMs passes).
  wait(timeoutMs=50){const d=Atomics.load(ctrl,0);if(taken<d)return;Atomics.wait(ctrl,0,d,timeoutMs);},
  downloadedBytes:()=>Atomics.load(ctrl,4)*1024,
  finished:()=>Atomics.load(ctrl,3)===1,
  stop(){Atomics.store(ctrl,2,1);Atomics.notify(ctrl,1);},
  stats:()=>({pages:pages.length,taken,downloadedBytes:Atomics.load(ctrl,4)*1024,failed:Atomics.load(ctrl,5),finished:Atomics.load(ctrl,3)===1})};
}

// Helper side (asynchronous). fetchRange(path,start,end) -> Promise<{bytes:Uint8Array, etag}>.
export async function runFetcher(shared,{fetchRange,parallel=6,runPages=4,onEtag=()=>{},retries=2}={}){
 const {ctrl,state,slotOf,ring,slotLen,slotFree,pool}=views(shared),{pages,pageSize,slots}=shared;
 // Consecutive pages of one file in list order become one request (at most runPages pages).
 const runs=[];pages.forEach((p,j)=>{const last=runs[runs.length-1];if(last&&pages[last.to].path===p.path&&pages[last.to].page===p.page-1&&last.to===j-1&&last.to-last.from+1<runPages)last.to=j;else runs.push({from:j,to:j});});
 const freeSlots=[];const refill=()=>{freeSlots.length=0;for(let k=0;k<slots;k++)if(Atomics.load(slotFree,k)===1)freeSlots.push(k);};
 const waitFreed=async seen=>{if(Atomics.load(ctrl,1)!==seen||Atomics.load(ctrl,2))return;
  const nap=new Promise(r=>setTimeout(r,Atomics.waitAsync?200:5));
  if(Atomics.waitAsync){const r=Atomics.waitAsync(ctrl,1,seen,200);if(r.async)await Promise.race([r.value,nap]);}else await nap;};
 let next=0,inFlight=0,delivered=0;const stopped=()=>Atomics.load(ctrl,2)===1;
 const deliver=(j,bytes)=>{const slot=slotOf[j];pool.set(bytes,slot*pageSize);slotLen[slot]=bytes.length;Atomics.store(state,j,DELIVERED);ring[delivered%slots]=j;delivered++;Atomics.add(ctrl,0,1);Atomics.notify(ctrl,0);};
 const fail=js=>{for(const j of js){Atomics.store(slotFree,slotOf[j],1);Atomics.store(state,j,FAILED);Atomics.add(ctrl,5,1);}Atomics.notify(ctrl,0);};
 const one=async js=>{const first=pages[js[0]],last=pages[js[js.length-1]];const start=first.page*pageSize,end=Math.min(first.size,(last.page+1)*pageSize);
  for(let attempt=0;;attempt++){try{const {bytes,etag}=await fetchRange(first.path,start,end);if(bytes.length!==end-start)throw Error('short range '+bytes.length+'/'+(end-start));
    if(etag)onEtag(first.path,etag);Atomics.add(ctrl,4,Math.round(bytes.length/1024));js.forEach((j,i)=>deliver(j,bytes.subarray(i*pageSize,Math.min(bytes.length,(i+1)*pageSize))));return;}
   catch(e){if(attempt>=retries||stopped()){fail(js);return;}await new Promise(r=>setTimeout(r,200*(attempt+1)));}}};
 await new Promise(resolveAll=>{
  const pump=async()=>{
   while(!stopped()&&next<runs.length&&inFlight<parallel){const r=runs[next];
    // Fetch-ahead limit (memory-only mode): at most aheadPages beyond the number of list pages the engine has read.
    const ahead=Atomics.load(ctrl,7);if(ahead&&r.from>Atomics.load(ctrl,6)+ahead){await new Promise(res=>setTimeout(res,20));continue;}
    const need=r.to-r.from+1;refill();if(freeSlots.length<need){const seen=Atomics.load(ctrl,1);await waitFreed(seen);if(stopped())break;continue;}
    next++;
    // Claim the run's pages; ones the engine already took or claimed are skipped, the rest split into contiguous parts.
    const parts=[];let cur=null;for(let j=r.from;j<=r.to;j++){if(Atomics.compareExchange(state,j,QUEUED,IN_FLIGHT)===QUEUED){slotOf[j]=freeSlots.pop();Atomics.store(slotFree,slotOf[j],0);if(cur&&cur[cur.length-1]===j-1)cur.push(j);else parts.push(cur=[j]);}else cur=null;}
    for(const js of parts){inFlight++;one(js).finally(()=>{inFlight--;pump();});}}
   if((next>=runs.length||stopped())&&inFlight===0)resolveAll();};
  pump();});
 Atomics.store(ctrl,3,1);Atomics.notify(ctrl,0);
}
