// Bounded 16-byte-aligned guest heap. Released ranges are coalesced and reused.
export function createGuestHeap({start,end,maxAllocation=0x4000000,memory,extraRanges=[]}) {
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||start%16||end%16)throw Error('Invalid guest heap range');
 const arenas=[{start,end},...extraRanges.map(r=>({...r}))].sort((a,b)=>a.start-b.start);
 for(let i=0;i<arenas.length;i++){const r=arenas[i];if(!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.start%16||r.end%16||(i&&arenas[i-1].end>r.start))throw Error('Invalid guest heap arenas');}
 const capacity=arenas.reduce((n,r)=>n+r.end-r.start,0),backingEnd=Math.max(...arenas.map(r=>r.end));
 const allocations=new Map(),blocks=new Map(),freeRanges=arenas.map(r=>({address:r.start,size:r.end-r.start}));
 let liveBytes=0,reservedBytes=0,peakReservedBytes=0,reusedAllocations=0,highWater=start;
 const align=n=>Math.ceil(Math.max(n,1)/16)*16;
 const validate=n=>{if(!Number.isSafeInteger(n)||n<0||n>maxAllocation)throw Error('Guest allocation size out of bounds: '+n);};
 function release(address,size){
  let i=0;while(i<freeRanges.length&&freeRanges[i].address<address)i++;
  freeRanges.splice(i,0,{address,size});
  if(i>0&&freeRanges[i-1].address+freeRanges[i-1].size===address){freeRanges[i-1].size+=size;freeRanges.splice(i,1);i--;}
  if(i+1<freeRanges.length&&freeRanges[i].address+freeRanges[i].size===freeRanges[i+1].address){freeRanges[i].size+=freeRanges[i+1].size;freeRanges.splice(i+1,1);}
 }
 function allocate(n){
  validate(n);const size=align(n),i=freeRanges.findIndex(r=>r.size>=size);
  if(i<0)throw Error('Guest allocator exhausted '+JSON.stringify({size:n,liveBytes,reservedBytes,freeBytes:capacity-reservedBytes}));
  const range=freeRanges[i],address=range.address;range.address+=size;range.size-=size;if(!range.size)freeRanges.splice(i,1);
  if(address<highWater)reusedAllocations++;highWater=Math.max(highWater,address+size);
  allocations.set(address,n);blocks.set(address,size);liveBytes+=n;reservedBytes+=size;peakReservedBytes=Math.max(peakReservedBytes,reservedBytes);return address;
 }
 function free(address){
  if(!address)return;
  if(!allocations.has(address))throw Error('Unknown free pointer');
  const size=blocks.get(address);liveBytes-=allocations.get(address);reservedBytes-=size;allocations.delete(address);blocks.delete(address);release(address,size);
 }
 function reallocate(address,n){
  validate(n);if(address&&!allocations.has(address))throw Error('Unknown realloc pointer');
  if(!n){free(address);return 0;}if(!address)return allocate(n);
  const old=allocations.get(address),size=blocks.get(address),nextSize=align(n);
  if(nextSize<=size){allocations.set(address,n);blocks.set(address,nextSize);liveBytes+=n-old;reservedBytes+=nextSize-size;if(nextSize<size)release(address+nextSize,size-nextSize);return address;}
  const i=freeRanges.findIndex(r=>r.address===address+size),extra=nextSize-size;
  if(i>=0&&freeRanges[i].size>=extra){const range=freeRanges[i];range.address+=extra;range.size-=extra;if(!range.size)freeRanges.splice(i,1);allocations.set(address,n);blocks.set(address,nextSize);liveBytes+=n-old;reservedBytes+=extra;peakReservedBytes=Math.max(peakReservedBytes,reservedBytes);highWater=Math.max(highWater,address+nextSize);return address;}
  // Validate the backing view before mutating the heap; failure leaves old data live.
  const bytes=memory();if(!(bytes instanceof Uint8Array)||bytes.length<backingEnd)throw Error('Guest heap backing memory out of bounds');
  const next=allocate(n);bytes.copyWithin(next,address,address+Math.min(old,n));free(address);return next;
 }
 return {allocate,reallocate,free,allocations,stats:()=>({start,end,capacity,arenas:arenas.map(r=>({...r})),liveBytes,reservedBytes,peakReservedBytes,freeBytes:capacity-reservedBytes,freeRanges:freeRanges.length,reusedAllocations,highWater,liveAllocations:allocations.size}),ranges:()=>freeRanges.map(r=>({...r}))};
}
