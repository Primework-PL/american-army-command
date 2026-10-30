import assert from 'node:assert/strict';import{createDirect3D9}from'./direct3d9.mjs';
const view=new DataView(new ArrayBuffer(16384)),callbacks=new Map();let token=100,alive=true;
const adapter=createDirect3D9({view,arenaStart:4096,backend:{source:'unit fixture',available:()=>alive},registerMethod:(n,fn)=>{callbacks.set(++token,fn);return token;}});
const get=p=>view.getUint32(p,true),call=(p,slot,...rest)=>callbacks.get(get(get(p)+slot*4))(i=>[p,...rest][i]||0);
assert.equal(adapter.create(32),0);alive=false;assert.equal(adapter.create(31),0);alive=true;const root=adapter.create(31);assert(root);assert.equal(call(root,4).value,1);assert.equal(call(root,4).bytes,4);
assert.equal(call(root,5,0,0,8192).value,0);assert.equal(call(root,5,0,0,8192).bytes,16);assert(new TextDecoder().decode(new Uint8Array(view.buffer,8192,512)).startsWith('aa285-webgl2-adapter'));
assert.equal(call(root,5,1,0,8192).value,0x8876086c);assert(new Uint8Array(view.buffer,8192,1100).every(x=>x===0));assert.equal(call(root,5,0,0,16000).value,0x8876086c);
new Uint8Array(view.buffer,100,16).set('cacbbd81d4646d42ae8dad0147f4275c'.match(/../g).map(x=>parseInt(x,16)));assert.equal(call(root,0,100,200).value,0);assert.equal(get(200),root);assert.equal(call(root,2).value,1);
assert.equal(call(root,14,0,1,8192).value,0);assert.equal(call(root,14,0,1,8192).bytes,16);assert.equal(get(8192),1);const beforeFormats=new Uint8Array(view.buffer).slice();
for(const format of [21,22,827611204,861165636,894720068,0,0xffffffff]){const r=call(root,10,0,1,22,0,3,format);assert.equal(r.value,0x8876086a);assert.equal(r.bytes,28);}
for(const [usage,type] of [[1,3],[2,1],[0,1],[0,4],[0,5],[0x400,3],[0xffffffff,3]])assert.equal(call(root,10,0,1,22,usage,type,21).value,0x8876086a);
assert.equal(call(root,10,1,1,22,0,3,21).value,0x8876086c);assert.equal(call(root,10,0,2,22,0,3,21).value,0x8876086c);
assert.deepEqual(new Uint8Array(view.buffer),beforeFormats);assert.throws(()=>call(root,6,0,22),/UNIMPLEMENTED_D3D9_METHOD/);
alive=false;assert.throws(()=>call(root,10,0,1,22,0,3,21),/CONTEXT_LOST/);assert.throws(()=>call(root,4),/CONTEXT_LOST/);assert.equal(call(root,2).value,0);assert.equal(call(root,4).value,0x80004003);
console.log('PASS: SDK/backend gating, identity/refcounts, identifier bounds/clearing, format rejection and 28-byte ABI, context loss and stale object');
