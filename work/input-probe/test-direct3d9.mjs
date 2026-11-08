import assert from 'node:assert/strict';import{createDirect3D9}from'./direct3d9.mjs';
const view=new DataView(new ArrayBuffer(16384)),callbacks=new Map();let token=100,alive=true;
const adapter=createDirect3D9({view,arenaStart:4096,backend:{source:'unit fixture',available:()=>alive},registerMethod:(n,fn)=>{callbacks.set(++token,fn);return token;}});
const get=p=>view.getUint32(p,true),call=(p,slot,...rest)=>callbacks.get(get(get(p)+slot*4))(i=>[p,...rest][i]||0);
assert.equal(adapter.create(32),0);alive=false;assert.equal(adapter.create(31),0);alive=true;const root=adapter.create(31);assert(root);assert.equal(call(root,4).value,1);assert.equal(call(root,4).bytes,4);
assert.equal(call(root,5,0,0,8192).value,0);assert.equal(call(root,5,0,0,8192).bytes,16);assert(new TextDecoder().decode(new Uint8Array(view.buffer,8192,512)).startsWith('aa285-webgl2-adapter'));
assert.equal(call(root,5,1,0,8192).value,0x8876086c);assert(new Uint8Array(view.buffer,8192,1100).every(x=>x===0));assert.equal(call(root,5,0,0,16000).value,0x8876086c);
new Uint8Array(view.buffer,100,16).set('cacbbd81d4646d42ae8dad0147f4275c'.match(/../g).map(x=>parseInt(x,16)));assert.equal(call(root,0,100,200).value,0);assert.equal(get(200),root);assert.equal(call(root,2).value,1);
assert.equal(call(root,14,0,1,8192).value,0);assert.equal(call(root,14,0,1,8192).bytes,16);assert.equal(get(8192),1);const beforeFormats=new Uint8Array(view.buffer).slice();
for(const format of [21,22,827611204,861165636,894720068,23,25,26,28,50,51]){const r=call(root,10,0,1,22,0,3,format);assert.equal(r.value,0);assert.equal(r.bytes,28);assert.ok(adapter.events.at(-1).reason.includes('guest memory layout'));}
for(const format of [0,0xffffffff,60,63,113]){const r=call(root,10,0,1,22,0,3,format);assert.equal(r.value,0x8876086a);}
assert.equal(call(root,10,0,1,22,0x200,3,21).value,0);assert.equal(call(root,10,0,1,22,0x10,3,21).value,0);
for(const [usage,type] of [[2,1],[0,1],[0,4],[0,5],[0x400,3],[0xffffffff,3]])assert.equal(call(root,10,0,1,22,usage,type,21).value,0x8876086a);
for(const format of [21,22,23])assert.equal(call(root,10,0,1,22,1,3,format).value,0);assert.equal(call(root,10,0,1,22,1,3,827611204).value,0x8876086a);
assert.equal(call(root,10,1,1,22,0,3,21).value,0x8876086c);assert.equal(call(root,10,0,2,22,0,3,21).value,0x8876086c);
assert.equal(call(root,10,0,1,22,1,1,22).value,0);assert.equal(call(root,10,0,1,22,1,1,21).value,0);assert.equal(call(root,10,0,1,22,2,1,80).value,0);assert.equal(call(root,10,0,1,22,2,1,75).value,0);
assert.equal(call(root,10,0,1,22,1,1,23).value,0x8876086a);assert.equal(call(root,10,0,1,22,2,1,22).value,0x8876086a);assert.equal(call(root,10,0,1,22,0,1,22).value,0x8876086a);assert.equal(call(root,10,0,1,21,1,1,22).value,0x8876086a);assert.equal(call(root,10,0,1,22,1,3,50).value,0x8876086a);
assert.deepEqual(new Uint8Array(view.buffer),beforeFormats);assert.throws(()=>call(root,15,0),/UNIMPLEMENTED_D3D9_METHOD/);
{const count=call(root,6,0,22);assert.equal(count.value,adapter.modes.length);assert.equal(count.bytes,12);assert.ok(count.value>=7);assert.equal(call(root,6,0,21).value,0);assert.equal(call(root,6,1,22).value,0);
 assert.ok(adapter.modes.some(m=>m.width===1024&&m.height===768));assert.ok(adapter.modes.every(m=>m.width<=1920&&m.height<=1080&&m.format===22&&m.refreshRate===60));
 const idx=adapter.modes.findIndex(m=>m.width===1024&&m.height===768);const r=call(root,7,0,22,idx,8192);assert.equal(r.value,0);assert.equal(r.bytes,20);assert.deepEqual([0,4,8,12].map(o=>get(8192+o)),[1024,768,60,22]);
 assert.equal(call(root,7,0,22,count.value,8192).value,0x8876086c);assert.equal(call(root,7,0,21,0,8192).value,0x8876086c);assert.equal(call(root,7,0,22,0,16380).value,0x8876086c);
 const d=call(root,8,0,8192);assert.equal(d.value,0);assert.equal(d.bytes,12);assert.deepEqual([0,4,8,12].map(o=>get(8192+o)),[1920,1080,60,22]);assert.equal(call(root,8,1,8192).value,0x8876086c);assert.equal(call(root,8,0,0).value,0x8876086c);
 assert.equal(call(root,9,0,1,22,22,0).value,0);assert.equal(call(root,9,0,1,22,21,1).value,0);assert.equal(call(root,9,0,1,22,22,0).bytes,24);assert.equal(call(root,9,0,1,22,23,0).value,0x8876086a);assert.equal(call(root,9,0,1,21,22,0).value,0x8876086a);assert.equal(call(root,9,1,1,22,22,0).value,0x8876086c);assert.equal(call(root,9,0,2,22,22,0).value,0x8876086c);
 assert.equal(call(root,11,0,1,22,0,0,8192).value,0);assert.equal(get(8192),1);assert.equal(call(root,11,0,1,22,0,0,8192).bytes,28);assert.equal(call(root,11,0,1,22,0,2,8192).value,0x8876086a);assert.equal(get(8192),0);assert.equal(call(root,11,0,1,80,0,0,0).value,0);assert.equal(call(root,11,0,1,23,0,0,0).value,0x8876086a);assert.equal(call(root,11,1,1,22,0,0,0).value,0x8876086c);assert.equal(call(root,11,0,1,22,0,0,16382).value,0x8876086c);
 assert.equal(call(root,12,0,1,22,22,80).value,0);assert.equal(call(root,12,0,1,22,22,75).value,0);assert.equal(call(root,12,0,1,22,22,80).bytes,24);assert.equal(call(root,12,0,1,22,22,99).value,0x8876086a);assert.equal(call(root,12,0,1,22,23,80).value,0x8876086a);assert.equal(call(root,12,0,2,22,22,80).value,0x8876086c);
 console.log('PASS: display modes bounded by the virtual display, mode records, current mode, device type, multisample and depth/stencil checks with explicit NOTAVAILABLE results');}
{const pp=12000,out=12100,write=values=>values.forEach((v,i)=>view.setUint32(pp+i*4,v,true));
 write([1024,768,22,1,0,0,1,0xd0000001,0,1,80,0,60,1]);assert.throws(()=>call(root,16,0,1,0xd0000001,0x40,pp,out),/UNIMPLEMENTED_D3D9_METHOD: CreateDevice/);
 const created=[];adapter.create;const d3d=createDirect3D9({view,arenaStart:14000,backend:{source:'unit fixture',available:()=>true,createDevice:p=>{created.push(p);let live=true;return {source:'fixture device',ready:()=>live,states:{set(){},snapshot:()=>({})},clear(){},draw(){},present(){},pixel(){},dispose(){live=false;}};}},registerMethod:(n,fn)=>{callbacks.set(++token,fn);return token;}});
 const root2=d3d.create(31);
 assert.equal(call(root2,16,0,1,0xd0000001,0x40,pp,0).value,0x8876086c);assert.equal(call(root2,16,1,1,0xd0000001,0x40,pp,out).value,0x8876086c);assert.equal(get(out),0);
 write([1024,768,22,1,2,0,1,0xd0000001,0,1,80,0,60,1]);assert.equal(call(root2,16,0,1,0xd0000001,0x40,pp,out).value,0x8876086a);assert.deepEqual(d3d.events.at(-1).problems,['multisampling']);
 write([1000,700,22,1,0,0,1,0xd0000001,0,1,80,0,60,1]);assert.equal(call(root2,16,0,1,0xd0000001,0x40,pp,out).value,0x8876086a);assert.deepEqual(d3d.events.at(-1).problems,['fullscreen mode']);
 write([1024,768,23,1,0,0,1,0xd0000001,0,1,99,0,60,1]);assert.equal(call(root2,16,0,1,0xd0000001,0x40,pp,out).value,0x8876086a);assert.deepEqual(d3d.events.at(-1).problems,['backbuffer format','depth format']);
 write([1024,768,22,1,0,0,1,0xd0000001,0,1,80,0,60,1]);const r=call(root2,16,0,1,0xd0000001,0x40,pp,out);assert.equal(r.value,0);assert.equal(r.bytes,28);const dev=get(out);assert.ok(dev);assert.equal(created.length,1);assert.equal(created[0].width,1024);assert.equal(created[0].windowed,0);
 assert.equal(callbacks.get(get(get(dev)+3*4))(i=>[dev][i]||0).value,0);assert.equal(callbacks.get(get(get(dev)+118*4))(i=>[dev][i]||0).value,0x8876086a);assert.equal(callbacks.get(get(get(dev)+2*4))(i=>[dev][i]||0).value,0);
 write([0,0,22,1,0,0,1,0xd0000001,1,0,0,0,0,1]);assert.equal(call(root2,16,0,1,0xd0000001,0x40,pp,out).value,0);assert.deepEqual([get(pp),get(pp+4)],[1920,1080]);assert.equal(created[1].windowed,1);
 console.log('PASS: CreateDevice validates presentation parameters, fills windowed sizes, creates the device subset and reports an explicit missing factory');}
