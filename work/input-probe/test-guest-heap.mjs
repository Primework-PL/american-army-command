import assert from 'node:assert/strict';
import {createGuestHeap} from './guest-heap.mjs';
const bytes=new Uint8Array(2048),h=createGuestHeap({start:256,end:1280,maxAllocation:1024,memory:()=>bytes});
const a=h.allocate(31),b=h.allocate(64),c=h.allocate(31);assert.equal(a%16,0);bytes.fill(0x72,a,a+31);bytes.fill(0x51,c,c+31);
h.free(b);assert.equal(h.reallocate(a,80),a);assert.deepEqual([...bytes.slice(a,a+31)],Array(31).fill(0x72));
const moved=h.reallocate(a,160);assert.notEqual(moved,a);assert.deepEqual([...bytes.slice(moved,moved+31)],Array(31).fill(0x72));assert.deepEqual([...bytes.slice(c,c+31)],Array(31).fill(0x51));
assert.equal(h.reallocate(moved,17),moved);h.free(moved);h.free(c);assert.deepEqual(h.ranges(),[{address:256,size:1024}]);
const full=h.allocate(1024);bytes[full]=99;assert.throws(()=>h.allocate(1),/exhausted/);assert.throws(()=>h.reallocate(full,1025),/size/);assert.equal(bytes[full],99);h.free(full);assert.throws(()=>h.free(full),/Unknown/);
const x=h.allocate(64),y=h.allocate(960);bytes[x]=23;assert.throws(()=>h.reallocate(x,80),/exhausted/);assert.equal(h.allocations.get(x),64);assert.equal(bytes[x],23);h.free(y);assert.equal(h.reallocate(x,0),0);h.free(0);
const zero=h.allocate(0);assert.ok(zero);assert.equal(h.allocations.get(zero),0);h.free(zero);assert.equal(h.reallocate(0,0),0);
// Deterministic allocation/reallocation churn validates contents, bounds and disjoint ranges.
let seed=7;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};const live=[];
for(let step=0;step<1500;step++){
 const op=rand(3);
 if(op===0||!live.length){const n=rand(80)+1;try{const p=h.allocate(n),value=rand(255);bytes.fill(value,p,p+n);live.push({p,n,value});}catch(e){assert.match(e.message,/exhausted/);}}
 else{const i=rand(live.length),v=live[i];if(op===1){h.free(v.p);live.splice(i,1);}else{const n=rand(120)+1;try{const p=h.reallocate(v.p,n);assert.deepEqual([...bytes.slice(p,p+Math.min(v.n,n))],Array(Math.min(v.n,n)).fill(v.value));bytes.fill(v.value,p,p+n);v.p=p;v.n=n;}catch(e){assert.match(e.message,/exhausted/);}}}
 for(const v of live){assert.ok(v.p>=256&&v.p+v.n<=1280);assert.deepEqual([...bytes.slice(v.p,v.p+v.n)],Array(v.n).fill(v.value));}
 const ranges=[...h.ranges().map(r=>[r.address,r.address+r.size]),...live.map(v=>[v.p,v.p+Math.ceil(v.n/16)*16])].sort((a,b)=>a[0]-b[0]);assert.equal(ranges[0][0],256);assert.equal(ranges.at(-1)[1],1280);for(let i=1;i<ranges.length;i++)assert.equal(ranges[i-1][1],ranges[i][0]);
}
for(const v of live)h.free(v.p);assert.equal(h.stats().reservedBytes,0);assert.deepEqual(h.ranges(),[{address:256,size:1024}]);assert.ok(h.stats().reusedAllocations>0);
console.log('PASS: heap reuse/coalescing, alignment, realloc preservation, atomic exhaustion, zero sizes and deterministic churn');
