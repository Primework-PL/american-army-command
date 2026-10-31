// Guest-visible Direct3D 9 resource objects: surfaces, vertex buffers and index buffers.
// Buffer contents live in guest memory so the original renderer can lock and fill them directly.
export const RESOURCE_TYPES=Object.freeze({surface:1,texture:3,vertexBuffer:6,indexBuffer:7});
// Texture formats with a known guest memory layout. DXT formats are stored as 4x4 blocks exactly as D3D9 locks them.
export const TEXTURE_FORMATS=Object.freeze({21:{bytes:4,name:'A8R8G8B8'},22:{bytes:4,name:'X8R8G8B8'},23:{bytes:2,name:'R5G6B5'},25:{bytes:2,name:'A1R5G5B5'},26:{bytes:2,name:'A4R4G4B4'},28:{bytes:1,name:'A8'},50:{bytes:1,name:'L8'},51:{bytes:2,name:'A8L8'},0x31545844:{block:8,name:'DXT1'},0x33545844:{block:16,name:'DXT3'},0x35545844:{block:16,name:'DXT5'}});
export function levelLayout(format,width,height){
 const f=TEXTURE_FORMATS[format];if(!f)return null;
 if(f.block){const pitch=Math.max(1,Math.ceil(width/4))*f.block;return {pitch,size:pitch*Math.max(1,Math.ceil(height/4)),block:4};}
 return {pitch:width*f.bytes,size:width*f.bytes*height,block:1};
}
const INVALIDCALL=0x8876086c,NOINTERFACE=0x80004002,POINTER=0x80004003;
const IID_UNKNOWN='0000000000000000c000000000000046';
export function createResourceFactory({view,registerMethod,allocate,free=null,events,devicePointer=0,tableArena}){
 const put=(p,v)=>view.setUint32(p,v>>>0,true),get=p=>view.getUint32(p,true),valid=(p,n=4)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const guid=p=>valid(p,16)?Array.from(new Uint8Array(view.buffer,p,16),v=>v.toString(16).padStart(2,'0')).join(''):'';
 const objects=new Map();
 function define(kind,slots,iid,handlers){
  const table=tableArena(slots*4);
  const names=Object.keys(handlers);
  for(let slot=0;slot<slots;slot++)put(table+slot*4,registerMethod(kind+'.'+slot,a=>{
   const o=objects.get(a(0));
   if(!o||o.kind!==kind)return {value:POINTER,bytes:4};
   const handler=handlers[names[slot]];
   if(!handler)throw new Error('UNIMPLEMENTED_'+kind.toUpperCase()+'_METHOD: '+slot+' ('+names[slot]+')');
   return handler(o,a);
  }));
  return table;
 }
 const done=(value,args)=>({value:value>>>0,bytes:(args+1)*4});
 const common=(kind,iid)=>({
  QueryInterface:(o,a)=>{if(!valid(a(2)))return done(POINTER,2);put(a(2),0);if(![IID_UNKNOWN,iid].includes(guid(a(1))))return done(NOINTERFACE,2);o.refs++;put(a(2),o.pointer);return done(0,2);},
  AddRef:o=>done(++o.refs,0),
  Release:o=>{const n=--o.refs;if(!n){objects.delete(o.pointer);if(o.kind==='texture'){for(const level of o.levels){if(level.surface)objects.delete(level.surface.pointer);if(free)free(level.memory);}}events.push({resource:kind,operation:'release',pointer:o.pointer});}return done(n,0);},
  GetDevice:(o,a)=>{if(!valid(a(1)))return done(POINTER,1);if(!devicePointer)return done(INVALIDCALL,1);put(a(1),devicePointer);return done(0,1);},
  SetPrivateData:()=>{throw new Error('Private resource data unsupported');},
  GetPrivateData:()=>{throw new Error('Private resource data unsupported');},
  FreePrivateData:()=>{throw new Error('Private resource data unsupported');},
  SetPriority:(o,a)=>{const previous=o.priority||0;o.priority=a(1);return done(previous,1);},
  GetPriority:o=>done(o.priority||0,0),
  PreLoad:()=>done(0,0),
  GetType:o=>done(o.type,0)
 });
 const surfaceTable=define('surface',17,'0cfbaf3a9ff64429999948d8cb8e0a08',{...common('surface','0cfbaf3a9ff64429999948d8cb8e0a08'),
  GetContainer:()=>{throw new Error('Surface container lookup unsupported');},
  GetDesc:(o,a)=>{if(!valid(a(1),32))return done(POINTER,1);[o.format,o.type,o.usage,o.pool,0,0,o.width,o.height].forEach((v,i)=>put(a(1)+i*4,v));return done(0,1);},
  LockRect:(o,a)=>{if(!o.level)throw new Error('Surface locking unsupported');return lockLevel(o.level,a(1),a(2),a(3),3);},
  UnlockRect:o=>{if(!o.level)return done(INVALIDCALL,0);return unlockLevel(o.level,0);},
  GetDC:()=>{throw new Error('Surface device context unsupported');},
  ReleaseDC:()=>done(INVALIDCALL,1)
 });
 // D3DLOCKED_RECT {INT Pitch; void* pBits}; an optional RECT offsets pBits inside the level memory.
 function lockLevel(level,lockedRect,rect,flags,args){
  if(!valid(lockedRect,8))return done(POINTER,args);put(lockedRect,0);put(lockedRect+4,0);
  if(level.locked)return done(INVALIDCALL,args);
  let offset=0;
  if(rect){if(!valid(rect,16))return done(POINTER,args);const [left,top,right,bottom]=Array.from({length:4},(_,i)=>view.getInt32(rect+i*4,true));
   if(left<0||top<0||right>level.width||bottom>level.height||left>=right||top>=bottom||left%level.block||top%level.block)return done(INVALIDCALL,args);
   offset=(top/level.block)*level.pitch+(left/level.block)*(level.pitch/Math.max(1,Math.ceil(level.width/level.block)));}
  level.locked={flags,offset};put(lockedRect,level.pitch);put(lockedRect+4,level.memory+offset);return done(0,args);
 }
 function unlockLevel(level,args){if(!level.locked)return done(INVALIDCALL,args);level.locked=null;level.writes=(level.writes||0)+1;return done(0,args);}
 const writeSurfaceDesc=(a,o,width,height)=>{if(!valid(a,32))return false;[o.format,RESOURCE_TYPES.surface,o.usage,o.pool,0,0,width,height].forEach((v,i)=>put(a+i*4,v));return true;};
 const textureTable=define('texture',22,'2712c385e53d004f9b3af11ac38c18b5',{...common('texture','2712c385e53d004f9b3af11ac38c18b5'),
  SetLOD:(o,a)=>{const previous=o.lod;o.lod=Math.min(a(1),o.levels.length-1);return done(previous,1);},
  GetLOD:o=>done(o.lod,0),
  GetLevelCount:o=>done(o.levels.length,0),
  SetAutoGenFilterType:(o,a)=>{if(a(1)<1||a(1)>8)return done(INVALIDCALL,1);o.autoGenFilter=a(1);return done(0,1);},
  GetAutoGenFilterType:o=>done(o.autoGenFilter,0),
  GenerateMipSubLevels:o=>{o.mipRequests=(o.mipRequests||0)+1;return {value:0,bytes:0};},
  GetLevelDesc:(o,a)=>{const level=o.levels[a(1)];if(!level)return done(INVALIDCALL,2);return done(writeSurfaceDesc(a(2),o,level.width,level.height)?0:POINTER,2);},
  GetSurfaceLevel:(o,a)=>{if(!valid(a(2)))return done(POINTER,2);put(a(2),0);const level=o.levels[a(1)];if(!level)return done(INVALIDCALL,2);
   if(!level.surface)level.surface=instantiate('surface',surfaceTable,{type:RESOURCE_TYPES.surface,width:level.width,height:level.height,format:o.format,usage:o.usage,pool:o.pool,role:'texture level '+a(1),level,texture:o.pointer});else level.surface.refs++;
   put(a(2),level.surface.pointer);return done(0,2);},
  LockRect:(o,a)=>{const level=o.levels[a(1)];if(!level)return done(INVALIDCALL,4);return lockLevel(level,a(2),a(3),a(4),4);},
  UnlockRect:(o,a)=>{const level=o.levels[a(1)];if(!level)return done(INVALIDCALL,1);return unlockLevel(level,1);},
  AddDirtyRect:(o,a)=>{if(a(1)&&!valid(a(1),16))return done(POINTER,1);o.dirty=(o.dirty||0)+1;return done(0,1);}
 });
 const bufferHandlers=(kind,iid,descWriter)=>({...common(kind,iid),
  Lock:(o,a)=>{const offset=a(1),size=a(2)||o.size-offset,output=a(3);if(!valid(output))return done(POINTER,4);put(output,0);if(o.locked||offset>o.size||offset+size>o.size)return done(INVALIDCALL,4);o.locked={offset,size,flags:a(4)};put(output,o.memory+offset);return done(0,4);},
  Unlock:o=>{if(!o.locked)return done(INVALIDCALL,0);o.locked=null;return done(0,0);},
  GetDesc:(o,a)=>descWriter(o,a)
 });
 const vertexTable=define('vertexBuffer',14,'4b8aaafab4504ae89d6cd0b7b3dbd2e4',bufferHandlers('vertexBuffer','4b8aaafab4504ae89d6cd0b7b3dbd2e4',(o,a)=>{if(!valid(a(1),24))return done(POINTER,1);[o.format,o.type,o.usage,o.pool,o.size,o.fvf].forEach((v,i)=>put(a(1)+i*4,v));return done(0,1);}));
 const indexTable=define('indexBuffer',14,'87b4e5dc1a58df454c41a51f3b3a09a1',bufferHandlers('indexBuffer','87b4e5dc1a58df454c41a51f3b3a09a1',(o,a)=>{if(!valid(a(1),20))return done(POINTER,1);[o.format,o.type,o.usage,o.pool,o.size].forEach((v,i)=>put(a(1)+i*4,v));return done(0,1);}));
 function instantiate(kind,table,properties){
  const pointer=tableArena(4);put(pointer,table);
  const o={kind,pointer,refs:1,...properties};objects.set(pointer,o);const {levels,level,...summary}=properties;events.push({resource:kind,operation:'create',pointer,...summary});return o;
 }
 return {
  objects,
  surface:({width,height,format,usage,role})=>instantiate('surface',surfaceTable,{type:RESOURCE_TYPES.surface,width,height,format,usage,pool:0,role}),
  vertexBuffer:({size,usage,fvf,pool})=>instantiate('vertexBuffer',vertexTable,{type:RESOURCE_TYPES.vertexBuffer,size,usage,fvf,pool,format:0,memory:allocate(size),locked:null}),
  indexBuffer:({size,usage,format,pool})=>instantiate('indexBuffer',indexTable,{type:RESOURCE_TYPES.indexBuffer,size,usage,format,pool,memory:allocate(size),locked:null}),
  texture:({width,height,levels,usage,format,pool})=>{
   const chain=[];let w=width,h=height;
   while(chain.length<(levels||64)){const layout=levelLayout(format,w,h);if(!layout)throw new Error('Texture format without guest layout: '+format);chain.push({width:w,height:h,pitch:layout.pitch,size:layout.size,block:layout.block,memory:0,surface:null,locked:null});if(w===1&&h===1)break;w=Math.max(1,w>>1);h=Math.max(1,h>>1);}
   for(const level of chain)level.memory=allocate(level.size);
   return instantiate('texture',textureTable,{type:RESOURCE_TYPES.texture,width,height,format,usage,pool,levelCount:chain.length,bytes:chain.reduce((n,l)=>n+l.size,0),levels:chain,lod:0,autoGenFilter:1});
  },
  get:pointer=>objects.get(pointer)
 };
}
