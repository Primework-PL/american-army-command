// Bounded 16-byte-aligned guest heap. Released ranges are coalesced and reused.
//
// 8 Nov 2026 (Coop server lag): the free list was one address-sorted JS array. allocate() scanned it from the start for
// the first range that fits (findIndex) and release() inserted into the middle of it (splice), both O(free ranges).
// On a long-running dedicated server the heap fragments into tens of thousands of ranges, and with ~20k allocations a
// second these two functions took ~28 % of the server's CPU and 60 % of the 3.7 s stall when the Coop vehicles spawn.
// Now every operation is O(1) apart from a short bounded scan: free blocks live in open-addressing tables keyed by
// their start (size + bin links) and by their end (start), so a release finds both neighbours to merge with directly;
// free blocks are kept in segregated bins (exact 16-byte steps up to 4 KB, then 8 classes per power of two) with a
// bitmap of non-empty bins, so allocate() takes an exact fit or the head of the next larger non-empty bin.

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

// Integer key (>= 0) -> nv int32 values, open addressing with tombstones. Keys are stored +1 (0 = empty, -1 = deleted).
// Slot indices are only valid until the next insert (an insert may rehash).
class IntTable{
 constructor(nv,capacity=1<<12){this.nv=nv;this._init(capacity);}
 _init(capacity){this.cap=capacity;this.mask=capacity-1;this.shift=32-Math.log2(capacity);this.keys=new Int32Array(capacity);this.vals=new Int32Array(capacity*this.nv);this.count=0;this.tombs=0;}
 find(key){const k=key+1;let i=Math.imul(k,0x9e3779b1)>>>this.shift;while(true){const v=this.keys[i];if(v===k)return i;if(v===0)return -1;i=(i+1)&this.mask;}}
 insert(key){
  if((this.count+this.tombs+1)*4>=this.cap*3)this._rehash(this.count*2>=this.cap?this.cap*2:this.cap);
  const k=key+1;let i=Math.imul(k,0x9e3779b1)>>>this.shift,tomb=-1;
  while(true){const v=this.keys[i];if(v===k)return i;if(v===0){if(tomb>=0){i=tomb;this.tombs--;}this.count++;this.keys[i]=k;return i;}if(v===-1&&tomb<0)tomb=i;i=(i+1)&this.mask;}
 }
 remove(i){this.keys[i]=-1;this.count--;this.tombs++;}
 _rehash(capacity){const {keys,vals,cap,nv}=this;this._init(capacity);
  for(let i=0;i<cap;i++){const k=keys[i];if(k>0){const j=this.insert(k-1);for(let c=0;c<nv;c++)this.vals[j*nv+c]=vals[i*nv+c];}}}
 *keysIter(){for(let i=0;i<this.cap;i++)if(this.keys[i]>0)yield this.keys[i]-1;}
}

const SMALL=256,BINS=512;   // sizes in 16-byte units: bins 1..256 exact (16 B .. 4 KB), above 8 classes per power of two
const binOf=u=>{if(u<=SMALL)return u;const k=31-Math.clz32(u);return SMALL+1+(k-8)*8+((u>>>(k-3))&7);};

