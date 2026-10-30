import assert from 'node:assert/strict';import {writeDeviceCaps,CAPS_SIZE} from './d3d-caps.mjs';
const bytes=new Uint8Array(1024).fill(0xaa),view=new DataView(bytes.buffer),get=n=>view.getUint32(128+n,true);
assert.equal(writeDeviceCaps(view,128,0,1),0);assert.equal(CAPS_SIZE,304);assert(bytes.subarray(0,128).every(x=>x===0xaa));assert(bytes.subarray(432).every(x=>x===0xaa));
assert.equal(get(0),1);assert.equal(get(4),0);assert.equal(get(40),10);assert.equal(get(44),51);assert.equal(get(48),51);assert.equal(get(180),4096);assert.equal(get(232),1);assert.equal(get(240),1);
for(const offset of [88,92,144,148,152,196,200,204,248,264,300])assert.equal(get(offset),0,'unsupported feature stays zero at '+offset);
const snapshot=bytes.slice();for(const args of [[0,0,1],[900,0,1],[128,1,1],[128,0,2]]){assert.equal(writeDeviceCaps(view,...args),0x8876086c);assert.deepEqual(bytes,snapshot);}
console.log('PASS: caps304 layout, guard bytes, unsupported texture/shader fields zero, invalid arguments do not write');
