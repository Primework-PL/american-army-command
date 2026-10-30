import assert from 'node:assert/strict';import{strncat}from'./strncat.mjs';
const b=new Uint8Array(32),v=new DataView(b.buffer);const reset=()=>{b.fill(170);b.set([97,0,170,170,170,170],4);b.set([98,99,0],16);};
reset();assert.equal(strncat(v,4,16,1),4);assert.deepEqual([...b.slice(3,9)],[170,97,98,0,170,170]);
reset();strncat(v,4,16,99);assert.deepEqual([...b.slice(4,9)],[97,98,99,0,170]);
reset();const before=b.slice();strncat(v,4,16,0);assert.deepEqual(b,before);
reset();b[31]=0;let snap=b.slice();assert.throws(()=>strncat(v,31,16,1),/BOUNDS/);assert.deepEqual(b,snap);
reset();snap=b.slice();assert.throws(()=>strncat(v,4,31,2),/BOUNDS/);assert.deepEqual(b,snap);assert.throws(()=>strncat(v,0,16,2),/INVALID/);
console.log('PASS: append limit, NUL, return pointer, guards, zero count and atomic bounds rejection');
