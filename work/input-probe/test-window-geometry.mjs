import assert from 'node:assert/strict';import {adjustWindowRect,windowInsets} from './window-geometry.mjs';
const v=new DataView(new ArrayBuffer(64));const set=r=>r.forEach((x,i)=>v.setInt32(16+i*4,x,true));const read=()=>Array.from({length:4},(_,i)=>v.getInt32(16+i*4,true));
set([100,100,1124,868]);assert(adjustWindowRect(v,16,0x10cf0000,false));assert.deepEqual(read(),[96,73,1128,872]);const b=windowInsets(0x10cf0000);assert.equal(read()[2]-read()[0]-b.left-b.right,1024);assert.equal(read()[3]-read()[1]-b.top-b.bottom,768);
set([-20,-30,10,50]);assert(adjustWindowRect(v,16,0x80000000,false));assert.deepEqual(read(),[-20,-30,10,50]);
set([0,0,20,30]);assert(adjustWindowRect(v,16,0,true));assert.deepEqual(read(),[0,-19,20,30]);
for(const r of [[10,0,0,20],[-2147483648,0,1,2],[0,0,2147483647,1]]){set(r);assert.equal(adjustWindowRect(v,16,0x800000,false),false);assert.deepEqual(read(),r)}
assert.equal(adjustWindowRect(v,0,0,false),false);assert.equal(adjustWindowRect(v,50,0,false),false);console.log('PASS virtual window geometry: client size preservation, borders, menu, negative position, inverted rect, overflow and bounds');