export function createGuestHeap({start,end,maxAllocation=0x4000000,memory,extraRanges=[]}) {
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||start%16||end%16)throw Error('Invalid guest heap range');
 const arenas=[{start,end},...extraRanges.map(r=>({...r}))].sort((a,b)=>a.start-b.start);
 for(let i=0;i<arenas.length;i++){const r=arenas[i];if(!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.start%16||r.end%16||(i&&arenas[i-1].end>r.start))throw Error('Invalid guest heap arenas');}
 const capacity=arenas.reduce((n,r)=>n+r.end-r.start,0),backingEnd=Math.max(...arenas.map(r=>r.end));
 const allocations=new AddressTable();
 const blocks={get:a=>allocations.reserved(a)};
 let liveBytes=0,reservedBytes=0,peakReservedBytes=0,reusedAllocations=0,highWater=start,reallocMoves=0,reallocCopiedBytes=0;
 const align=n=>Math.ceil(Math.max(n,1)/16)*16;
 const validate=n=>{if(!Number.isSafeInteger(n)||n<0||n>maxAllocation)throw Error('Guest allocation size out of bounds: '+n);};

 // ---- free blocks, in 16-byte units: byStart start -> [size, prev in bin, next in bin]; byEnd end -> [start] ----
 const byStart=new IntTable(3),byEnd=new IntTable(1),heads=new Int32Array(BINS).fill(-1),bitmap=new Uint32Array(BINS/32);
 function binPush(b,a){const S=byStart,i=S.find(a),h=heads[b];S.vals[i*3+1]=-1;S.vals[i*3+2]=h;if(h>=0){const j=S.find(h);S.vals[j*3+1]=a;}heads[b]=a;bitmap[b>>>5]|=1<<(b&31);}
 function binUnlink(b,a,i){const S=byStart,p=S.vals[i*3+1],n=S.vals[i*3+2];
  if(p>=0){const j=S.find(p);S.vals[j*3+2]=n;}else heads[b]=n;
  if(n>=0){const j=S.find(n);S.vals[j*3+1]=p;}
  if(heads[b]<0)bitmap[b>>>5]&=~(1<<(b&31));}
 function addFree(a,u){const i=byStart.insert(a);byStart.vals[i*3]=u;const e=byEnd.insert(a+u);byEnd.vals[e]=a;binPush(binOf(u),a);}
 function removeFree(a){const i=byStart.find(a),u=byStart.vals[i*3];binUnlink(binOf(u),a,i);byStart.remove(i);byEnd.remove(byEnd.find(a+u));return u;}
 function nextBin(from){
  if(from>=BINS)return -1;let w=from>>>5,bits=bitmap[w]&(~0<<(from&31));
  while(true){if(bits)return (w<<5)+(31-Math.clz32(bits&-bits));if(++w>=bitmap.length)return -1;bits=bitmap[w];}
 }
 // a free block of at least u units (removed from the free structures, the rest given back), or -1
 function take(u){
  const b=binOf(u);let a=-1;
  if(b<=SMALL){if(heads[b]>=0)a=heads[b];}
  else{let x=heads[b],c=0;while(x>=0&&c<32){const i=byStart.find(x);if(byStart.vals[i*3]>=u){a=x;break;}x=byStart.vals[i*3+2];c++;}}
  if(a<0){const nb=nextBin(b+1);if(nb<0)return -1;a=heads[nb];}
  const total=removeFree(a);if(total>u)addFree(a+u,total-u);return a;
 }
 function release(address,size){
  let a=address/16,u=size/16;const endU=a+u;
  const l=byEnd.find(a);if(l>=0){const ls=byEnd.vals[l];u+=removeFree(ls);a=ls;}
  if(byStart.find(endU)>=0)u+=removeFree(endU);
  addFree(a,u);
 }
 for(const r of arenas)addFree(r.start/16,(r.end-r.start)/16);

 function allocate(n,reserve=0){
  validate(n);const size=align(Math.max(n,reserve)),a=take(size/16);
  if(a<0)throw Error('Guest allocator exhausted '+JSON.stringify({size:n,liveBytes,reservedBytes,freeBytes:capacity-reservedBytes}));
  const address=a*16;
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
  // grow in place when the free block right after this one is big enough
  const endU=(address+size)/16,extra=nextSize-size,i=byStart.find(endU);
  if(i>=0&&byStart.vals[i*3]*16>=extra){const ru=removeFree(endU),eu=extra/16;if(ru>eu)addFree(endU+eu,ru-eu);
   allocations.set(address,n,nextSize);liveBytes+=n-old;reservedBytes+=extra;peakReservedBytes=Math.max(peakReservedBytes,reservedBytes);highWater=Math.max(highWater,address+nextSize);return address;}
  // Validate the backing view before mutating the heap; failure leaves old data live.
  const bytes=memory();if(!(bytes instanceof Uint8Array)||bytes.length<backingEnd)throw Error('Guest heap backing memory out of bounds');
  // A moved block keeps growth room (x1.5, at most 16 MB extra): arrays that grow a little at a time then extend in
  // place instead of being copied again on every step. Falls back to the exact size when the heap is tight.
  const reserve=Math.min(n+Math.floor(n/2),n+0x1000000);let next;try{next=allocate(n,reserve);}catch{next=allocate(n);}
  reallocMoves++;reallocCopiedBytes+=Math.min(old,n);bytes.copyWithin(next,address,address+Math.min(old,n));free(address);return next;
 }
 const ranges=()=>{const out=[];for(const a of byStart.keysIter())out.push({address:a*16,size:byStart.vals[byStart.find(a)*3]*16});return out.sort((x,y)=>x.address-y.address);};
 return {allocate,reallocate,free,allocations,blockSize:address=>blocks.get(address),stats:()=>({start,end,capacity,arenas:arenas.map(r=>({...r})),liveBytes,reservedBytes,peakReservedBytes,freeBytes:capacity-reservedBytes,freeRanges:byStart.count,reusedAllocations,highWater,liveAllocations:allocations.size,reallocMoves,reallocCopiedBytes,reallocCalls,reallocNullCalls,reallocFreeCalls}),ranges};
}
