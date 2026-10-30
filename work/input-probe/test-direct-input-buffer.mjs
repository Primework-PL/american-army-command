import assert from 'node:assert/strict';
import {createDirectInput,createInputSource,GUID,HR} from './direct-input.mjs';
const view=new DataView(new ArrayBuffer(65536)),methods=new Map();let token=1;
let clock=100;const source=createInputSource({now:()=>clock++});const di=createDirectInput({view,source,arenaStart:4096,arenaEnd:32768,registerMethod:(name,fn)=>{const id=token++;methods.set(id,fn);return id;}});
const put=(p,v)=>view.setUint32(p,v,true),get=p=>view.getUint32(p,true);
const guid=(p,s)=>new Uint8Array(view.buffer,p,16).set(s.match(/../g).map(x=>parseInt(x,16)));
const call=(object,slot,...args)=>methods.get(get(get(object)+slot*4))(i=>[object,...args][i]);
guid(64,GUID.root);assert.equal(di.create(i=>[1,0x800,64,96,0][i]).value,0);const root=get(96);
guid(64,GUID.mouse);assert.equal(call(root,3,64,96,0).value,0);const mouse=get(96);

const prop=128,format=256,list=512,count=1024,out=2048;
const buffer=n=>{[20,16,0,0,n].forEach((x,i)=>put(prop+i*4,x));return call(mouse,6,1,prop).value;};
[24,16,2,16,7,list].forEach((x,i)=>put(format+i*4,x));
for(let i=0;i<7;i++){const axis=i<3;[0,axis?i*4:12+i-3,(axis?1:4)|((axis?i:i-3)<<8),0].forEach((x,j)=>put(list+i*16+j*4,x));}
assert.equal(call(mouse,11,format).value,0);source.surfaces.add(1);source.focus(true);
assert.equal(call(mouse,13,1,6).value,0);assert.equal(buffer(4),0);assert.equal(call(mouse,7).value,0);
const read=(n,flags=0,dst=out,stride=20)=>{put(count,n);return call(mouse,10,stride,dst,count,flags).value;};
source.move(7,-4);source.button(0,true);source.button(0,true);
assert.equal(read(10,1),0);assert.equal(get(count),3);
assert.deepEqual([get(out),get(out+4),get(out+20),view.getInt32(out+24,true),get(out+40),get(out+44)],[0,7,4,-4,12,128]);
assert.deepEqual([get(out+8),get(out+28),get(out+48)],[100,101,102]);assert.deepEqual([get(out+12),get(out+32),get(out+52)],[0,1,2]);assert.equal(get(out+16),0xffffffff);
source.button(0,false);assert.equal(read(99,1,0),1);assert.equal(get(count),3);assert.equal(read(2),1);assert.equal(get(count),2);assert.equal(read(5),0);assert.equal(get(count),1);assert.equal(read(5),0);assert.equal(get(count),0);
source.move(2,0);new Uint8Array(view.buffer,out,40).fill(0xaa);assert.equal(read(1,0,out,16),0);assert.equal(get(out+16),0xaaaaaaaa);
source.move(3,0);assert.equal(read(1,0,65530),HR.INVALID);assert.equal(read(1),0);assert.equal(get(count),1);
source.move(1,0);assert.equal(read(0xffffffff,0,0),0);assert.equal(get(count),1);assert.equal(read(5),0);assert.equal(get(count),0);
assert.equal(buffer(10),HR.ACQUIRED);source.focus(false);assert.equal(read(1),HR.INPUTLOST);source.focus(true);assert.equal(call(mouse,7).value,0);assert.equal(read(5),0);assert.equal(get(count),0);
assert.equal(call(mouse,8).value,0);assert.equal(read(1),HR.NOTACQUIRED);assert.equal(buffer(0),0);assert.equal(call(mouse,7).value,0);assert.equal(read(1),0x80040207);
console.log('PASS: original mouse format, buffered motion/buttons, timestamps, sequence, peek, partial reads, overflow, flush, bounds and focus loss');
