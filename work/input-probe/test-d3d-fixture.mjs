import assert from 'node:assert/strict';
import {createFixtureDevice} from './d3d-fixture.mjs';
import {createDeviceInterface} from './d3d-device.mjs';
const device=createFixtureDevice({width:1024,height:768});
assert.equal(device.ready(),true);assert.equal(device.parameters.width,1024);
const initial=device.calls.length;assert.ok(initial>0);
device.states.set(14,0);assert.equal(device.states.snapshot()[14],0);assert.throws(()=>device.states.set(999,1),/Unsupported/);
device.clear(3,0xff204080,1);device.draw([{x:0,y:0,z:0,color:0}]);device.present();
assert.deepEqual(device.calls.slice(initial+1),[{operation:'clear',flags:3,color:0xff204080,z:1},{operation:'draw',vertices:1},{operation:'present'}]);
assert.throws(()=>device.pixel(),/no pixels/);
device.dispose();assert.equal(device.ready(),false);assert.throws(()=>device.present(),/Device lost/);device.dispose();assert.equal(device.calls.filter(c=>c.operation==='dispose').length,1);

// The fixture satisfies the IDirect3DDevice9 adapter contract used by the browser backend.
const view=new DataView(new ArrayBuffer(0x2c00000)),callbacks=new Map();let token=0xf1000000;
const backend=createFixtureDevice({width:640,height:480});
const iface=createDeviceInterface({view,backend,registerMethod:(name,fn)=>{const t=token;token+=8;callbacks.set(t,fn);return t;}});
const get=p=>view.getUint32(p,true),call=(slot,...args)=>callbacks.get(get(get(iface.pointer)+slot*4))(i=>[iface.pointer,...args][i]??0);
assert.equal(call(3).value,0);assert.equal(call(41).value,0);assert.equal(call(43,0,0,3,0xff000000,0x3f800000,0).value,0);assert.equal(call(42).value,0);assert.equal(call(17,0,0,0,0).value,0);
assert.deepEqual(backend.calls.filter(c=>c.operation).map(c=>c.operation),['clear','present']);
assert.throws(()=>call(118),/UNIMPLEMENTED_DEVICE9_METHOD: 118/);
assert.equal(call(2).value,0);assert.equal(backend.ready(),false);assert.equal(call(3).value,0x80004003);
console.log('PASS fixture device: state translation, recorded clear/draw/present, lifecycle and IDirect3DDevice9 adapter contract');
