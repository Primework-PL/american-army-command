import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Execute the actual internal uploader against a byte-accurate queue. No GPU needed.
const source=readFileSync(new URL('./d3d-webgpu.mjs',import.meta.url),'utf8');
const fn=source.slice(source.indexOf(' function gpuBuffer('),source.indexOf(' function gpuTexture('));
const writes=[];const queue={writeBuffer(buffer,offset,data,start=0,size){
 const bytes=ArrayBuffer.isView(data)?new Uint8Array(data.buffer,data.byteOffset,data.byteLength):new Uint8Array(data);
 const part=bytes.slice(start,size===undefined?undefined:start+size);buffer.set(part,offset);writes.push(part.length);
}};
const upload=Function('buffers','queue','newBuffer','retire','GPUBufferUsage','submitId',fn+';return gpuBuffer;')(new Map(),queue,n=>new Uint8Array(n),()=>{}, {COPY_DST:8},1);
const heap=new ArrayBuffer(128),bytes=new Uint8Array(heap);bytes.fill(1);
const resource={pointer:1,memory:0,size:64,writes:1};
const first=upload(resource,heap,1,0,8);assert.deepEqual([...first.slice(0,8)],Array(8).fill(1));
bytes.fill(2);resource.writes++;resource.dirty={lo:0,hi:64};
const second=upload(resource,heap,1,8,16);assert.notEqual(second,first);assert.equal(writes.at(-1),8);
assert.deepEqual([...first.slice(0,16)],Array(16).fill(1),'earlier draw snapshot remains unchanged');
assert.deepEqual([...second.slice(8,16)],Array(8).fill(2));
assert.equal(upload(resource,heap,1,0,24),second);
assert.deepEqual([...second.slice(0,24)],Array(24).fill(2),'same-version reads expand valid snapshot');
bytes.fill(3);resource.writes++;resource.dirty={lo:0,hi:64};
const third=upload(resource,heap,1,4,12);assert.notEqual(third,second);
assert.deepEqual([...second.slice(0,24)],Array(24).fill(2));
assert.deepEqual([...third.slice(4,12)],Array(8).fill(3));
const odd={pointer:2,memory:64,size:7,writes:1};upload(odd,heap,1,0,4);
odd.writes++;odd.dirty={lo:0,hi:7};const padded=upload(odd,heap,1,3,7);
assert.deepEqual([...padded.slice(0,8)],[3,3,3,3,3,3,3,0]);
console.log('WebGPU snapshots: overlapping versions isolated, bounded uploads, same-version expansion and padding pass');
