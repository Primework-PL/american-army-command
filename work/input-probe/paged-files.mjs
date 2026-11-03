// Game files read in pages instead of whole. A map touches ~2 GB of packages (textures, sounds, meshes), but the engine
// copies what it uses into guest memory, so keeping every package whole in the worker doubled the memory and made
// Safari reload the page. A PagedFile looks like the Uint8Array the file code expects (length, subarray) and fetches
// only the byte ranges read, through one shared page cache with a size limit (least recently used pages go first).
// Where a page comes from, in order: the memory cache; the browser store (page-store.mjs, kept between starts);
// the parallel download helper (page-prefetch.mjs: pages already on the way are waited for); a range request.
// seed: pages fetched ahead as Map 'path#index' -> Uint8Array; used: every page the engine asked for, in first-use
// order, to build a preload list ('path#index' strings).
// store: {get(path,page)->Uint8Array|null, put(path,page,bytes), etag?(path,tag)}; prefetch: createPrefetchClient().
// fetchRange may return {bytes, etag} instead of bytes. onActivity(stats) is called after pages arrive.
export function createPageCache({fetchRange,pageSize=1<<20,limitBytes=256<<20,seed=null,store=null,prefetch=null,waitMs=60000,onActivity=null}={}){
 const pages=new Map();let bytes=0;const stats={requests:0,fetchedBytes:0,hits:0,evictedBytes:0,seeded:0,storeHits:0,storeBytes:0,prefetched:0,prefetchWaits:0,prefetchWaitMs:0};const used=new Set();
 if(seed)for(const [k,v] of seed){pages.set(k,v);bytes+=v.length;stats.seeded++;}
 const touch=(key,data)=>{pages.delete(key);pages.set(key,data);};
 const keep=(key,data)=>{if(pages.has(key))bytes-=pages.get(key).length;pages.set(key,data);bytes+=data.length;
  for(const [k,v] of pages){if(bytes<=limitBytes)break;if(k===key)continue;pages.delete(k);bytes-=v.length;stats.evictedBytes+=v.length;}};
 // Delivered pages of the download helper: into the browser store, or (no store) into the memory cache.
 const take=()=>prefetch&&prefetch.drain((path,page,view)=>{stats.prefetched++;if(store&&store.put(path,page,view))return;keep(path+'#'+page,view.slice());});
 // A page from the memory cache or the store (then also kept in memory); undefined when neither has it.
 const local=(path,i,key)=>{const hit=pages.get(key);if(hit){stats.hits++;touch(key,hit);return hit;}
  if(store){const d=store.get(path,i);if(d){stats.storeHits++;if(!store.earlier||store.earlier(path,i))stats.storeBytes+=d.length;keep(key,d);onActivity?.(stats);return d;}}};
 const pending=(path,i)=>prefetch?prefetch.status(path,i)==='pending':false;
 function file(path,length){
  const key=i=>path+'#'+i;
  const network=(i,j)=>{const start=i*pageSize,end=Math.min(length,(j+1)*pageSize);let got=fetchRange(path,start,end);stats.requests++;
   if(got&&!(got instanceof Uint8Array)){if(got.etag&&store?.etag)store.etag(path,got.etag);got=got.bytes;}
   stats.fetchedBytes+=got.length;if(got.length!==end-start)throw new Error('Short range read '+path+' '+start+'-'+end+': '+got.length);
   for(let k=i;k<=j;k++){const d=got.subarray((k-i)*pageSize,Math.min(got.length,(k-i+1)*pageSize));if(store)store.put(path,k,d);keep(key(k),d);}};
  // Make pages first..last present; each run of pages nobody has yet is fetched with one range request.
  const ensure=(first,last)=>{for(let k=first;k<=last;k++){used.add(key(k));prefetch?.note(path,k);}
   if(take())onActivity?.(stats);
   let i=first;while(i<=last){if(local(path,i,key(i))){i++;continue;}
    if(pending(path,i)){const t0=performance.now();stats.prefetchWaits++;
     while(!pages.has(key(i))&&!store?.has(path,i)&&pending(path,i)&&performance.now()-t0<waitMs){prefetch.wait(50);take();onActivity?.(stats);}
     stats.prefetchWaitMs+=performance.now()-t0;if(local(path,i,key(i))){i++;continue;}}
    let j=i;while(j+1<=last&&!pages.has(key(j+1))&&!store?.has(path,j+1)&&!pending(path,j+1))j++;
    network(i,j);onActivity?.(stats);i=j+1;}};
  return {length,paged:true,
   subarray(start=0,end=length){start=Math.max(0,Math.min(start,length));end=Math.max(start,Math.min(end,length));if(end===start)return new Uint8Array(0);
    const first=Math.floor(start/pageSize),last=Math.floor((end-1)/pageSize);ensure(first,last);
    const page=i=>pages.get(key(i))||local(path,i,key(i));
    if(first===last)return page(first).subarray(start-first*pageSize,end-first*pageSize);
    const out=new Uint8Array(end-start);for(let i=first;i<=last;i++){const p=page(i),s=Math.max(start,i*pageSize),e=Math.min(end,(i+1)*pageSize);out.set(p.subarray(s-i*pageSize,e-i*pageSize),s-start);}return out;}};
 }
 return {file,pageSize,used:()=>[...used],take,stats:()=>({...stats,cachedBytes:bytes,pages:pages.size,used:used.size,store:store?.stats?.()||null,prefetch:prefetch?.stats?.()||null})};
}
