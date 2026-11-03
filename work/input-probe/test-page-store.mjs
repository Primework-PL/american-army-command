// Browser page store (page-store.mjs) on in-memory stand-ins for FileSystemSyncAccessHandle, the page cache with a
// store, and the parallel download helper (page-prefetch.mjs) with a real worker thread against a local range server.
import assert from 'node:assert/strict';import {Worker} from 'node:worker_threads';
import {createPageStore} from './page-store.mjs';import {createPageCache} from './paged-files.mjs';import {createPrefetchShared,createPrefetchClient} from './page-prefetch.mjs';
const memHandle=(limit=Infinity)=>{let buf=new Uint8Array(0);return {
 getSize:()=>buf.length,read:(out,{at})=>{const n=Math.max(0,Math.min(out.length,buf.length-at));out.set(buf.subarray(at,at+n));return n;},
 write:(src,{at})=>{if(at+src.length>limit){const e=new Error('quota');e.name='QuotaExceededError';throw e;}if(at+src.length>buf.length){const b=new Uint8Array(at+src.length);b.set(buf);buf=b;}buf.set(src,at);return src.length;},
 truncate:n=>{buf=buf.slice(0,n);},flush:()=>{},close:()=>{}};};
const P=1000,sizes={a:3500,b:2000};const src={a:Uint8Array.from({length:3500},(_,i)=>i&255),b:Uint8Array.from({length:2000},(_,i)=>(i*3)&255)};
const page=(f,i)=>src[f].subarray(i*P,Math.min(src[f].length,(i+1)*P));
// Persist and reopen; pages survive, the last short page keeps its length.
const h={data:memHandle(),index:memHandle()};let s=createPageStore(h,{pageSize:P,maxBytes:10*P,sizes});
assert.equal(s.put('a',0,page('a',0)),true);assert.equal(s.put('a',3,page('a',3)),true);assert.equal(s.put('x',0,new Uint8Array(5)),false);// not in files.json
assert.equal(s.earlier('a',0),false);s.flush();
s=createPageStore(h,{pageSize:P,maxBytes:10*P,sizes});assert.deepEqual(s.get('a',0),page('a',0));assert.deepEqual(s.get('a',3),page('a',3));assert.equal(s.get('a',1),null);assert.equal(s.earlier('a',0),true);
// A different size in files.json drops the file's pages.
s=createPageStore(h,{pageSize:P,maxBytes:10*P,sizes:{...sizes,a:4000}});assert.equal(s.get('a',0),null);assert.equal(s.stats().pages,0);
// ETag change drops the file.
s=createPageStore(h,{pageSize:P,maxBytes:10*P,sizes});s.put('b',0,page('b',0));s.etag('b','"1"');s.put('b',1,page('b',1));assert.equal(s.etag('b','"1"'),0);assert.equal(s.etag('b','"2"'),2);assert.equal(s.has('b',0),false);
// Full store evicts least recently used pages (and saves the index first).
s=createPageStore({data:memHandle(),index:memHandle()},{pageSize:P,maxBytes:2*P,sizes});s.put('a',0,page('a',0));s.put('a',1,page('a',1));s.get('a',0);s.put('a',2,page('a',2));
assert.equal(s.stats().pages<=2,true);assert.equal(s.has('a',2),true);
// Quota error: write refused, store keeps working with what it has.
s=createPageStore({data:memHandle(2*P),index:memHandle()},{pageSize:P,maxBytes:10*P,sizes});assert.equal(s.put('a',0,page('a',0)),true);assert.equal(s.put('a',1,page('a',1)),true);assert.equal(s.put('a',2,page('a',2)),false);
assert.equal(s.put('a',2,page('a',2)),true);assert.deepEqual(s.get('a',2),page('a',2));assert.equal(s.stats().maxBytes,2*P);
// Corrupt index -> empty store.
const bad={data:memHandle(),index:memHandle()};bad.index.write(new TextEncoder().encode('{nope'),{at:0});assert.equal(createPageStore(bad,{pageSize:P,sizes}).stats().pages,0);
// Page cache with a store: second cache (next start) reads from the store, no network.
const hs={data:memHandle(),index:memHandle()};let calls=0;const fetchRange=(p,a,b)=>{calls++;return src[p].slice(a,b);};
const st1=createPageStore(hs,{pageSize:P,sizes});let c=createPageCache({pageSize:P,limitBytes:2*P,fetchRange,store:st1});
assert.deepEqual(c.file('a',3500).subarray(0,3500),src.a);assert.equal(calls,1);st1.close();
const st2=createPageStore(hs,{pageSize:P,sizes});c=createPageCache({pageSize:P,limitBytes:4*P,fetchRange,store:st2});
assert.deepEqual(c.file('a',3500).subarray(100,3400),src.a.subarray(100,3400));assert.equal(calls,1);assert.equal(c.stats().storeBytes,3500);
// Download helper: worker thread fetching from a local range server; the engine side waits for pages on the way.
const big=Uint8Array.from({length:40*P+123},(_,i)=>(i*13+7)&255);
// The range server runs in its own thread: this thread blocks in Atomics.wait like the engine worker does.
const srv=new Worker(`import http from 'node:http';import {parentPort,workerData} from 'node:worker_threads';const big=new Uint8Array(workerData);
 const server=http.createServer((req,res)=>{const m=/bytes=(\\d+)-(\\d+)/.exec(req.headers.range||'');const a=+m[1],b=+m[2]+1;setTimeout(()=>{res.writeHead(206,{'Content-Length':b-a,ETag:'"v1"'});res.end(Buffer.from(big.subarray(a,b)));},5);});
 server.listen(0,'127.0.0.1',()=>parentPort.postMessage(server.address().port));`,{eval:true,workerData:big});
const base='http://127.0.0.1:'+await new Promise(r=>srv.once('message',r))+'/';
const list=Array.from({length:41},(_,i)=>({path:'big',page:i,size:big.length}));
const shared=createPrefetchShared(list,{slots:8,pageSize:P});
const w=new Worker(`import {runFetcher} from ${JSON.stringify(new URL('./page-prefetch.mjs',import.meta.url).href)};import {parentPort,workerData} from 'node:worker_threads';
 const {shared,base}=workerData;await runFetcher(shared,{parallel:3,runPages:4,fetchRange:async(p,a,b)=>{const r=await fetch(base+p,{headers:{Range:'bytes='+a+'-'+(b-1)}});return {bytes:new Uint8Array(await r.arrayBuffer()),etag:r.headers.get('ETag')};}});parentPort.postMessage('done');`,{eval:true,workerData:{shared,base}});
const done=new Promise(r=>w.on('message',r));
const prefetch=createPrefetchClient(shared);let direct=0;
c=createPageCache({pageSize:P,limitBytes:4*P,prefetch,fetchRange:(p,a,b)=>{direct++;return big.slice(a,b);}});const f=c.file('big',big.length);
for(let i=0;i<41;i+=3)assert.deepEqual(f.subarray(i*P+10,Math.min(big.length,i*P+P+50)),big.subarray(i*P+10,Math.min(big.length,i*P+P+50)));
const idle=setInterval(()=>c.take(),5);await done;clearInterval(idle);c.take();await w.terminate();await srv.terminate();const ps=c.stats();
assert.equal(ps.prefetched+direct>0,true);assert.equal(ps.cachedBytes<=4*P+P,true);
console.log('page-store ok; helper delivered',ps.prefetched,'pages, engine fetched',direct,'runs itself, waited',ps.prefetchWaits,'times');
