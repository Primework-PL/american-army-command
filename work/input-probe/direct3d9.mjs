import {writeDeviceCaps,CAPS_PROFILE} from './d3d-caps.mjs';
// Interface discovery only. No IDirect3DDevice9 or drawing success is provided.
export function createDirect3D9({view,registerMethod,backend,arenaStart=0x2a00000}){
 const objects=new Map(),events=[];let cursor=arenaStart;
 const put=(p,v)=>view.setUint32(p,v>>>0,true),valid=(p,n)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const alloc=n=>{const p=cursor;cursor+=n;if(cursor>arenaStart+4096)throw new Error('D3D interface arena exhausted');new Uint8Array(view.buffer,p,n).fill(0);return p;};
 const counts=[3,1,1,2,1,4,3,5,3,6,7,7,6,5,4,2,7];
 const names=['QueryInterface','AddRef','Release','RegisterSoftwareDevice','GetAdapterCount','GetAdapterIdentifier','GetAdapterModeCount','EnumAdapterModes','GetAdapterDisplayMode','CheckDeviceType','CheckDeviceFormat','CheckDeviceMultiSampleType','CheckDepthStencilMatch','CheckDeviceFormatConversion','GetDeviceCaps','GetAdapterMonitor','CreateDevice'];
 const table=alloc(68),result=(value,slot)=>({value:value>>>0,bytes:counts[slot]*4});
 const guid=p=>valid(p,16)?Array.from(new Uint8Array(view.buffer,p,16),v=>v.toString(16).padStart(2,'0')).join(''):'';
 counts.forEach((_,slot)=>put(table+slot*4,registerMethod('IDirect3D9.'+names[slot],a=>{
  const ptr=a(0),o=objects.get(ptr);if(!o)return result(0x80004003,slot);
  events.push({method:names[slot],adapter:slot>=5?a(1):undefined});
  if(slot===0){if(!valid(a(2),4))return result(0x80004003,slot);put(a(2),0);if(!['0000000000000000c000000000000046','cacbbd81d4646d42ae8dad0147f4275c'].includes(guid(a(1))))return result(0x80004002,slot);o.refs++;put(a(2),ptr);return result(0,slot);}
  if(slot===1)return result(++o.refs,slot);
  if(slot===2){const n=--o.refs;if(!n)objects.delete(ptr);return result(n,slot);}
  if(!backend.available())throw new Error('BROWSER_GRAPHICS_CONTEXT_LOST');
  if(slot===4)return result(1,slot);
  if(slot===5){
   const dst=a(3);if(!valid(dst,1100))return result(0x8876086c,slot);
   new Uint8Array(view.buffer,dst,1100).fill(0);
   if(a(1)!==0||a(2)!==0)return result(0x8876086c,slot);
   const text=(offset,size,s)=>{const bytes=new TextEncoder().encode(s);new Uint8Array(view.buffer,dst+offset,size).set(bytes.subarray(0,size-1));};
   text(0,512,'aa285-webgl2-adapter');text(512,512,'AA285 browser WebGL2 compatibility adapter');text(1024,32,'Browser canvas');
   // Driver/hardware/WHQL identifiers stay zero: this is not a native certified GPU.
   return result(0,slot);
  }
  if(slot===10){
   const request={adapter:a(1),deviceType:a(2),adapterFormat:a(3),usage:a(4),resourceType:a(5),checkFormat:a(6)};
   // No guest texture/surface resource implementation exists yet. A host GL
   // format alone is not evidence that the D3D resource contract is supported.
   const value=request.adapter!==0||request.deviceType!==1?0x8876086c:0x8876086a;
   Object.assign(events[events.length-1],{request,result:value,reason:value===0x8876086c?'unsupported adapter/device':'guest resource format not implemented'});
   return result(value,slot);
  }
  if(slot===14){const value=writeDeviceCaps(view,a(3),a(1),a(2));events[events.length-1].result=value;events[events.length-1].profile=CAPS_PROFILE;events[events.length-1].bytesWritten=value===0?304:0;return result(value,slot);}
  throw new Error('UNIMPLEMENTED_D3D9_METHOD: '+names[slot]);
 })));
 return {events,objects,create(sdkVersion){events.push({method:'Direct3DCreate9',sdkVersion,backend:backend?.source||'unavailable'});if(sdkVersion!==31||!backend?.available())return 0;const ptr=alloc(4);put(ptr,table);objects.set(ptr,{refs:1});return ptr;}};
}
