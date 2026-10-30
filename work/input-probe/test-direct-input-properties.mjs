import assert from 'node:assert/strict';
import {createDirectInput,createInputSource,GUID,HR} from './direct-input.mjs';
const view=new DataView(new ArrayBuffer(65536)),methods=new Map();let token=1;
const source=createInputSource();const di=createDirectInput({view,source,arenaStart:4096,arenaEnd:32768,registerMethod:(name,fn)=>{const id=token++;methods.set(id,fn);return id;}});
const put=(p,v)=>view.setUint32(p,v,true),get=p=>view.getUint32(p,true);
const guid=(p,s)=>new Uint8Array(view.buffer,p,16).set(s.match(/../g).map(x=>parseInt(x,16)));
const call=(object,slot,...args)=>methods.get(get(get(object)+slot*4))(i=>[object,...args][i]);
guid(64,GUID.root);assert.equal(di.create(i=>[1,0x800,64,96,0][i]).value,0);const root=get(96);
guid(64,GUID.mouse);assert.equal(call(root,3,64,96,0).value,0);const mouse=get(96);
const prop=128;const header=()=>[20,16,0,0,1].forEach((x,i)=>put(prop+i*4,x));header();
assert.deepEqual(call(mouse,6,2,prop),{value:0,bytes:12,handled:true});
put(prop+16,77);assert.equal(call(mouse,5,2,prop).value,0);assert.equal(get(prop+16),1);
for(const [offset,value] of [[0,16],[4,20],[8,1],[12,1]]){header();put(prop+offset,value);assert.equal(call(mouse,6,2,prop).value,HR.INVALID);}
header();put(prop+16,2);assert.equal(call(mouse,6,2,prop).value,HR.INVALID);
put(prop+16,0);assert.equal(call(mouse,6,2,prop).value,HR.NOTIMPL);
header();di.objects.get(mouse).acquired=true;assert.equal(call(mouse,6,2,prop).value,HR.ACQUIRED);di.objects.get(mouse).acquired=false;
// The existing input source has no gamepad collection; no callback is invoked for an empty enumeration.
for(const flags of [0,1])assert.deepEqual(call(root,4,4,0x1234,0,flags),{value:0,bytes:20,handled:true});
assert.equal(call(root,4,4,0,0,1).value,HR.INVALID);
assert.equal(call(root,4,0,0x1234,0,1).value,HR.NOTIMPL);
assert.equal(call(root,4,4,0x1234,0,2).value,HR.NOTIMPL);
assert.equal(call(mouse,6,1,prop).value,HR.OK);
source.focus(true);source.move(7,-4);assert.deepEqual(source.motion,[7,-4,0]);
console.log('PASS: relative mouse properties, malformed requests, acquisition guard and empty game-controller enumeration');
