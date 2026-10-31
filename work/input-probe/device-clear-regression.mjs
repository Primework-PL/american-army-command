import {createDeviceBackend,createDeviceInterface} from './d3d-device.mjs';
export async function probeDevice(canvas){
 const backend=createDeviceBackend(canvas),callbacks=new Map();let token=0xf1000000,e;
 const result=await WebAssembly.instantiate(await(await fetch('./startup.wasm')).arrayBuffer(),{host:{dispatch:t=>{const f=callbacks.get(t>>>0);if(!f)throw new Error('Unknown callback');const r=f(i=>e.arg(i)>>>0);e.ret_std(r.value,r.bytes);},entry:()=>{},ticks:()=>0}});e=result.instance.exports;
 const view=new DataView(e.memory.buffer),get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true),checks=[];
 const device=createDeviceInterface({view,backend,registerMethod:(name,fn)=>{const t=token;token+=8;callbacks.set(t,fn);return t;}});
 const call=(slot,...args)=>{[device.pointer,...args].forEach((v,i)=>put(0x2b01000+i*4,v));return e.method_args(get(get(device.pointer)+slot*4),0,args.length+1,0x2b01000)>>>0;};
 const eq=(name,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(name+': '+JSON.stringify(actual));checks.push({name,actual,status:'PASS'});};
 eq('cooperative level',call(3),0);eq('set depth write false',call(57,14,0),0);eq('get depth write',call(58,14,0x2b02000),0);eq('guest output',get(0x2b02000),0);
 eq('reject out-of-range state',call(57,999,1),0x8876086c);eq('record untranslated state',call(57,137,1),0);eq('reject invalid translated value',call(57,14,5),0x8876086c);eq('reject null state output',call(58,14,0),0x8876086c);
 eq('begin scene',call(41),0);eq('reject nested scene',call(41),0x8876086c);eq('end scene',call(42),0);eq('reject unmatched end',call(42),0x8876086c);
 eq('reject stencil clear',call(43,0,0,4,0,0x3f800000,0),0x8876086c);
 eq('clear color and depth through WASM',call(43,0,0,3,0xff204080,0x3f800000,0),0);eq('actual framebuffer pixel',backend.pixel(),[32,64,128,255]);
 eq('preserved depth write state',backend.states.snapshot()[14],0);eq('canvas unchanged before Present',backend.pixel(true),[0,0,0,255]);eq('present',call(17,0,0,0,0),0);eq('canvas updated after Present',backend.pixel(true),[32,64,128,255]);
 eq('add reference',call(1),2);eq('release reference',call(2),1);eq('release device',call(2),0);eq('released device rejected',call(3),0x80004003);eq('backend disposed',backend.ready(),false);
 return {status:'PASS',checks,abi:'Each COM call traversed WASM method_args; stack, preserved registers, SEH and x87 balance verified.',scope:'Harness-created diagnostic device subset, not created by original game. Clear and presentation reach WebGL2. No original draw calls, textures, shaders, GetDeviceCaps completion, Bridge or FPS measurement.'};
}
