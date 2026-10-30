import assert from 'node:assert/strict';import{wcstombsAscii}from'./wcstombs.mjs';
const memory=new Uint8Array(128),v=new DataView(memory.buffer);
const source=text=>{memory.fill(0xaa);[...text,'\0'].forEach((c,i)=>v.setUint16(8+i*2,c.charCodeAt(0),true));};
source('abc');assert.deepEqual(wcstombsAscii(v,64,8,4),{value:3,bytesWritten:4,terminated:true,sizeQuery:false});assert.deepEqual([...memory.slice(63,69)],[170,97,98,99,0,170]);
source('abc');assert.equal(wcstombsAscii(v,64,8,3).terminated,false);assert.equal(memory[67],170);
source('abc');const before=memory.slice();assert.equal(wcstombsAscii(v,0,8,0).value,3);assert.deepEqual(memory,before);assert.equal(wcstombsAscii(v,64,8,0).bytesWritten,0);assert.deepEqual(memory,before);
source('');assert.equal(wcstombsAscii(v,127,8,99).value,0);assert.equal(memory[127],0);
source('abą');const bad=memory.slice();assert.throws(()=>wcstombsAscii(v,64,8,8),/NON_ASCII/);assert.deepEqual(memory,bad);assert.equal(wcstombsAscii(v,64,8,2).value,2);
source('abc');for(const args of [[127,8,4],[64,127,4],[64,0,4],[64,8,-1]]){const snap=memory.slice();assert.throws(()=>wcstombsAscii(v,...args));assert.deepEqual(memory,snap);}
console.log('PASS: ASCII conversion, truncation, NUL, size query, zero count, guards, bounds and explicit unsupported locale');
