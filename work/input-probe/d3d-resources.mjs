// Guest-visible Direct3D 9 resource objects: surfaces, vertex buffers and index buffers.
// Buffer contents live in guest memory so the original renderer can lock and fill them directly.
export const RESOURCE_TYPES=Object.freeze({surface:1,texture:3,vertexBuffer:6,indexBuffer:7});
const INVALIDCALL=0x8876086c,NOINTERFACE=0x80004002,POINTER=0x80004003;
const IID_UNKNOWN='0000000000000000c000000000000046';
export function createResourceFactory({view,registerMethod,allocate,events,devicePointer=0,tableArena}){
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
  Release:o=>{const n=--o.refs;if(!n){objects.delete(o.pointer);events.push({resource:kind,operation:'release',pointer:o.pointer});}return done(n,0);},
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
  LockRect:()=>{throw new Error('Surface locking unsupported');},
  UnlockRect:()=>done(INVALIDCALL,0),
  GetDC:()=>{throw new Error('Surface device context unsupported');},
  ReleaseDC:()=>done(INVALIDCALL,1)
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
  const o={kind,pointer,refs:1,...properties};objects.set(pointer,o);events.push({resource:kind,operation:'create',pointer,...properties});return o;
 }
 return {
  objects,
  surface:({width,height,format,usage,role})=>instantiate('surface',surfaceTable,{type:RESOURCE_TYPES.surface,width,height,format,usage,pool:0,role}),
  vertexBuffer:({size,usage,fvf,pool})=>instantiate('vertexBuffer',vertexTable,{type:RESOURCE_TYPES.vertexBuffer,size,usage,fvf,pool,format:0,memory:allocate(size),locked:null}),
  indexBuffer:({size,usage,format,pool})=>instantiate('indexBuffer',indexTable,{type:RESOURCE_TYPES.indexBuffer,size,usage,format,pool,memory:allocate(size),locked:null}),
  get:pointer=>objects.get(pointer)
 };
}
