import {cappedLog} from './capped-log.mjs';
import {writeDeviceCaps,CAPS_PROFILE} from './d3d-caps.mjs';
import {createDeviceInterface} from './d3d-device.mjs';
import {TEXTURE_FORMATS} from './d3d-resources.mjs';
// Interface discovery only. No IDirect3DDevice9 or drawing success is provided.
export function createDirect3D9({view,registerMethod,backend,arenaStart=0x2a00000,arenaSize=65536,resourceArena={start:0x2c00000,end:0x3000000},display={width:1920,height:1080,refreshRate:60},extraModes=[],allocate:heapAllocate=null,free=null}){
 const objects=new Map(),released=new Set(),events=cappedLog(),devices=new Map();let cursor=arenaStart,resourceCursor=resourceArena.start;
 const allocate=heapAllocate||(n=>{const p=(resourceCursor+15)&~15;if(p+n>resourceArena.end)throw new Error('D3D resource arena exhausted');resourceCursor=p+n;new Uint8Array(view.buffer,p,n).fill(0);return p;});
 // Virtual display modes offered to the original SetRes. X8R8G8B8 (22) only; the current mode is the virtual display itself.
 // extraModes: [[w,h]] added after the standard list (phones: the screen's shape from ArmyOps.ini FullscreenViewportX/Y).
 const DISPLAY_FORMAT=22,NOTAVAILABLE=0x8876086a,INVALIDCALL=0x8876086c;
 const modes=[[640,480],[800,600],[1024,768],[1280,720],[1280,800],[1280,960],[1280,1024],[1440,900],[1600,900],[1600,1200],[1680,1050],[1920,1080],...extraModes.filter(([w,h])=>Number.isInteger(w)&&Number.isInteger(h)&&w>=320&&h>=240&&![[640,480],[800,600],[1024,768],[1280,720],[1280,800],[1280,960],[1280,1024],[1440,900],[1600,900],[1600,1200],[1680,1050],[1920,1080]].some(m=>m[0]===w&&m[1]===h))].filter(([w,h])=>w<=display.width&&h<=display.height).map(([w,h])=>({width:w,height:h,refreshRate:display.refreshRate,format:DISPLAY_FORMAT}));
 const writeMode=(p,m)=>{if(!valid(p,16))return false;[m.width,m.height,m.refreshRate,m.format].forEach((v,i)=>put(p+i*4,v));return true;};
 const backBufferFormats=[DISPLAY_FORMAT,21],depthFormats=[80,75,77,71];
 const put=(p,v)=>view.setUint32(p,v>>>0,true),valid=(p,n)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const alloc=n=>{const p=cursor;cursor+=n;if(cursor>arenaStart+arenaSize)throw new Error('D3D interface arena exhausted');new Uint8Array(view.buffer,p,n).fill(0);return p;};
 const counts=[3,1,1,2,1,4,3,5,3,6,7,7,6,5,4,2,7];
 const names=['QueryInterface','AddRef','Release','RegisterSoftwareDevice','GetAdapterCount','GetAdapterIdentifier','GetAdapterModeCount','EnumAdapterModes','GetAdapterDisplayMode','CheckDeviceType','CheckDeviceFormat','CheckDeviceMultiSampleType','CheckDepthStencilMatch','CheckDeviceFormatConversion','GetDeviceCaps','GetAdapterMonitor','CreateDevice'];
 const table=alloc(68),result=(value,slot)=>({value:value>>>0,bytes:counts[slot]*4});
 const guid=p=>valid(p,16)?Array.from(new Uint8Array(view.buffer,p,16),v=>v.toString(16).padStart(2,'0')).join(''):'';
 counts.forEach((_,slot)=>put(table+slot*4,registerMethod('IDirect3D9.'+names[slot],a=>{
  // A released object: D3D9Drv's SetRes (the game's own Display page, console setres) enumerates the display modes on
  // the IDirect3D9 after its last Release. 4 Nov 2026: E_POINTER from GetAdapterModeCount was taken as a mode count and
  // the mode list grew until the guest heap refused it ("Guest allocation size out of bounds"); answering 0 modes made
  // SetRes keep the old size. 7 Nov 2026 (OWNER-TASKS 34, macOS / Linux / browser): the released object keeps answering
  // the read-only adapter queries (counts, modes, display mode, format checks, caps) from the same tables, so SetRes finds
  // its mode and runs the device Reset that rebuilds the backend at the new size. The object stays released (reviving it
  // changed the start path: a hang or CreateFontIndirectA); CreateDevice / QueryInterface on it still fail.
  // 7 Nov 2026 18:50 (regression found by the in-game menu work): with the modes answered, a client JOIN (level travel
  // with the team menu) ran a window re-creation path: UNIMPLEMENTED_IMPORT GDI32.dll!CreateFontIndirectA, and with that
  // shim in place UNTRANSLATED_GUEST_FUNCTION at 0x10026ea0 - every browser join stopped; it was reverted to "no adapter,
  // no modes" that evening. 8 Nov 2026: the cause was D3D9Drv's built-in D3DX font (0x10026ea0 and its class, the loading
  // text drawn with USER32 DrawTextW into a DIB) on the full-screen device the browser engine always runs: that code is
  // translated now (d3d9drv seeds) and gdi.mjs draws DrawTextW, so the released object answers the modes again.
  let ptr=a(0),o=objects.get(ptr);
  // 8 Nov 2026 (OWNER-TASKS 34 again): D3D9Drv's SetRes for a window <-> full screen switch releases its device and makes
  // a new one with CreateDevice on the same, already released IDirect3D9 ("CreateDevice failed (80004003)", the in-game
  // Full Screen box). A pointer this factory made once is accepted for CreateDevice again (revived with no references
  // of its own; the new device holds one).
  if(!o&&slot===16&&released.has(ptr)){o={refs:0,revived:true};objects.set(ptr,o);}
  // released and the browser's graphics context gone: the 4 Nov answers (counts 0, E_POINTER), never a throw
  if(!o&&(!backend.available()||![4,6,7,8,9,10,11,12,13,14].includes(slot)))return result(slot===4||slot===6?0:0x80004003,slot);
  events.push({method:names[slot],adapter:slot>=5?a(1):undefined});
  if(slot===0){if(!valid(a(2),4))return result(0x80004003,slot);put(a(2),0);if(!['0000000000000000c000000000000046','cacbbd81d4646d42ae8dad0147f4275c'].includes(guid(a(1))))return result(0x80004002,slot);o.refs++;put(a(2),ptr);return result(0,slot);}
  if(slot===1)return result(++o.refs,slot);
  if(slot===2){const n=--o.refs;if(n<=0){objects.delete(ptr);released.add(ptr);}return result(Math.max(0,n),slot);}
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
  if(slot===6){const value=a(1)===0&&a(2)===DISPLAY_FORMAT?modes.length:0;events[events.length-1].result=value;return result(value,slot);}
  if(slot===7){const m=modes[a(3)];if(a(1)!==0||a(2)!==DISPLAY_FORMAT||!m||!writeMode(a(4),m))return result(INVALIDCALL,slot);Object.assign(events[events.length-1],{mode:a(3),width:m.width,height:m.height});return result(0,slot);}
  if(slot===8){if(a(1)!==0)return result(INVALIDCALL,slot);const m={width:display.width,height:display.height,refreshRate:display.refreshRate,format:DISPLAY_FORMAT};if(!writeMode(a(2),m))return result(INVALIDCALL,slot);Object.assign(events[events.length-1],m);return result(0,slot);}
  if(slot===9){const request={adapter:a(1),deviceType:a(2),adapterFormat:a(3),backBufferFormat:a(4),windowed:a(5)};const value=request.adapter!==0||request.deviceType!==1?INVALIDCALL:request.adapterFormat===DISPLAY_FORMAT&&backBufferFormats.includes(request.backBufferFormat)?0:NOTAVAILABLE;Object.assign(events[events.length-1],{request,result:value});return result(value,slot);}
  if(slot===11){const request={adapter:a(1),deviceType:a(2),surfaceFormat:a(3),windowed:a(4),multiSampleType:a(5)};if(request.adapter!==0||request.deviceType!==1)return result(INVALIDCALL,slot);const supported=request.multiSampleType===0&&[...backBufferFormats,...depthFormats].includes(request.surfaceFormat);if(a(6)){if(!valid(a(6),4))return result(INVALIDCALL,slot);put(a(6),supported?1:0);}Object.assign(events[events.length-1],{request,result:supported?0:NOTAVAILABLE,scope:'no multisampling; WebGL2 backbuffer is single-sampled'});return result(supported?0:NOTAVAILABLE,slot);}
  if(slot===12){const request={adapter:a(1),deviceType:a(2),adapterFormat:a(3),renderTargetFormat:a(4),depthStencilFormat:a(5)};const value=request.adapter!==0||request.deviceType!==1?INVALIDCALL:request.adapterFormat===DISPLAY_FORMAT&&backBufferFormats.includes(request.renderTargetFormat)&&depthFormats.includes(request.depthStencilFormat)?0:NOTAVAILABLE;Object.assign(events[events.length-1],{request,result:value});return result(value,slot);}
  if(slot===10){
   const request={adapter:a(1),deviceType:a(2),adapterFormat:a(3),usage:a(4),resourceType:a(5),checkFormat:a(6)};
   // No guest texture/surface resource implementation exists yet. A host GL
   // format alone is not evidence that the D3D resource contract is supported.
   let value,reason;
   if(request.adapter!==0||request.deviceType!==1){value=INVALIDCALL;reason='unsupported adapter/device';}
   else if(request.adapterFormat!==DISPLAY_FORMAT){value=NOTAVAILABLE;reason='adapter format other than X8R8G8B8';}
   else if(request.resourceType===1&&request.usage===1&&backBufferFormats.includes(request.checkFormat)){value=0;reason='render-target surface matches the backbuffer formats the device backend provides';}
   else if(request.resourceType===1&&request.usage===2&&depthFormats.includes(request.checkFormat)){value=0;reason='depth/stencil surface matches the device backend depth buffer';}
   else if(request.resourceType===3&&(request.usage&~0x210)===0&&TEXTURE_FORMATS[request.checkFormat]){value=0;reason='texture format has a guest memory layout ('+TEXTURE_FORMATS[request.checkFormat].name+'); sampling in the backend is not yet implemented';}
   else if(request.resourceType===3&&request.usage===1&&[21,22,23].includes(request.checkFormat)){value=0;reason='render-target texture format ('+TEXTURE_FORMATS[request.checkFormat].name+'): texture objects accept the usage; drawing into them is reported and skipped until render-to-texture exists';}
   else{value=NOTAVAILABLE;reason='guest resource format not implemented';}
   Object.assign(events[events.length-1],{request,result:value,reason});
   return result(value,slot);
  }
  if(slot===16){
   const request={adapter:a(1),deviceType:a(2),focusWindow:a(3),behaviorFlags:a(4),parameters:a(5),output:a(6)};
   if(!valid(request.output,4))return result(INVALIDCALL,slot);put(request.output,0);
   if(request.adapter!==0||request.deviceType!==1||!valid(request.parameters,56)){Object.assign(events[events.length-1],{request,result:INVALIDCALL});return result(INVALIDCALL,slot);}
   const f=['width','height','backBufferFormat','backBufferCount','multiSampleType','multiSampleQuality','swapEffect','deviceWindow','windowed','enableAutoDepthStencil','autoDepthStencilFormat','flags','refreshRate','presentationInterval'],pp=Object.fromEntries(f.map((k,i)=>[k,view.getUint32(request.parameters+i*4,true)]));
   const problems=[];
   if(!backBufferFormats.includes(pp.backBufferFormat))problems.push('backbuffer format');
   if(pp.multiSampleType!==0)problems.push('multisampling');
   if(pp.enableAutoDepthStencil&&!depthFormats.includes(pp.autoDepthStencilFormat))problems.push('depth format');
   if(pp.backBufferCount>3)problems.push('backbuffer count');
   if(pp.width===0||pp.height===0){if(pp.windowed){pp.width=pp.width||display.width;pp.height=pp.height||display.height;}else problems.push('fullscreen size');}
   if(!pp.windowed&&!modes.some(m=>m.width===pp.width&&m.height===pp.height))problems.push('fullscreen mode');
   if(problems.length){Object.assign(events[events.length-1],{request,parameters:pp,result:NOTAVAILABLE,problems});return result(NOTAVAILABLE,slot);}
   if(typeof backend.createDevice!=='function')throw new Error('UNIMPLEMENTED_D3D9_METHOD: CreateDevice (backend has no device factory)');
   const deviceBackend=backend.createDevice({...pp});
   const device=createDeviceInterface({view,registerMethod,backend:deviceBackend,recreateBackend:size=>backend.createDevice({...pp,...size}),base:alloc(480),parent:ptr,parameters:{...pp},creation:{adapter:request.adapter,deviceType:request.deviceType,focusWindow:request.focusWindow,behaviorFlags:request.behaviorFlags},allocate,free,tableArena:alloc});o.refs++;
   if(pp.windowed)[pp.width,pp.height].forEach((v,i)=>put(request.parameters+i*4,v));
   devices.set(device.pointer,device);put(request.output,device.pointer);
   Object.assign(events[events.length-1],{request,parameters:pp,result:0,devicePointer:device.pointer,backendSource:deviceBackend.source||backend.source,scope:'original CreateDevice served by the adapter device subset; unimplemented device methods fail explicitly'});
   return result(0,slot);
  }
  if(slot===14){const value=writeDeviceCaps(view,a(3),a(1),a(2));events[events.length-1].result=value;events[events.length-1].profile=CAPS_PROFILE;events[events.length-1].bytesWritten=value===0?304:0;return result(value,slot);}
  throw new Error('UNIMPLEMENTED_D3D9_METHOD: '+names[slot]);
 })));
 return {events,objects,modes,devices,create(sdkVersion){events.push({method:'Direct3DCreate9',sdkVersion,backend:backend?.source||'unavailable'});if(sdkVersion!==31||!backend?.available())return 0;const ptr=alloc(4);put(ptr,table);objects.set(ptr,{refs:1});return ptr;}};
}
