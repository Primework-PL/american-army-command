// Bounded 16-byte-aligned guest heap. Released ranges are coalesced and reused.

// Address -> (requested bytes, reserved bytes) table with open addressing on typed arrays. The game keeps ~750k
// live blocks and allocates/frees ~20k per second; a JS Map of that size with steady delete/insert churn rehashes
// on almost every insert in V8 (measured ~60 us per allocation in Chrome), which capped the menu at 3 fps.
class AddressTable{
 constructor(capacity=1<<16){this._init(capacity);}
 _init(capacity){this.cap=capacity;this.mask=capacity-1;this.keys=new Int32Array(capacity);this.req=new Int32Array(capacity);this.res=new Int32Array(capacity);this.count=0;this.tombs=0;}
 _slot(address){const k=address/16|0;let i=Math.imul(k,0x9e3779b1)>>>0&this.mask;while(true){const v=this.keys[i];if(v===k||v===0)return i;i=(i+1)&this.mask;}}
 _find(address){const k=address/16|0;let i=Math.imul(k,0x9e3779b1)>>>0&this.mask;while(true){const v=this.keys[i];if(v===k)return i;if(v===0)return -1;i=(i+1)&this.mask;}}
 get size(){return this.count;}
 has(address){return address%16===0&&address>0&&this._find(address)>=0;}
 get(address){if(address%16||address<=0)return undefined;const i=this._find(address);return i<0?undefined:this.req[i];}
 reserved(address){const i=this._find(address);return i<0?undefined:this.res[i];}
 set(address,requested,reserved){if((this.count+this.tombs+1)*4>=this.cap*3)this._rehash(this.count*2>=this.cap?this.cap*2:this.cap);
  const k=address/16|0;let i=Math.imul(k,0x9e3779b1)>>>0&this.mask,tomb=-1;
  while(true){const v=this.keys[i];if(v===k)break;if(v===0){if(tomb>=0){i=tomb;this.tombs--;}this.count++;break;}if(v===-1&&tomb<0)tomb=i;i=(i+1)&this.mask;}
  this.keys[i]=k;this.req[i]=requested;this.res[i]=reserved;return this;}
 delete(address){const i=this._find(address);if(i<0)return false;this.keys[i]=-1;this.count--;this.tombs++;return true;}
 _rehash(capacity){const {keys,req,res,cap}=this;this._init(capacity);for(let i=0;i<cap;i++){const k=keys[i];if(k>0)this.set(k*16,req[i],res[i]);}}
}
export function createGuestHeap({start,end,maxAllocation=0x4000000,memory,extraRanges=[]}) {
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||start%16||end%16)throw Error('Invalid guest heap range');
 const arenas=[{start,end},...extraRanges.map(r=>({...r}))].sort((a,b)=>a.start-b.start);
 for(let i=0;i<arenas.length;i++){const r=arenas[i];if(!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.start%16||r.end%16||(i&&arenas[i-1].end>r.start))throw Error('Invalid guest heap arenas');}
 const capacity=arenas.reduce((n,r)=>n+r.end-r.start,0),backingEnd=Math.max(...arenas.map(r=>r.end));
 const allocations=new AddressTable(),freeRanges=arenas.map(r=>({address:r.start,size:r.end-r.start}));
 const blocks={get:a=>allocations.reserved(a)};
 let liveBytes=0,reservedBytes=0,peakReservedBytes=0,reusedAllocations=0,highWater=start,reallocMoves=0,reallocCopiedBytes=0;
 const align=n=>Math.ceil(Math.max(n,1)/16)*16;
 const validate=n=>{if(!Number.isSafeInteger(n)||n<0||n>maxAllocation)throw Error('Guest allocation size out of bounds: '+n);};
 // freeRanges stays sorted by address: binary search keeps release/realloc O(log n) on a fragmented heap
 // (a linear scan here was most of the frame time in the original menu).
 function lowerBound(address){let lo=0,hi=freeRanges.length;while(lo<hi){const mid=(lo+hi)>>1;if(freeRanges[mid].address<address)lo=mid+1;else hi=mid;}return lo;}
 function release(address,size){
  let i=lowerBound(address);
  freeRanges.splice(i,0,{address,size});
  if(i>0&&freeRanges[i-1].address+freeRanges[i-1].size===address){freeRanges[i-1].size+=size;freeRanges.splice(i,1);i--;}
  if(i+1<freeRanges.length&&freeRanges[i].address+freeRanges[i].size===freeRanges[i+1].address){freeRanges[i].size+=freeRanges[i+1].size;freeRanges.splice(i+1,1);}
 }
 function allocate(n,reserve=0){
  validate(n);const size=align(Math.max(n,reserve)),i=freeRanges.findIndex(r=>r.size>=size);
  if(i<0)throw Error('Guest allocator exhausted '+JSON.stringify({size:n,liveBytes,reservedBytes,freeBytes:capacity-reservedBytes}));
  const range=freeRanges[i],address=range.address;range.address+=size;range.size-=size;if(!range.size)freeRanges.splice(i,1);
  if(address<highWater)reusedAllocations++;highWater=Math.max(highWater,address+size);
  allocations.set(address,n,size);liveBytes+=n;reservedBytes+=size;peakReservedBytes=Math.max(peakReservedBytes,reservedBytes);return address;
 }
 function free(address){
  if(!address)return;
  if(!allocations.has(address))throw Error('Unknown free pointer');
  const size=blocks.get(address);liveBytes-=allocations.get(address);reservedBytes-=size;allocations.delete(address);release(address,size);
 }
 let reallocCalls=0,reallocNullCalls=0,reallocFreeCalls=0;
 function reallocate(address,n){
  reallocCalls++;if(!address)reallocNullCalls++;else if(!n)reallocFreeCalls++;
  validate(n);if(address&&!allocations.has(address))throw Error('Unknown realloc pointer');
  if(!n){free(address);return 0;}if(!address)return allocate(n);
  const old=allocations.get(address),size=blocks.get(address),nextSize=align(n);
  if(nextSize<=size){allocations.set(address,n,nextSize);liveBytes+=n-old;reservedBytes+=nextSize-size;if(nextSize<size)release(address+nextSize,size-nextSize);return address;}
  const j=lowerBound(address+size),i=j<freeRanges.length&&freeRanges[j].address===address+size?j:-1,extra=nextSize-size;
  if(i>=0&&freeRanges[i].size>=extra){const range=freeRanges[i];range.address+=extra;range.size-=extra;if(!range.size)freeRanges.splice(i,1);allocations.set(address,n,nextSize);liveBytes+=n-old;reservedBytes+=extra;peakReservedBytes=Math.max(peakReservedBytes,reservedBytes);highWater=Math.max(highWater,address+nextSize);return address;}
  // Validate the backing view before mutating the heap; failure leaves old data live.
  const bytes=memory();if(!(bytes instanceof Uint8Array)||bytes.length<backingEnd)throw Error('Guest heap backing memory out of bounds');
  // A moved block keeps growth room (x1.5, at most 16 MB extra): arrays that grow a little at a time then extend in
  // place instead of being copied again on every step. Falls back to the exact size when the heap is tight.
  const reserve=Math.min(n+Math.floor(n/2),n+0x1000000);let next;try{next=allocate(n,reserve);}catch{next=allocate(n);}
  reallocMoves++;reallocCopiedBytes+=Math.min(old,n);bytes.copyWithin(next,address,address+Math.min(old,n));free(address);return next;
 }
 return {allocate,reallocate,free,allocations,blockSize:address=>blocks.get(address),stats:()=>({start,end,capacity,arenas:arenas.map(r=>({...r})),liveBytes,reservedBytes,peakReservedBytes,freeBytes:capacity-reservedBytes,freeRanges:freeRanges.length,reusedAllocations,highWater,liveAllocations:allocations.size,reallocMoves,reallocCopiedBytes,reallocCalls,reallocNullCalls,reallocFreeCalls}),ranges:()=>freeRanges.map(r=>({...r}))};
}
