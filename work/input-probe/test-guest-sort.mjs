import assert from 'node:assert/strict';
import {sortGuestRecords} from './guest-sort.mjs';
const memory=new Uint8Array(512).fill(0xa5),v=new DataView(memory.buffer),base=64,size=12;
const keys=[9,-4,3,3,0,2147483647,-2147483648];
keys.forEach((key,i)=>{v.setInt32(base+i*size,key,true);v.setUint32(base+i*size+4,i,true);v.setUint32(base+i*size+8,0x10203040+i,true);});
const result=sortGuestRecords(memory,base,keys.length,size,(a,b)=>{
 assert.ok((a-base)%size===0&&(b-base)%size===0&&a>=base&&b>=base&&a<base+keys.length*size&&b<base+keys.length*size);
 return Math.sign(v.getInt32(a,true)-v.getInt32(b,true));
});
assert.ok(result.comparisons>0);
const sorted=[];for(let i=0;i<keys.length;i++){const p=base+i*size,id=v.getUint32(p+4,true);sorted.push(v.getInt32(p,true));assert.equal(keys[id],v.getInt32(p,true));assert.equal(v.getUint32(p+8,true),0x10203040+id);}
assert.deepEqual(sorted,[-2147483648,-4,0,3,3,9,2147483647]);
assert.ok(memory.slice(0,base).every(x=>x===0xa5));assert.ok(memory.slice(base+keys.length*size).every(x=>x===0xa5));
const fail=()=>{throw Error('must not compare')};
assert.equal(sortGuestRecords(memory,0,0,size,fail).comparisons,0);
assert.equal(sortGuestRecords(memory,base,1,size,fail).comparisons,0);
const before=memory.slice();assert.throws(()=>sortGuestRecords(memory,base,keys.length,size,()=>{throw Error('guest failure')}),/guest failure/);assert.deepEqual(memory,before);
for(const args of [[500,2,12],[base,-1,12],[base,2,0],[base,1048577,1],[base,100,1048576]])assert.throws(()=>sortGuestRecords(memory,...args,fail),RangeError);
console.log('Guest qsort: signed order, whole records, guest pointers, empty/single, guards and callback failure PASS');
