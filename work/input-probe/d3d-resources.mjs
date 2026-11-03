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
export function createResourceFactory({view,registerMethod,allocate,free=null,events,devicePointer=0,tableArena,onRelease=null,readback=null,writeback=null}){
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
  Release:o=>{const n=--o.refs;if(!n){objects.delete(o.pointer);if(o.kind==='texture'){for(const level of o.levels){if(level.surface)objects.delete(level.surface.pointer);if(free)free(level.memory);}}events.push({resource:kind,operation:'release',pointer:o.pointer});if(onRelease)onRelease(o);}return done(n,0);},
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
  LockRect:(o,a)=>{if(o.level)return lockLevel(o.level,a(1),a(2),a(3),3);
   if(o.role!=='backbuffer'||!readback)throw new Error('Surface locking unsupported for '+o.role);
   // Backbuffer lock: the backend reads its pixels into a guest copy (X8R8G8B8, top-down) so the original can read them.
   if(!valid(a(1),8))return done(POINTER,3);put(a(1),0);put(a(1)+4,0);if(o.locked)return done(INVALIDCALL,3);
   if(!o.memory){o.memory=allocate(o.width*o.height*4);o.pitch=o.width*4;}
   let rect=null;if(a(2)){if(!valid(a(2),16))return done(POINTER,3);rect=Array.from({length:4},(_,i)=>view.getInt32(a(2)+i*4,true));if(rect[0]<0||rect[1]<0||rect[2]>o.width||rect[3]>o.height||rect[0]>=rect[2]||rect[1]>=rect[3])return done(INVALIDCALL,3);}
   const region=rect?{x:rect[0],y:rect[1],width:rect[2]-rect[0],height:rect[3]-rect[1]}:{x:0,y:0,width:o.width,height:o.height};
   const pixels=readback(region);const target=new Uint8Array(view.buffer,o.memory,o.width*o.height*4);
   if(pixels){for(let row=0;row<region.height;row++){const src=row*region.width*4,dst=(region.y+row)*o.pitch+region.x*4;for(let x=0;x<region.width;x++){target[dst+x*4]=pixels.data[src+x*4+2];target[dst+x*4+1]=pixels.data[src+x*4+1];target[dst+x*4+2]=pixels.data[src+x*4];target[dst+x*4+3]=255;}}}
   o.locked={flags:a(3),region,source:pixels?pixels.source:'no pixels'};events.push({resource:'surface',operation:'lock',pointer:o.pointer,role:o.role,region,flags:a(3),source:o.locked.source});
   put(a(1),o.pitch);put(a(1)+4,o.memory+region.y*o.pitch+region.x*4);return done(0,3);},
  UnlockRect:o=>{if(o.level)return unlockLevel(o.level,0);if(!o.locked)return done(INVALIDCALL,0);const lock=o.locked;o.locked=null;
   if(!(lock.flags&0x10)){const r=lock.region;
    if(writeback){const source=new Uint8Array(view.buffer,o.memory,o.width*o.height*4),rgba=new Uint8Array(r.width*r.height*4);
     for(let row=0;row<r.height;row++){const s0=(r.y+row)*o.pitch+r.x*4,d0=row*r.width*4;for(let x=0;x<r.width;x++){rgba[d0+x*4]=source[s0+x*4+2];rgba[d0+x*4+1]=source[s0+x*4+1];rgba[d0+x*4+2]=source[s0+x*4];rgba[d0+x*4+3]=255;}}
     writeback(r,rgba);o.writebacks=(o.writebacks||0)+1;if(o.writebacks<=4)events.push({resource:'surface',operation:'unlock',pointer:o.pointer,role:o.role,region:r,scope:'guest writes uploaded to the WebGL2 framebuffer'});}
    else events.push({resource:'surface',operation:'unlock',pointer:o.pointer,role:o.role,scope:'guest writes to the locked backbuffer copy are not uploaded; backend has no write-back'});}
   return done(0,0);},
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
 // D3DVERTEXELEMENT9: {WORD Stream; WORD Offset; BYTE Type; BYTE Method; BYTE Usage; BYTE UsageIndex}, terminated by D3DDECL_END (stream 0xff, type 17).
 const DECL_TYPE_SIZES={0:4,1:8,2:12,3:16,4:4,5:4,6:4,7:8,8:4,9:4,10:4,11:8,12:4,13:4,14:4,15:8,16:4};
 function parseElements(pointer){
  const elements=[];
  for(let i=0;i<=64;i++){const at=pointer+i*8;if(!valid(at,8))return null;const stream=view.getUint16(at,true),offset=view.getUint16(at+2,true),type=view.getUint8(at+4),method=view.getUint8(at+5),usage=view.getUint8(at+6),usageIndex=view.getUint8(at+7);
   if(stream===0xff&&type===17)return elements;
   if(stream>15||!(type in DECL_TYPE_SIZES)||method>6||usage>13)return null;elements.push({stream,offset,type,method,usage,usageIndex,size:DECL_TYPE_SIZES[type]});}
  return null;
 }
 const declarationTable=define('vertexDeclaration',5,'f2a9cec9b1f4714e8d7ed9bdcf3a6d4a',{
  QueryInterface:common('vertexDeclaration','f2a9cec9b1f4714e8d7ed9bdcf3a6d4a').QueryInterface,AddRef:o=>done(++o.refs,0),Release:common('vertexDeclaration','').Release,GetDevice:common('vertexDeclaration','').GetDevice,
  GetDeclaration:(o,a)=>{if(!valid(a(2)))return done(POINTER,2);put(a(2),o.elements.length+1);if(!a(1))return done(0,2);if(!valid(a(1),(o.elements.length+1)*8))return done(POINTER,2);
   o.elements.forEach((e,i)=>{const at=a(1)+i*8;view.setUint16(at,e.stream,true);view.setUint16(at+2,e.offset,true);[e.type,e.method,e.usage,e.usageIndex].forEach((v,k)=>view.setUint8(at+4+k,v));});const end=a(1)+o.elements.length*8;view.setUint16(end,0xff,true);view.setUint16(end+2,0,true);[17,0,0,0].forEach((v,k)=>view.setUint8(end+4+k,v));return done(0,2);}
 });
 // Shader bytecode: version token 0xFFFE#### (vertex) or 0xFFFF#### (pixel) ... 0x0000FFFF end token.
 function parseShader(pointer,kind){
  if(!valid(pointer,8))return null;const version=get(pointer),major=(version>>8)&0xff,minor=version&0xff,expected=kind==='vertexShader'?0xfffe:0xffff;if((version>>>16)!==expected)return null;
  let tokens=1;while(tokens<4096){const at=pointer+tokens*4;if(!valid(at))return null;tokens++;if(get(at)===0x0000ffff)return {version:major+'.'+minor,major,minor,bytes:tokens*4,tokens,data:new Uint8Array(view.buffer.slice(pointer,pointer+tokens*4))};}
  return null;
 }
 const shaderHandlers=kind=>({QueryInterface:common(kind,'').QueryInterface,AddRef:o=>done(++o.refs,0),Release:common(kind,'').Release,GetDevice:common(kind,'').GetDevice,
  GetFunction:(o,a)=>{if(!valid(a(2)))return done(POINTER,2);put(a(2),o.bytes);if(!a(1))return done(0,2);if(!valid(a(1),o.bytes))return done(POINTER,2);new Uint8Array(view.buffer,a(1),o.bytes).set(o.data);return done(0,2);}});
 const vertexShaderTable=define('vertexShader',5,'',shaderHandlers('vertexShader')),pixelShaderTable=define('pixelShader',5,'',shaderHandlers('pixelShader'));
 const bufferHandlers=(kind,iid,descWriter)=>({...common(kind,iid),
  Lock:(o,a)=>{const offset=a(1),size=a(2)||o.size-offset,output=a(3);if(!valid(output))return done(POINTER,4);put(output,0);if(o.locked||offset>o.size||offset+size>o.size)return done(INVALIDCALL,4);o.locked={offset,size,flags:a(4)};put(output,o.memory+offset);return done(0,4);},
  // dirty: byte range written since the backend last uploaded (union of locked ranges); backends may upload only that.
  Unlock:o=>{if(!o.locked)return done(INVALIDCALL,0);const l=o.locked;o.locked=null;o.writes=(o.writes||0)+1;const d=o.dirty;o.dirty=d?{lo:Math.min(d.lo,l.offset),hi:Math.max(d.hi,l.offset+l.size)}:{lo:l.offset,hi:l.offset+l.size};return done(0,0);},
  GetDesc:(o,a)=>descWriter(o,a)
 });
 const vertexTable=define('vertexBuffer',14,'4b8aaafab4504ae89d6cd0b7b3dbd2e4',bufferHandlers('vertexBuffer','4b8aaafab4504ae89d6cd0b7b3dbd2e4',(o,a)=>{if(!valid(a(1),24))return done(POINTER,1);[o.format,o.type,o.usage,o.pool,o.size,o.fvf].forEach((v,i)=>put(a(1)+i*4,v));return done(0,1);}));
 const indexTable=define('indexBuffer',14,'87b4e5dc1a58df454c41a51f3b3a09a1',bufferHandlers('indexBuffer','87b4e5dc1a58df454c41a51f3b3a09a1',(o,a)=>{if(!valid(a(1),20))return done(POINTER,1);[o.format,o.type,o.usage,o.pool,o.size].forEach((v,i)=>put(a(1)+i*4,v));return done(0,1);}));
 function instantiate(kind,table,properties){
  const pointer=tableArena(4);put(pointer,table);
  const o={kind,pointer,refs:1,...properties};objects.set(pointer,o);const {levels,level,data,...summary}=properties;events.push({resource:kind,operation:'create',pointer,...summary});return o;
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
  vertexDeclaration:pointer=>{const elements=parseElements(pointer);if(!elements)return null;return instantiate('vertexDeclaration',declarationTable,{type:0,elements,streams:[...new Set(elements.map(e=>e.stream))],summary:elements.map(e=>'s'+e.stream+'@'+e.offset+' t'+e.type+' u'+e.usage+'.'+e.usageIndex).join(', ')});},
  shader:(kind,pointer)=>{const parsed=parseShader(pointer,kind);if(!parsed)return null;const {data,...summary}=parsed;return instantiate(kind,kind==='vertexShader'?vertexShaderTable:pixelShaderTable,{type:0,...summary,data});},
  get:pointer=>objects.get(pointer)
 };
}
