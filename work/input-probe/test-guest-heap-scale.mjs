// Guest heap at server scale (8 Nov 2026, Coop lag): 200k live blocks, heavy churn with realloc, fragmentation.
// Checks after every phase that free ranges + live blocks tile the arenas exactly (no overlap, no gap, everything
// coalesced), that data survives reallocations, and that a fragmented heap stays fast (each operation far below the
// old O(free ranges) cost). Optional: node test-guest-heap-scale.mjs <old guest-heap.mjs> prints a speed comparison.
import assert from 'node:assert/strict';
import {createGuestHeap} from './guest-heap.mjs';

const ARENA=64<<20,start=0x10000,end=start+ARENA,extra={start:end+0x100000,end:end+0x100000+(16<<20)};
const bytes=new Uint8Array(extra.end);
let seed=12345;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
const size=()=>{const r=rand(100);return r<70?rand(96)+1:r<95?rand(2048)+1:rand(200000)+1;};   // mostly small, some large

function check(h,live){
 const free=h.ranges().map(r=>[r.address,r.address+r.size]);
 for(let i=1;i<free.length;i++)assert.ok(free[i-1][1]<free[i][0],'free ranges must be coalesced and disjoint');
 const all=[...free,...[...live.values()].map(v=>[v.p,v.p+h.blockSize(v.p)])].sort((a,b)=>a[0]-b[0]);
 const arenas=[[start,end],[extra.start,extra.end]];let k=0;
 for(const [s,e] of arenas){let at=s;while(k<all.length&&all[k][0]<e){assert.equal(all[k][0],at,'gap or overlap at '+at);at=all[k][1];k++;}assert.equal(at,e,'arena not tiled');}
 assert.equal(k,all.length);
}
function run(createHeap,ops,verify){
 const h=createHeap({start,end,maxAllocation:1<<24,memory:()=>bytes,extraRanges:[extra]});const live=new Map();let id=0;
 // fill to ~200k blocks, then free every other one: a badly fragmented heap like a long-running server
 for(let i=0;i<200000;i++){const n=rand(64)+1;try{const p=h.allocate(n);bytes[p]=i&255;live.set(++id,{p,n,v:i&255});}catch(e){assert.match(e.message,/exhausted/);break;}}
 let k=0;for(const [key,v] of live){if(k++%2){h.free(v.p);live.delete(key);}}
 if(verify)check(h,live);
 const t0=performance.now();const keys=[...live.keys()];
 for(let s=0;s<ops;s++){
  const op=rand(10);
  if(op<4||!keys.length){const n=size();try{const p=h.allocate(n);bytes[p]=s&255;live.set(++id,{p,n,v:s&255});keys.push(id);}catch(e){assert.match(e.message,/exhausted/);}}
  else if(op<8){const j=rand(keys.length),key=keys[j];keys[j]=keys[keys.length-1];keys.pop();const v=live.get(key);if(v){h.free(v.p);live.delete(key);}}
  else{const key=keys[rand(keys.length)],v=live.get(key);if(v){const n=size();try{const p=h.reallocate(v.p,n);if(verify)assert.equal(bytes[p],v.v,'realloc lost data');bytes[p]=v.v;v.p=p;v.n=n;}catch(e){assert.match(e.message,/exhausted/);}}}
 }
 const ms=performance.now()-t0;
 if(verify){check(h,live);for(const v of live.values())assert.equal(bytes[v.p],v.v);for(const v of live.values())h.free(v.p);
  assert.deepEqual(h.ranges(),[{address:start,size:ARENA},{address:extra.start,size:extra.end-extra.start}]);assert.equal(h.stats().reservedBytes,0);}
 return {ms,freeRanges:h.stats().freeRanges};
}
const now=run(createGuestHeap,200000,true);
console.log(`new heap: 200k mixed operations on a fragmented heap in ${now.ms.toFixed(0)} ms (${(now.ms*1000/200000).toFixed(2)} us/op), ${now.freeRanges} free ranges`);
assert.ok(now.ms<4000,'the heap must stay fast when fragmented');
if(process.argv[2]){const {createGuestHeap:old}=await import(new URL(process.argv[2],'file://'+process.cwd()+'/').href);seed=12345;
 const was=run(old,200000,false);console.log(`old heap: same work in ${was.ms.toFixed(0)} ms (${(was.ms*1000/200000).toFixed(2)} us/op): ${(was.ms/now.ms).toFixed(1)}x slower`);}
console.log('PASS: heap at server scale: tiling, coalescing, realloc data, fast when fragmented');
