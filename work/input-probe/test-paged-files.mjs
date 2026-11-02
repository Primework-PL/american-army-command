import assert from 'node:assert/strict';import {createPageCache} from './paged-files.mjs';
const src=Uint8Array.from({length:10000},(_,i)=>(i*7)&255);const calls=[];
const cache=createPageCache({pageSize:1000,limitBytes:3000,fetchRange:(p,s,e)=>{calls.push([s,e]);return src.slice(s,e);}});
const f=cache.file('a',src.length);
assert.deepEqual(f.subarray(10,20),src.slice(10,20));assert.deepEqual(calls,[[0,1000]]);
assert.deepEqual(f.subarray(500,2600),src.slice(500,2600));assert.deepEqual(calls.at(-1),[1000,3000]);// one request for two missing pages
assert.deepEqual(f.subarray(9990,20000),src.slice(9990));assert.equal(cache.stats().cachedBytes<=3000,true);// tail page, evicts oldest
assert.deepEqual(f.subarray(0,10),src.slice(0,10));assert.equal(f.subarray(5,5).length,0);assert.equal(f.length,10000);
const n=calls.length;f.subarray(0,10);assert.equal(calls.length,n);// cached
console.log('paged-files ok',cache.stats());