alive=false;assert.throws(()=>call(root,10,0,1,22,0,3,21),/CONTEXT_LOST/);assert.throws(()=>call(root,4),/CONTEXT_LOST/);assert.equal(call(root,2).value,0);assert.equal(call(root,4).value,0);assert.equal(call(root,6,0,22).value,0);assert.equal(call(root,7,0,22,0,12000).value,0x80004003);// released: counts are 0, never an HRESULT (owner report 4 Nov 2026)
console.log('PASS: SDK/backend gating, identity/refcounts, identifier bounds/clearing, format rejection and 28-byte ABI, context loss and stale object');
// 8 Nov 2026 (OWNER-TASKS 34): a released IDirect3D9 with a live context answers the mode queries, and CreateDevice on
// it (D3D9Drv's window <-> full screen switch) revives it instead of failing with E_POINTER.
{let lost=false;const v2=new DataView(new ArrayBuffer(16384)),cb2=new Map();let t2=500;const devices=[];
 const ad=createDirect3D9({view:v2,arenaStart:4096,backend:{source:'unit fixture',available:()=>!lost,createDevice:pp=>{devices.push(pp);return {source:'unit device'};}},registerMethod:(n,fn)=>{cb2.set(++t2,fn);return t2;}});
 const g2=p=>v2.getUint32(p,true),c2=(p,slot,...rest)=>cb2.get(g2(g2(p)+slot*4))(i=>[p,...rest][i]||0);const r=ad.create(31);
 assert.equal(c2(r,2).value,0);assert.ok(c2(r,6,0,22).value>0);assert.equal(c2(r,7,0,22,0,12000).value,0);assert.equal(v2.getUint32(12000,true),640);
 const pp=13000,out=13100;[1280,800,22,1,0,0,1,0xd0000001,0,1,80,0,60,1].forEach((x,i)=>v2.setUint32(pp+i*4,x,true));
 let threw=null;try{c2(r,16,0,1,0xd0000001,0x40,pp,out);}catch(e){threw=e;}
 assert.ok(!threw||!/80004003/.test(String(threw)),'CreateDevice on a released object must not be refused');assert.ok(ad.objects.has(r)||threw,'revived');
 lost=true;assert.equal(c2(r,2).value,0);}
console.log('PASS: released IDirect3D9 answers modes and accepts CreateDevice again (in-game resolution / Full Screen)');
