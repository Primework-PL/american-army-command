import assert from 'node:assert/strict';import {writeDeviceCaps,CAPS_SIZE,CAPS_OFFSETS,CAPS_PROFILE} from './d3d-caps.mjs';
const bytes=new Uint8Array(1024).fill(0xaa),view=new DataView(bytes.buffer),get=n=>view.getUint32(128+n,true);
assert.equal(writeDeviceCaps(view,128,0,1),0);assert.equal(CAPS_SIZE,304);assert(bytes.subarray(0,128).every(x=>x===0xaa));assert(bytes.subarray(432).every(x=>x===0xaa));
assert.equal(get(0),1);assert.equal(get(4),0);assert.equal(get(40),0xff);assert.equal(get(44),0x33);assert.equal(get(48),0x33);assert.equal(get(180),65535);assert.equal(get(232),1);assert.equal(get(240),1);
// Fields backed by the geometry renderer and resources
assert.equal(get(148),4);assert.equal(get(152),4);assert.equal(get(88),4096);assert.equal(get(92),4096);assert.equal(get(188),16);assert.equal(get(144)&0x800000,0x800000);assert.equal(get(60),0x4005);assert.equal(get(76),0x17);assert.equal(get(236),0x0f);assert.equal(get(28)&0x10000,0x10000);assert.equal(get(36),0x01000010);
assert.equal(view.getFloat32(128+176,true),1);assert.equal(view.getFloat32(128+112,true),1e10);
// Features without adapter code stay zero or version 0
assert.equal(get(196),0xfffe0000);assert.equal(get(204),0xffff0000);for(const offset of [8,24,136,156,160,164,168,200,212,248,264,284,300])assert.equal(get(offset),0,'unimplemented feature stays zero at '+offset);
assert.equal(new Set(Object.values(CAPS_OFFSETS)).size,Object.keys(CAPS_OFFSETS).length);assert.ok(Object.keys(CAPS_PROFILE).every(k=>k in CAPS_OFFSETS));assert.equal(Math.max(...Object.values(CAPS_OFFSETS)),300);
const snapshot=bytes.slice();for(const args of [[0,0,1],[900,0,1],[128,1,1],[128,0,2]]){assert.equal(writeDeviceCaps(view,...args),0x8876086c);assert.deepEqual(bytes,snapshot);}
console.log('PASS: caps304 layout, guard bytes, implemented fixed-function/texture fields, unimplemented shader/stencil/lighting fields zero, invalid arguments do not write');
