import assert from 'node:assert/strict';import{strncmp}from'./strncmp.mjs';
const bytes=new Uint8Array(32),v=new DataView(bytes.buffer);bytes.set([97,98,0,255],4);bytes.set([97,99,0,0],12);
const before=bytes.slice();assert.equal(strncmp(v,4,12,1),0);assert(strncmp(v,4,12,2)<0);assert(strncmp(v,12,4,2)>0);assert.equal(strncmp(v,4,4,0xffffffff),0);assert.equal(strncmp(v,0,0,0),0);
bytes[20]=255;bytes[21]=128;assert(strncmp(v,20,21,1)>0);bytes[31]=97;assert.equal(strncmp(v,31,4,1),0);assert.throws(()=>strncmp(v,31,4,2),/BOUNDS/);assert.throws(()=>strncmp(v,0,4,1),/BOUNDS/);assert.throws(()=>strncmp(v,4,12,-1),/INVALID/);assert.deepEqual(bytes.slice(0,20),before.slice(0,20));console.log('PASS: bounded unsigned comparison, sign, prefix, NUL, zero count and bounds');
