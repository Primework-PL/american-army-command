// Game files read in pages instead of whole. A map touches ~2 GB of packages (textures, sounds, meshes), but the engine
// copies what it uses into guest memory, so keeping every package whole in the worker doubled the memory and made
// Safari reload the page. A PagedFile looks like the Uint8Array the file code expects (length, subarray) and fetches
// only the byte ranges read, through one shared page cache with a size limit (least recently used pages go first).
// seed: pages fetched ahead (in parallel, from a preload list) as Map 'path#index' -> Uint8Array; used: every page the
// engine asked for, in first-use order, to build such a list ('path#index' strings).
export function createPageCache({fetchRange,pageSize=1<<20,limitBytes=256<<20,seed=null}={}){
 const pages=new Map();let bytes=0;const stats={requests:0,fetchedBytes:0,hits:0,evictedBytes:0,seeded:0};const used=new Set();
 if(seed)for(const [k,v] of seed){pages.set(k,v);bytes+=v.length;stats.seeded++;}
 const touch=(key,data)=>{pages.delete(key);pages.set(key,data);};
 const store=(key,data)=>{if(pages.has(key))bytes-=pages.get(key).length;pages.set(key,data);bytes+=data.length;
  for(const [k,v] of pages){if(bytes<=limitBytes)break;if(k===key)continue;pages.delete(k);bytes-=v.length;stats.evictedBytes+=v.length;}};
 function file(path,length){
  const key=i=>path+'#'+i;
  // Make pages first..last present, fetching each run of missing pages with one range request.
  const ensure=(first,last)=>{for(let k=first;k<=last;k++)used.add(key(k));let i=first;while(i<=last){if(pages.has(key(i))){stats.hits++;touch(key(i),pages.get(key(i)));i++;continue;}
    let j=i;while(j+1<=last&&!pages.has(key(j+1)))j++;
    const start=i*pageSize,end=Math.min(length,(j+1)*pageSize);const data=fetchRange(path,start,end);stats.requests++;stats.fetchedBytes+=data.length;
    if(data.length!==end-start)throw new Error('Short range read '+path+' '+start+'-'+end+': '+data.length);
    for(let k=i;k<=j;k++)store(key(k),data.subarray((k-i)*pageSize,Math.min(data.length,(k-i+1)*pageSize)));i=j+1;}};
  return {length,paged:true,
   subarray(start=0,end=length){start=Math.max(0,Math.min(start,length));end=Math.max(start,Math.min(end,length));if(end===start)return new Uint8Array(0);
    const first=Math.floor(start/pageSize),last=Math.floor((end-1)/pageSize);ensure(first,last);
    if(first===last)return pages.get(key(first)).subarray(start-first*pageSize,end-first*pageSize);
    const out=new Uint8Array(end-start);for(let i=first;i<=last;i++){const p=pages.get(key(i)),s=Math.max(start,i*pageSize),e=Math.min(end,(i+1)*pageSize);out.set(p.subarray(s-i*pageSize,e-i*pageSize),s-start);}return out;}};
 }
 return {file,pageSize,used:()=>[...used],stats:()=>({...stats,cachedBytes:bytes,pages:pages.size,used:used.size})};
}
