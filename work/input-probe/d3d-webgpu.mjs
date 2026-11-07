// Direct3D 9 fixed-function device on WebGPU: the same backend interface as createDeviceBackend (d3d-device.mjs) so the
// translated game does not notice which one draws. Vertex layouts, the texture-stage combiners, lighting, fog and alpha
// test become WGSL generated per state combination (the same subset as d3d-geometry.mjs); blend, depth, cull and colour
// mask become cached render pipelines. Draws of one frame share one command encoder and render pass; Present copies the
// backbuffer to the canvas and submits. DXT textures upload as BC formats.
// The GPU device is created before the engine starts (WebGPU setup is asynchronous, the engine's calls are not).
import {cappedLog} from './capped-log.mjs';
import {TEXTURE_FORMATS} from './d3d-resources.mjs';
import {vertexLayout,decodeLevel,PRIMITIVES} from './d3d-geometry.mjs';

const IDENTITY=Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
// Per-draw uniforms (768 B: matrices, texture matrices, material, fog, alpha) and the light block (768 B: 8 D3D lights
// in camera space) are separate dynamic-offset bindings: the light block is written only when the device's light set
// or the view matrix changed, so a draw uploads 768 B instead of 1536 B (dynamic offsets align to 256 B).
const UNIFORM_STRIDE=768,UNIFORM_SLOTS=4096,LIGHT_STRIDE=768,LIGHT_SLOTS=1024,INDEX_RING=8<<20,UP_RING=4<<20;
// Render-state values the translator keeps (D3DRS_*): ZENABLE 7, ZWRITEENABLE 14, ZFUNC 23, ALPHABLENDENABLE 27,
// SRCBLEND 19, DESTBLEND 20, BLENDOP 171. Unlike WebGL nothing is applied immediately: pipelines read them per draw.
export function createStateStore(){
 const values=new Map([[7,1],[14,1],[23,4],[27,0],[19,2],[20,1],[171,1]]);let cached=null;
 function set(state,value){
  if(!values.has(state))throw new Error('Unsupported D3D render state '+state);
  if((state===7||state===14||state===27)&&value!==0&&value!==1)throw new Error('Unsupported boolean render state');
  if(state===23&&(!Number.isInteger(value)||value<1||value>8))throw new Error('Unsupported depth comparison');
  if((state===19||state===20)&&!BLEND[value])throw new Error('Unsupported blend factor');
  if(state===171&&!BLEND_OP[value])throw new Error('Unsupported blend operation');
  if(values.get(state)!==value){values.set(state,value);cached=null;}
 }
 return {set,supports:s=>values.has(s),snapshot:()=>cached||(cached=Object.freeze(Object.fromEntries(values)))};
}
const BLEND={1:'zero',2:'one',3:'src',4:'one-minus-src',5:'src-alpha',6:'one-minus-src-alpha',7:'dst-alpha',8:'one-minus-dst-alpha',9:'dst',10:'one-minus-dst',11:'src-alpha-saturated'};
const BLEND_OP={1:'add',2:'subtract',3:'reverse-subtract',4:'min',5:'max'};
const COMPARE=[null,'never','less','equal','less-equal','greater','not-equal','greater-equal','always'];
const TOPOLOGY={1:'point-list',2:'line-list',3:'line-strip',4:'triangle-list',5:'triangle-strip',6:'triangle-list'};
// Vertex attribute types (vertexLayout entries) to WebGPU formats and to WGSL expressions giving vec4f.
function attributeFormat(a){
 if(a.type==='FLOAT')return {format:['float32','float32x2','float32x3','float32x4'][a.size-1],wgsl:['f32','vec2f','vec3f','vec4f'][a.size-1]};
 if(a.type==='UNSIGNED_BYTE')return a.normalized?{format:'unorm8x4',wgsl:'vec4f'}:{format:'uint8x4',wgsl:'vec4u'};
 if(a.type==='SHORT')return a.normalized?{format:a.size===2?'snorm16x2':'snorm16x4',wgsl:a.size===2?'vec2f':'vec4f'}:{format:a.size===2?'sint16x2':'sint16x4',wgsl:a.size===2?'vec2i':'vec4i'};
 return null;
}
const toVec4=(name,wgsl,def)=>({f32:`vec4f(${name},0.0,0.0,1.0)`,vec2f:`vec4f(${name},0.0,1.0)`,vec3f:`vec4f(${name},1.0)`,vec4f:name,vec4u:`vec4f(${name})`,vec2i:`vec4f(vec2f(${name}),0.0,1.0)`,vec4i:`vec4f(${name})`}[wgsl]||def);
// Combiner (same ops as d3d-geometry.mjs) in WGSL.
const OPS={1:'disable',2:'a1',3:'a2',4:'a1*a2',5:'a1*a2*2.0',6:'a1*a2*4.0',7:'a1+a2',8:'a1+a2-vec4f(0.5)',9:'(a1+a2-vec4f(0.5))*2.0',10:'a1-a2',11:'a1+a2-a1*a2',12:'mix(a2,a1,vDiffuse.a)',13:'mix(a2,a1,tex.a)',14:'mix(a2,a1,u.factor.a)',16:'mix(a2,a1,cur.a)',
 18:'vec4f(a1.rgb+a1.a*a2.rgb,a1.a)',19:'vec4f(a1.rgb*a2.rgb+vec3f(a1.a),a1.a)',20:'vec4f(a1.rgb+(1.0-a1.a)*a2.rgb,a1.a)',21:'vec4f((vec3f(1.0)-a1.rgb)*a2.rgb+vec3f(a1.a),a1.a)',24:'vec4f(vec3f(4.0*dot(a1.rgb-vec3f(0.5),a2.rgb-vec3f(0.5))),4.0*dot(a1.rgb-vec3f(0.5),a2.rgb-vec3f(0.5)))',25:'a1*a2+a0',26:'a0*a1+(vec4f(1.0)-a0)*a2'};
const ARGS={0:'vDiffuse',1:'cur',2:'tex',3:'u.factor',4:'vSpecular',6:'u.factor'};
function arg(code,problems){const base=ARGS[code&0xf];if(base===undefined){problems.push('texture stage argument '+code);return 'cur';}let e=base;if(code&0x10)e='(vec4f(1.0)-'+e+')';if(code&0x20)e='vec4f('+e+'.a)';return e;}
function combiner(stages,problems){
 let src='';
 for(let s=0;s<stages.length;s++){const st=stages[s];const colorOp=st.colorOp,alphaOp=st.alphaOp;
  if(colorOp===1)break;
  if(!OPS[colorOp]){problems.push('stage '+s+' colour op '+colorOp);break;}
  if(!OPS[alphaOp]||alphaOp===1&&s===0){problems.push('stage '+s+' alpha op '+alphaOp);break;}
  const generated=st.coordIndex&0xffff0000,set=Math.min(st.coordIndex&0xffff,3);
  const source=generated===0?(st.transform?`vec4f(in.t${set},1.0,0.0)`:`vec4f(in.t${set},0.0,1.0)`):generated===0x10000?'vec4f(normalize(in.cnormal),1.0)':generated===0x20000?'vec4f(in.cpos,1.0)':generated===0x30000?'vec4f(reflect(normalize(in.cpos),normalize(in.cnormal)),1.0)':null;
  if(!source){problems.push('stage '+s+' generated texture coordinates 0x'+st.coordIndex.toString(16));break;}
  // D3D fixed function pads a 2D texture coordinate to (u,v,1,0) for the texture transform: the 2D translation sits
  // in the matrix's third row (_31,_32), as UE2's TexPanner/TexRotator/TexScaler write it (radar map and compass).
  const uv=st.transform?`(u.texMat[${s}]*${source}).xy`:`(${source}).xy`;
  // Every stage samples (uniform control flow); an unbound stage reads the 1x1 white texture.
  src+=` { let tex=textureSample(t${s},s${s},${uv});var a0=${arg(st.colorArg0,problems)};var a1=${arg(st.colorArg1,problems)};var a2=${arg(st.colorArg2,problems)};let c=(${OPS[colorOp]});`;
  src+=`a0=${arg(st.alphaArg0,problems)};a1=${arg(st.alphaArg1,problems)};a2=${arg(st.alphaArg2,problems)};let al=${alphaOp===1?'cur':'('+OPS[alphaOp]+')'};cur=clamp(vec4f(c.rgb,al.a),vec4f(0.0),vec4f(1.0)); }\n`;
 }
 return src;
}
const UNIFORMS=`struct U{matrix:mat4x4f,modelView:mat4x4f,texMat:array<mat4x4f,4>,factor:vec4f,globalAmbient:vec4f,matDiffuse:vec4f,matAmbient:vec4f,matEmissive:vec4f,
 fogColor:vec4f,fogParams:vec4f,screen:vec4f,misc:vec4f,alpha:vec4f};
struct L{lightType:array<vec4f,8>,lightDiffuse:array<vec4f,8>,lightAmbient:array<vec4f,8>,lightPosition:array<vec4f,8>,lightDirection:array<vec4f,8>,lightAttenuation:array<vec4f,8>};
@group(0) @binding(0) var<uniform> u:U;@group(0) @binding(1) var<uniform> lt:L;
@group(1) @binding(0) var t0:texture_2d<f32>;@group(1) @binding(1) var s0:sampler;@group(1) @binding(2) var t1:texture_2d<f32>;@group(1) @binding(3) var s1:sampler;
@group(1) @binding(4) var t2:texture_2d<f32>;@group(1) @binding(5) var s2:sampler;@group(1) @binding(6) var t3:texture_2d<f32>;@group(1) @binding(7) var s3:sampler;
struct V{@builtin(position) pos:vec4f,@location(0) diffuse:vec4f,@location(1) specular:vec4f,@location(2) t0:vec2f,@location(3) t1:vec2f,@location(4) t2:vec2f,@location(5) t3:vec2f,@location(6) cpos:vec3f,@location(7) cnormal:vec3f};`;
function shaderSource(attributes,stages,positionT,alphaTest,problems){
 const loc={position:0,positionT:0,normal:1,diffuse:2,specular:3,texcoord0:4,texcoord1:5,texcoord2:6,texcoord3:7};
 const inputs=[],get={};
 for(const a of attributes){const l=loc[a.name];if(l===undefined)continue;const f=attributeFormat(a);if(!f){problems.push('vertex type '+a.type);continue;}
  inputs.push(`@location(${l}) ${a.name}:${f.wgsl}`);get[a.name]=toVec4('v.'+a.name,f.wgsl,'vec4f(0.0)');if(a.bgra)get[a.name]=`(${get[a.name]}).zyxw`;}
 const pos=get.position||get.positionT||'vec4f(0.0,0.0,0.0,1.0)';
 const vs=`struct In{${inputs.join(',')||'@builtin(vertex_index) vi:u32'}};
fn lit(n:vec3f,p:vec3f,colour0:vec4f)->vec4f{
 let md=select(u.matDiffuse,colour0,u.misc.y>0.5);let ma=select(u.matAmbient,colour0,u.misc.z>0.5);
 var c=u.matEmissive.rgb+u.globalAmbient.rgb*ma.rgb;
 for(var i=0;i<8;i++){if(f32(i)>=u.misc.w){break;}let ty=lt.lightType[i].x;if(ty<0.5){continue;}var l:vec3f;var att=1.0;
  if(ty>2.5){l=-normalize(lt.lightDirection[i].xyz);}
  else{let d=lt.lightPosition[i].xyz-p;let dist=length(d);if(dist>lt.lightPosition[i].w){continue;}l=d/max(dist,1e-6);let la=lt.lightAttenuation[i];att=1.0/max(la.x+la.y*dist+la.z*dist*dist,1e-6);
   if(ty>1.5){let cosA=dot(-l,normalize(lt.lightDirection[i].xyz));let cosPhi=la.w;let cosTheta=lt.lightDirection[i].w;if(cosA<cosPhi){continue;}if(cosA<cosTheta){att*=(cosA-cosPhi)/max(cosTheta-cosPhi,1e-6);}}}
  c+=att*(lt.lightAmbient[i].rgb*ma.rgb+lt.lightDiffuse[i].rgb*md.rgb*max(dot(n,l),0.0));}
 return vec4f(clamp(c,vec3f(0.0),vec3f(1.0)),md.a);}
@vertex fn vs(v:In)->V{var o:V;let P=${pos};
 o.cpos=(u.modelView*vec4f(P.xyz,1.0)).xyz;o.cnormal=(u.modelView*vec4f(${get.normal?get.normal+'.xyz':'vec3f(0.0,0.0,1.0)'},0.0)).xyz;
 ${positionT?'let w=select(1.0,1.0/P.w,P.w>0.0);let ndc=vec2f(P.x/u.screen.x*2.0-1.0,1.0-P.y/u.screen.y*2.0);o.pos=vec4f(ndc*w,P.z*w,w);':'o.pos=u.matrix*vec4f(P.xyz,1.0);'}
 let c0=${get.diffuse||'vec4f(1.0)'};o.diffuse=select(c0,lit(normalize(o.cnormal),o.cpos,c0),u.misc.x>0.5);o.specular=${get.specular||'vec4f(0.0)'};
 o.t0=(${get.texcoord0||'vec4f(0.0)'}).xy;o.t1=(${get.texcoord1||'vec4f(0.0)'}).xy;o.t2=(${get.texcoord2||'vec4f(0.0)'}).xy;o.t3=(${get.texcoord3||'vec4f(0.0)'}).xy;return o;}`;
 const fs=`@fragment fn fs(in:V)->@location(0) vec4f{let vDiffuse=in.diffuse;let vSpecular=in.specular;var cur=vDiffuse;
${combiner(stages,problems)}
 ${alphaTest?'let af=i32(u.alpha.x);let ar=u.alpha.y;if(af==1||(af==2&&!(cur.a<ar))||(af==3&&!(cur.a==ar))||(af==4&&!(cur.a<=ar))||(af==5&&!(cur.a>ar))||(af==6&&!(cur.a!=ar))||(af==7&&!(cur.a>=ar))){discard;}':''}
 let fm=i32(u.fogParams.w);
 if(fm!=0){let depth=length(in.cpos);var f=1.0;if(fm==3){f=clamp((u.fogParams.y-depth)/max(u.fogParams.y-u.fogParams.x,1e-6),0.0,1.0);}else if(fm==1){f=exp(-u.fogParams.z*depth);}else{f=exp(-u.fogParams.z*u.fogParams.z*depth*depth);}
  cur=vec4f(mix(u.fogColor.rgb,cur.rgb,clamp(f,0.0,1.0)),cur.a);}
 return cur;}`;
 return UNIFORMS+'\n'+vs+'\n'+fs;
}

export async function createWebGPUContext(canvas,{log=()=>{}}={}){
 if(!navigator.gpu)return null;
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)return null;
 // a software adapter (CPU: fallback adapter, SwiftShader, llvmpipe) is far slower than WebGL2 on the real GPU
 {const i=adapter.info||{};if(adapter.isFallbackAdapter||i.isFallbackAdapter||/swiftshader|llvmpipe|lavapipe|software/i.test([i.vendor,i.architecture,i.description,i.device].join(' '))){log('[webgpu] software adapter ('+[i.vendor,i.description].filter(Boolean).join(' ')+'): using WebGL2');return null;}}
 if(!adapter.features.has('texture-compression-bc'))return null;// DXT textures need it; without it WebGL2 draws
 const device=await adapter.requestDevice({requiredFeatures:['texture-compression-bc']});
 const ctx=canvas.getContext('webgpu');if(!ctx){device.destroy();return null;}
 const info=adapter.info||{};const format=navigator.gpu.getPreferredCanvasFormat();
 const seen=new Set();device.addEventListener?.('uncapturederror',e=>{const m=String(e.error?.message||e.error);if(/is invalid due to a previous error/.test(m)||seen.size>40)return;const k=m.slice(0,160);if(seen.has(k))return;seen.add(k);log('[webgpu] '+m.slice(0,1200));});
 return {device,ctx,format,adapterInfo:[info.vendor,info.architecture,info.description].filter(Boolean).join(' ')};
}

export function createWebGPUBackend(canvas,gpu,{events=cappedLog(),log=()=>{}}={}){
 const {device,ctx,format}=gpu;const queue=device.queue;let lost=false,disposed=false;
 device.lost?.then(i=>{lost=true;log('[webgpu] device lost: '+(i?.message||''));});
 const W=canvas.width,H=canvas.height;
 ctx.configure({device,format,alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST});
 // The backbuffer is our own texture (same format as the canvas) so Present is a copy and readbacks stay possible.
 const color=device.createTexture({size:[W,H],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
 const depth=device.createTexture({size:[W,H],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT});
 const colorView=color.createView(),depthView=depth.createView();
 const states=createStateStore();
 const uniformBuffer=device.createBuffer({size:UNIFORM_STRIDE*UNIFORM_SLOTS,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const lightBuffer=device.createBuffer({size:LIGHT_STRIDE*LIGHT_SLOTS,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const indexRing=device.createBuffer({size:INDEX_RING,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});
 const upRing=device.createBuffer({size:UP_RING,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
 const uniformLayout=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:'uniform',hasDynamicOffset:true,minBindingSize:UNIFORM_STRIDE}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:'uniform',hasDynamicOffset:true,minBindingSize:LIGHT_STRIDE}}]});
 const textureLayout=device.createBindGroupLayout({entries:[0,1,2,3].flatMap(i=>[{binding:i*2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:'float'}},{binding:i*2+1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}}])});
 const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[uniformLayout,textureLayout]});
 const uniformGroup=device.createBindGroup({layout:uniformLayout,entries:[{binding:0,resource:{buffer:uniformBuffer,size:UNIFORM_STRIDE}},{binding:1,resource:{buffer:lightBuffer,size:LIGHT_STRIDE}}]});
 const white=device.createTexture({size:[1,1],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});queue.writeTexture({texture:white},new Uint8Array([255,255,255,255]),{bytesPerRow:4},[1,1]);
 const whiteView=white.createView();
 const sources=new Map(),modules=new Map(),pipelines=new Map(),buffers=new Map(),textures=new Map(),samplers=new Map(),texGroups=new Map();
 let submitId=0;const retired=[],bufferPool=new Map();
 let encoder=null,pass=null,pendingClear=null,uniformSlot=0,indexCursor=0,upCursor=0,frame=0,lastReadback=null,readbackPending=false;
 const uStage=new Float32Array(UNIFORM_STRIDE/4*UNIFORM_SLOTS);let uData=uStage.subarray(0,UNIFORM_STRIDE/4);
 // slot 0 of the light block stays zero (draws without lighting bind it); lightSlot counts the written slots of this submit
 const lStage=new Float32Array(LIGHT_STRIDE/4*LIGHT_SLOTS);let lightSlot=1,lightOffset=0;const skippedWhy=new Map();let textureIds=0;let drawsThisFrame=0;

 function beginPass(){
  if(pass)return pass;encoder??=device.createCommandEncoder();
  const c=pendingClear;pendingClear=null;
  pass=encoder.beginRenderPass({colorAttachments:[{view:colorView,loadOp:c&&c.color?'clear':'load',storeOp:'store',clearValue:c&&c.color?c.color:{r:0,g:0,b:0,a:1}}],
   depthStencilAttachment:{view:depthView,depthLoadOp:c&&c.depth!==undefined?'clear':'load',depthStoreOp:'store',depthClearValue:c&&c.depth!==undefined?c.depth:1}});
  resetPassState();return pass;
 }
 function endPass(){if(pass){pass.end();pass=null;}}
 function uploadUniforms(){if(uniformSlot)queue.writeBuffer(uniformBuffer,0,uStage.buffer,0,uniformSlot*UNIFORM_STRIDE);if(lightSlot>1)queue.writeBuffer(lightBuffer,0,lStage.buffer,0,lightSlot*LIGHT_STRIDE);}
 // GPU objects freed or replaced while the current command encoder may still use them are destroyed (buffers: pooled)
 // only after that encoder is submitted.
 function retire(kind,obj,size,usage){retired.push({kind,obj,size,usage});}
 function afterSubmit(){submitId++;for(const r of retired){if(r.kind==='buffer'){const k=r.size+':'+r.usage;let l=bufferPool.get(k);if(!l)bufferPool.set(k,l=[]);if(l.length<32)l.push(r.obj);else r.obj.destroy();}else r.obj.destroy();}retired.length=0;}
 function newBuffer(size,usage){const l=bufferPool.get(size+':'+usage);return l&&l.length?l.pop():device.createBuffer({size,usage});}
 function flush(){endPass();if(encoder){uploadUniforms();queue.submit([encoder.finish()]);encoder=null;afterSubmit();}uniformSlot=0;indexCursor=0;upCursor=0;lightSlot=1;lastLights=null;}
 function uniformOffset(){if(uniformSlot>=UNIFORM_SLOTS){flush();}return (uniformSlot++)*UNIFORM_STRIDE;}

 // lo..hi: bytes of the buffer this draw reads. queue.writeBuffer runs before every command of the next submit, so a
 // rewrite of bytes that an earlier draw of the same submit reads gets a fresh GPU buffer (whole content from guest memory).
 function gpuBuffer(resource,heap,usage,lo0,hi0){
  let e=buffers.get(resource.pointer);const version=resource.writes||0;const size=(resource.size+3)&~3;usage|=GPUBufferUsage.COPY_DST;
  if(!e||e.size<size){if(e)retire('buffer',e.buffer,e.size,e.usage);e={buffer:newBuffer(size,usage),size,usage,version:-1,usedSubmit:-1,usedLo:0,usedHi:0};buffers.set(resource.pointer,e);}
  if(e.version!==version){
   // Only the bytes locked since the last upload (whole buffer the first time), widened to 4-byte alignment.
   const d=e.version<0?null:resource.dirty;let lo=0,hi=size;if(d){lo=d.lo&~3;hi=Math.min(size,(d.hi+3)&~3);}
   resource.dirty=null;
   // A partial snapshot has no valid bytes outside its recorded interval.
   // On a new version, conservatively rebuild it unless the overlap path below
   // creates another independent snapshot for this draw.
   if(e.partial){lo=0;hi=size;e.partial=false;}
   if(e.usedSubmit===submitId&&lo<e.usedHi&&hi>e.usedLo){
    retire('buffer',e.buffer,e.size,e.usage);e.buffer=newBuffer(e.size,e.usage);e.usedSubmit=-1;
    // Preserve prior draws with a fresh buffer, but copy only what this draw reads.
    lo=Math.max(0,(lo0|0)&~3);hi=Math.min(size,hi0===undefined?size:(Math.ceil(hi0)+3)&~3);
    e.partial=true;e.validLo=lo;e.validHi=hi;
   }
   if(hi>lo){if(hi>resource.size){const pad=new Uint8Array(hi-lo);pad.set(new Uint8Array(heap,resource.memory+lo,resource.size-lo));queue.writeBuffer(e.buffer,lo,pad);}
    else queue.writeBuffer(e.buffer,lo,heap,resource.memory+lo,hi-lo);}
   e.version=version;}
  const ulo=Math.max(0,lo0|0),uhi=Math.min(size,hi0===undefined?size:Math.ceil(hi0));
  if(e.partial){
   // Another draw may read more of the same unchanged version. Upload that
   // missing interval before submit; already-recorded draws see identical bytes.
   const lo=ulo&~3,hi=Math.min(size,(uhi+3)&~3);
   const upload=(a,b)=>{if(b<=a)return;if(b>resource.size){const pad=new Uint8Array(b-a);pad.set(new Uint8Array(heap,resource.memory+a,Math.max(0,resource.size-a)));queue.writeBuffer(e.buffer,a,pad);}else queue.writeBuffer(e.buffer,a,heap,resource.memory+a,b-a);};
   if(lo<e.validLo)upload(lo,e.validLo);
   if(hi>e.validHi)upload(e.validHi,hi);
   e.validLo=Math.min(lo,e.validLo);e.validHi=Math.max(hi,e.validHi);
  }
  if(e.usedSubmit!==submitId){e.usedSubmit=submitId;e.usedLo=ulo;e.usedHi=uhi;}else{if(ulo<e.usedLo)e.usedLo=ulo;if(uhi>e.usedHi)e.usedHi=uhi;}
  return e.buffer;
 }
 function gpuTexture(resource,heap,problems){
  let e=textures.get(resource.pointer);const version=resource.levels.reduce((n,l)=>n+(l.writes||0),0);
  const f=TEXTURE_FORMATS[resource.format];if(!f){problems.push('texture format '+resource.format);return null;}
  const bc=f.block?{DXT1:['bc1-rgba-unorm',8],DXT3:['bc2-rgba-unorm',16],DXT5:['bc3-rgba-unorm',16]}[f.name]:null;
  if(f.block&&!bc){problems.push('texture format '+f.name);return null;}
  const base=resource.levels[0];
  if(bc&&((base.width&3)||(base.height&3))){problems.push('BC texture '+base.width+'x'+base.height+' not a multiple of 4');return null;}
  if(!e||e.format!==resource.format||e.width!==base.width||e.height!==base.height||e.levels!==resource.levels.length){
   if(e)retire('texture',e.texture);const texture=device.createTexture({size:[base.width,base.height],mipLevelCount:resource.levels.length,format:bc?bc[0]:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
   e={texture,view:texture.createView(),format:resource.format,width:base.width,height:base.height,levels:resource.levels.length,version:-1,id:++textureIds,usedSubmit:-1};textures.set(resource.pointer,e);}
  if(e.version!==version){
   if(e.usedSubmit===submitId)flush();
   for(let i=0;i<resource.levels.length;i++){const lv=resource.levels[i];const d=decodeLevel(resource.format,lv,heap);if(!d){problems.push('texture format '+resource.format);return null;}
    if(bc){const bw=Math.max(1,Math.ceil(lv.width/4)),bh=Math.max(1,Math.ceil(lv.height/4));queue.writeTexture({texture:e.texture,mipLevel:i},d.data,{bytesPerRow:bw*bc[1],rowsPerImage:bh},[bw*4,bh*4]);}
    else queue.writeTexture({texture:e.texture,mipLevel:i},d.data,{bytesPerRow:lv.width*4,rowsPerImage:lv.height},[lv.width,lv.height]);}
   e.version=version;e.id=++textureIds;}
  e.usedSubmit=submitId;return e;
 }
 function sampler(s,levels){
  const mip=levels>1?s.mipFilter:0;const key=s.code!==undefined?(s.code&0xfff)|(mip&7)<<12:[s.addressU,s.addressV,s.magFilter,s.minFilter,mip].join(',');let x=samplers.get(key);
  if(!x){const wrap=v=>({1:'repeat',2:'mirror-repeat',3:'clamp-to-edge',4:'clamp-to-edge'}[v]||'repeat');
   x=device.createSampler({addressModeU:wrap(s.addressU),addressModeV:wrap(s.addressV),magFilter:s.magFilter>=2?'linear':'nearest',minFilter:s.minFilter>=2?'linear':'nearest',mipmapFilter:mip===2?'linear':'nearest',lodMaxClamp:mip===0?0:32,maxAnisotropy:1});x.id=samplers.size;samplers.set(key,x);}
  return x;
 }
 const DEFAULT_SAMPLER={addressU:1,addressV:1,magFilter:2,minFilter:2,mipFilter:0,code:1|1<<3|2<<6|2<<9};const defaultSampler=()=>sampler(DEFAULT_SAMPLER,1);
 // Blend, depth, cull and colour mask states packed into one number for the pipeline key.
 const packStates=rs=>{const blendOn=rs[27]?1:0,zOn=rs[7]!==0?1:0;return blendOn|(blendOn?((rs[19]&15)<<1|(rs[20]&15)<<5|(rs[171]&7)<<9):0)|zOn<<12|(zOn?((rs[14]?1:0)<<13|(rs[23]&15)<<14):0)|((rs[22]??3)&3)<<18|((rs[168]??15)&15)<<20;};
 function pipeline(genId,code,layout,topology,stripFormat,rs){
  const blendOn=!!rs[27],zOn=rs[7]!==0,cull=rs[22]??3,mask=rs[168]??15;
  const pkey=genId+'|'+layout.id+'|'+topology+(stripFormat||'')+'|'+packStates(rs);
  let p=pipelines.get(pkey);if(p)return p;
  let module=modules.get(code);if(!module){module=device.createShaderModule({code});modules.set(code,module);}
  const blend=blendOn?{color:{srcFactor:BLEND[rs[19]]||'one',dstFactor:BLEND[rs[20]]||'zero',operation:BLEND_OP[rs[171]]||'add'},alpha:{srcFactor:BLEND[rs[19]]?.replace('src','src-alpha').replace('src-alpha-alpha','src-alpha').replace('dst','dst-alpha').replace('dst-alpha-alpha','dst-alpha')||'one',dstFactor:BLEND[rs[20]]?.replace('src','src-alpha').replace('src-alpha-alpha','src-alpha').replace('dst','dst-alpha').replace('dst-alpha-alpha','dst-alpha')||'zero',operation:BLEND_OP[rs[171]]||'add'}}:undefined;
  p=device.createRenderPipeline({layout:pipelineLayout,vertex:{module,entryPoint:'vs',buffers:layout.buffersLayout},
   fragment:{module,entryPoint:'fs',targets:[{format,blend,writeMask:mask&15}]},
   primitive:{topology,stripIndexFormat:stripFormat||undefined,cullMode:cull===1?'none':'back',frontFace:cull===2?'ccw':'cw'},
   depthStencil:{format:'depth24plus',depthWriteEnabled:zOn&&!!rs[14],depthCompare:zOn?(COMPARE[rs[23]]||'less-equal'):'always'}});
  pipelines.set(pkey,p);return p;
 }
 const bitsU=new Uint32Array(1),bitsF=new Float32Array(bitsU.buffer);const bits=v=>{bitsU[0]=v>>>0;return bitsF[0];};
 const transformPoint=(m,v)=>[v[0]*m[0]+v[1]*m[4]+v[2]*m[8]+m[12],v[0]*m[1]+v[1]*m[5]+v[2]*m[9]+m[13],v[0]*m[2]+v[1]*m[6]+v[2]*m[10]+m[14]];
 const transformDirection=(m,v)=>[v[0]*m[0]+v[1]*m[4]+v[2]*m[8],v[0]*m[1]+v[1]*m[5]+v[2]*m[9],v[0]*m[2]+v[1]*m[6]+v[2]*m[10]];


 // Vertex layouts and texture-stage descriptions change rarely. Layouts are cached per stream array (the device keeps
 // one array until SetStreamSource) and declaration / FVF; each carries its WebGPU buffer layouts and problems once.
 // Stage descriptions are re-keyed only when the device's stagesVersion or the bound-texture mask changes.
 const LOC={position:0,positionT:0,normal:1,diffuse:2,specular:3,texcoord0:4,texcoord1:5,texcoord2:6,texcoord3:7};
 // Layouts: per declaration (elements identity) or FVF+stride, matched by the strides of the streams the declaration
 // names (the device replaces its streams array at every SetStreamSource, so no cache is keyed by that array).
 const layoutsByDecl=new Map(),declStreams=new WeakMap();const ZERO_STREAM=[0];let layoutIds=0;
 function buildLayout(payload,streams){
  const l=vertexLayout({fvf:payload.fvf,elements:payload.elements,stride:payload.stride,strides:streams.map(st=>st&&st.buffer?st.stride:undefined)});
  l.positionT=l.attributes.some(a=>a.name==='positionT');l.key=JSON.stringify([l.attributes.map(a=>[a.name,a.type,a.size,!!a.normalized,!!a.bgra]),l.positionT]);l.id=++layoutIds;
  l.used=[...new Set(l.attributes.map(a=>a.stream))].sort((a,b)=>a-b);
  l.buffersLayout=l.used.map(si=>{const st=streams[si];if(!st||!st.buffer){l.problems.push('vertex stream '+si+' unbound');return null;}if(st.stride&3||st.stride>2048){l.problems.push('vertex stride '+st.stride);return null;}
   return {arrayStride:st.stride,attributes:l.attributes.filter(a=>a.stream===si&&LOC[a.name]!==undefined).map(a=>({shaderLocation:LOC[a.name],offset:a.offset,format:attributeFormat(a)?.format}))};});
  return l;
 }
 function layoutFor(payload,streams){
  const el=payload.elements;const decl=el&&typeof el==='object';const k=decl?el:payload.fvf+'|'+payload.stride;
  let list=layoutsByDecl.get(k);if(!list){list=[];layoutsByDecl.set(k,list);}
  let ds=ZERO_STREAM;if(decl){ds=declStreams.get(el);if(!ds){ds=[...new Set(el.map(e=>e.stream))];declStreams.set(el,ds);}}
  outer:for(const l of list){const sig=l.sig;for(let i=0;i<ds.length;i++){const st=streams[ds[i]];if((st&&st.buffer?st.stride:undefined)!==sig[i])continue outer;}return l;}
  const l=buildLayout(payload,streams);l.sig=ds.map(si=>{const st=streams[si];return st&&st.buffer?st.stride:undefined;});list.push(l);if(list.length>64)list.shift();return l;
 }
 const stageInfoByKey=new Map();let lastStagesVersion=-1,lastStagesMask=-1,lastStagesInfo=null;
 function stagesFor(payload){
  let mask=0;for(let s=0;s<4;s++)if(payload.textures[s])mask|=1<<s;
  const v=payload.stagesVersion;if(v!==undefined&&v===lastStagesVersion&&mask===lastStagesMask)return lastStagesInfo;
  const obj=payload.stages;const stages=[];let k='';
  for(let s=0;s<4;s++){const st=obj[s]||{};const bound=!!(mask&(1<<s));const x={colorOp:st[1]??(s===0?4:1),colorArg1:st[2]??2,colorArg2:st[3]??1,colorArg0:st[26]??1,alphaOp:st[4]??(s===0?2:1),alphaArg1:st[5]??2,alphaArg2:st[6]??1,alphaArg0:st[27]??1,coordIndex:st[11]??s,transform:(st[24]??0)!==0,bound};stages.push(x);
   k+=x.colorOp+','+x.colorArg0+','+x.colorArg1+','+x.colorArg2+','+x.alphaOp+','+x.alphaArg0+','+x.alphaArg1+','+x.alphaArg2+','+x.coordIndex+(x.transform?'t':'')+(x.bound?'b':'')+'|';}
  let info=stageInfoByKey.get(k);if(!info){info={stages,key:k};stageInfoByKey.set(k,info);}
  if(v!==undefined){lastStagesVersion=v;lastStagesMask=mask;lastStagesInfo=info;}
  return info;
 }
 // Pass-local state: WebGPU validates every set*; the engine draws runs of the same material, so a setting equal to
 // the pass's current one is not sent again (beginPass resets the tracking).
 let curPipeline=null,curGroup=null,curVp=null,curSc0=-1,curSc1=-1,curSc2=-1,curSc3=-1,curIB=null,curIF=null;const curVB=[null,null,null,null],curVO=[0,0,0,0];const offArr=[0,0];
 function resetPassState(){curPipeline=null;curGroup=null;curVp=null;curSc0=-1;curIB=null;curVB[0]=curVB[1]=curVB[2]=curVB[3]=null;}
 const bindViewport=(p,vp)=>{if(vp===curVp)return;const vx=Math.max(0,vp.x),vy=Math.max(0,vp.y),vw=Math.max(1,Math.min(W-vx,vp.width)),vh=Math.max(1,Math.min(H-vy,vp.height));p.setViewport(vx,vy,vw,vh,Math.max(0,Math.min(1,vp.minZ)),Math.max(0,Math.min(1,vp.maxZ)));curVp=vp;};
 const bindScissor=(p,x,y,w,h)=>{if(x===curSc0&&y===curSc1&&w===curSc2&&h===curSc3)return;p.setScissorRect(x,y,w,h);curSc0=x;curSc1=y;curSc2=w;curSc3=h;};
 const bindVertex=(p,slot,buf,off)=>{if(curVB[slot]===buf&&curVO[slot]===off)return;p.setVertexBuffer(slot,buf,off);curVB[slot]=buf;curVO[slot]=off;};
 // Matrices: world x view and x projection are recomputed only when the device's transform set changed.
 const mMV=new Float32Array(16),mC=new Float32Array(16);let lastTransforms=null;
 const mul=(a,b,r)=>{for(let i=0;i<4;i++){const a0=a[i*4],a1=a[i*4+1],a2=a[i*4+2],a3=a[i*4+3];r[i*4]=a0*b[0]+a1*b[4]+a2*b[8]+a3*b[12];r[i*4+1]=a0*b[1]+a1*b[5]+a2*b[9]+a3*b[13];r[i*4+2]=a0*b[2]+a1*b[6]+a2*b[10]+a3*b[14];r[i*4+3]=a0*b[3]+a1*b[7]+a2*b[11]+a3*b[15];}};
 // Lights in camera space: recomputed only when the device's light set or the view matrix changed.
 let lastLights=null,lastLightView=null,lightCount=0;
 // Returns the byte offset of the light slot for (lights, view); a new slot is written only when either changed
 // (or after a submit, which may reuse the slots).
 function lightsFor(lights,view){
  if(lights===lastLights&&view===lastLightView)return lightOffset;
  if(lightSlot>=LIGHT_SLOTS)flush();
  lastLights=lights;lastLightView=view;lightOffset=(lightSlot++)*LIGHT_STRIDE;const lightBlock=lStage.subarray(lightOffset/4,lightOffset/4+192);lightBlock.fill(0);lightCount=0;
  for(let i=0;i<8&&i<lights.length;i++){const l=lights[i];lightCount=i+1;if(!l||!l.enabled)continue;const d=l.data;lightBlock[i*4]=d[0];
   for(let k=0;k<4;k++){lightBlock[32+i*4+k]=d[1+k];lightBlock[64+i*4+k]=d[9+k];}
   const p=transformPoint(view,d.slice(13,16));lightBlock[96+i*4]=p[0];lightBlock[96+i*4+1]=p[1];lightBlock[96+i*4+2]=p[2];lightBlock[96+i*4+3]=d[19];
   const dir=transformDirection(view,d.slice(16,19));lightBlock[128+i*4]=dir[0];lightBlock[128+i*4+1]=dir[1];lightBlock[128+i*4+2]=dir[2];lightBlock[128+i*4+3]=Math.cos(d[24]/2);
   lightBlock[160+i*4]=d[21];lightBlock[160+i*4+1]=d[22];lightBlock[160+i*4+2]=d[23];lightBlock[160+i*4+3]=Math.cos(d[25]/2);}
  return lightOffset;
 }
 const setArgb=(o,v)=>{uData[o]=((v>>>16)&255)/255;uData[o+1]=((v>>>8)&255)/255;uData[o+2]=(v&255)/255;uData[o+3]=(v>>>24)/255;};
 const NO_LIGHTS=[];let genIds=0;
 function draw(payload){
  const problems=[];const record={type:payload.type,primitives:payload.primitives,problems,backend:'webgpu'};
  if(payload.shaders&&(payload.shaders.vertex||payload.shaders.pixel))problems.push('programmable shaders bound');
  const streams=payload.streams||[{buffer:payload.vertexBuffer,offset:payload.vertexOffset||0,stride:payload.stride}];
  const layout=layoutFor(payload,streams);if(layout.problems.length)problems.push(...layout.problems);
  const positionT=layout.positionT;
  const {stages,key:stageKey}=stagesFor(payload);
  const prim=PRIMITIVES[payload.type];if(!prim)problems.push('primitive type '+payload.type);
  const rs=payload.renderStates;const alphaFunc=rs[15]?(rs[25]??8):8;const alphaTest=alphaFunc!==8;
  const key=layout.key+'#'+stageKey+(alphaTest?'#a':'');
  let gen=sources.get(key);if(!gen){const pr=[];gen={src:shaderSource(layout.attributes,stages,positionT,alphaTest,pr),problems:pr,id:++genIds};sources.set(key,gen);}
  const src=gen.src;if(gen.problems.length)problems.push(...gen.problems);
  const used=layout.used;
  if(problems.length||!prim){record.skipped=true;for(const q of problems)skippedWhy.set(q,(skippedWhy.get(q)||0)+1);events.push(record);return record;}
  const count=prim.count(payload.primitives);if(count<=0){record.skipped=true;events.push(record);return record;}
  // Textures and samplers for the four stages (unbound: white).
  const views=[],smps=[];let gkey='';
  for(let s=0;s<4;s++){const tex=payload.textures[s];if(tex){const e=gpuTexture(tex.resource,payload.heap,problems);if(!e){record.skipped=true;events.push(record);return record;}views.push(e);const sm=sampler(tex.sampler,tex.resource.levels.length);smps.push(sm);gkey+=e.id+':'+sm.id+'|';}else{views.push(null);const sm=defaultSampler();smps.push(sm);gkey+='w:'+sm.id+'|';}}
  let tg=texGroups.get(gkey);
  if(!tg){tg=device.createBindGroup({layout:textureLayout,entries:[0,1,2,3].flatMap(i=>[{binding:i*2,resource:views[i]?views[i].view:whiteView},{binding:i*2+1,resource:smps[i]}])});if(texGroups.size>4096)texGroups.clear();texGroups.set(gkey,tg);}
  // Topology; fans become triangle lists through generated indices.
  const fan=payload.type===6;let topology=TOPOLOGY[payload.type],stripFormat=null;
  const wide=payload.indexBuffer&&payload.indexBuffer.format===102;
  if(payload.indexBuffer&&(topology==='triangle-strip'||topology==='line-strip'))stripFormat=wide?'uint32':'uint16';
  const pl=pipeline(gen.id,src,layout,topology,stripFormat,rs);
  // Uniforms
  const t=payload.transforms;
  if(t!==lastTransforms){mul(t.world||IDENTITY,t.view||IDENTITY,mMV);mul(mMV,t.projection||IDENTITY,mC);lastTransforms=t;}
  if(fan&&indexCursor+payload.primitives*12>INDEX_RING)flush();
  const off=uniformOffset();uData=uStage.subarray(off/4,off/4+UNIFORM_STRIDE/4);uData.fill(0,0,136);uData.set(mC,0);uData.set(mMV,16);for(let s=0;s<4;s++)if(stages[s].transform)uData.set(t['texture'+s]||IDENTITY,32+s*16);else{uData[32+s*16]=1;uData[37+s*16]=1;uData[42+s*16]=1;uData[47+s*16]=1;}
  setArgb(96,(rs[60]??0xffffffff)>>>0);
  const lighting=rs[137]!==undefined?!!rs[137]:true;const hasDiffuse=layout.hasDiffuse??(layout.hasDiffuse=layout.attributes.some(a=>a.name==='diffuse'));
  const material=payload.material||[1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0];const colourVertex=rs[145]!==undefined?!!rs[145]:true;
  const source=(state,fallback)=>colourVertex&&hasDiffuse?(rs[state]??fallback):0;
  setArgb(100,rs[139]??0);for(let k=0;k<8;k++)uData[104+k]=material[k];for(let k=0;k<4;k++)uData[112+k]=material[12+k];
  const fogMode=rs[28]?((rs[35]??0)||(rs[140]??0)):0;setArgb(116,rs[34]??0);uData[120]=bits(rs[36]??0);uData[121]=bits(rs[37]??0x3f800000);uData[122]=bits(rs[38]??0x3f800000);uData[123]=fogMode;
  uData[124]=W;uData[125]=H;
  const lights=lighting?(payload.lights||NO_LIGHTS):NO_LIGHTS;
  let loff=0;if(lighting&&lights.length)loff=lightsFor(lights,t.view||IDENTITY);else lightCount=0;
  uData[128]=lighting?1:0;uData[129]=source(148,1)===1?1:0;uData[130]=source(150,0)===1?1:0;uData[131]=lighting?Math.min(8,lights.length):0;
  uData[132]=alphaFunc;uData[133]=((rs[24]??0)&255)/255;
  // Byte ranges read by this draw (vertex streams from the vertex range, index buffer from the index range).
  const first=payload.indexBuffer?(payload.baseVertex|0)+(payload.minIndex|0):(payload.startVertex|0),nv=payload.indexBuffer?(payload.vertices|0):count;
  const vbufs=used.map(si=>{const st=streams[si];const o=st.offset||0;return gpuBuffer(st.buffer,payload.heap,GPUBufferUsage.VERTEX,o+first*st.stride,o+(first+nv)*st.stride);});
  const isz=wide?4:2;const ibuf=payload.indexBuffer?gpuBuffer(payload.indexBuffer,payload.heap,GPUBufferUsage.INDEX,(payload.startIndex|0)*isz,((payload.startIndex|0)+(fan?payload.primitives+2:count))*isz):null;
  let p=beginPass();
  const vp=payload.viewport;
  const bindAll=p=>{if(curPipeline!==pl){p.setPipeline(pl);curPipeline=pl;}offArr[0]=off;offArr[1]=loff;p.setBindGroup(0,uniformGroup,offArr);if(curGroup!==tg){p.setBindGroup(1,tg);curGroup=tg;}
   bindViewport(p,vp);
   if(rs[174]&&payload.scissor){const [l,tp,r,b]=payload.scissor;const sx=Math.max(0,Math.min(W,l)),sy=Math.max(0,Math.min(H,tp));bindScissor(p,sx,sy,Math.max(0,Math.min(W,r)-sx),Math.max(0,Math.min(H,b)-sy));}else bindScissor(p,0,0,W,H);
   for(let slot=0;slot<used.length;slot++)bindVertex(p,slot,vbufs[slot],streams[used[slot]].offset||0);};
  if(fan){// D3D fan (v0, v1..vn) -> list (0,i,i+1)
   const n=payload.primitives;const idx=new Uint32Array(n*3);let src=null;
   if(payload.indexBuffer){const ib=payload.indexBuffer;const bytes=new DataView(payload.heap,ib.memory,ib.size);const at=k=>wide?bytes.getUint32((payload.startIndex+k)*4,true):bytes.getUint16((payload.startIndex+k)*2,true);src=at;}
   for(let i=0;i<n;i++){const g=k=>src?src(k):(payload.startVertex||0)+k;idx[i*3]=g(0);idx[i*3+1]=g(i+1);idx[i*3+2]=g(i+2);}
   const bytes=idx.byteLength;if(indexCursor+bytes>INDEX_RING)flush();p=beginPass();bindAll(p);
   queue.writeBuffer(indexRing,indexCursor,idx);p.setIndexBuffer(indexRing,'uint32',indexCursor,bytes);curIB=null;indexCursor+=(bytes+255)&~255;
   p.drawIndexed(n*3,1,0,payload.indexBuffer?(payload.baseVertex|0):0);record.drawn=n*3;events.push(record);return record;}
  bindAll(p);
  if(payload.indexBuffer){const f=wide?'uint32':'uint16';if(curIB!==ibuf||curIF!==f){p.setIndexBuffer(ibuf,f);curIB=ibuf;curIF=f;}p.drawIndexed(count,1,payload.startIndex,payload.baseVertex|0);}
  else p.draw(count,1,payload.startVertex||0);
  record.drawn=count;events.push(record);return record;
 }
 // DrawPrimitiveUP fallback for pre-transformed coloured vertices (x,y,z screen, ARGB colour).
 let upPipeline=null;
 function drawUP(vertices){
  if(!upPipeline){const module=device.createShaderModule({code:`struct O{@builtin(position) p:vec4f,@location(0) c:vec4f};@vertex fn vs(@location(0) p:vec3f,@location(1) c:vec4f)->O{return O(vec4f(p,1.0),c);}@fragment fn fs(@location(0) c:vec4f)->@location(0) vec4f{return c;}`});
   upPipeline=device.createRenderPipeline({layout:'auto',vertex:{module,entryPoint:'vs',buffers:[{arrayStride:28,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x4'}]}]},fragment:{module,entryPoint:'fs',targets:[{format}]},primitive:{topology:'triangle-list'},depthStencil:{format:'depth24plus',depthWriteEnabled:false,depthCompare:'always'}});}
  const data=new Float32Array(vertices.length*7);vertices.forEach((v,i)=>data.set([(v.x+.5)/W*2-1,1-(v.y+.5)/H*2,v.z,((v.color>>>16)&255)/255,((v.color>>>8)&255)/255,(v.color&255)/255,(v.color>>>24)/255],i*7));
  if(upCursor+data.byteLength>UP_RING)flush();queue.writeBuffer(upRing,upCursor,data);const p=beginPass();p.setPipeline(upPipeline);p.setViewport(0,0,W,H,0,1);p.setScissorRect(0,0,W,H);p.setVertexBuffer(0,upRing,upCursor,data.byteLength);p.draw(vertices.length);upCursor+=(data.byteLength+255)&~255;
 }
 const ready=()=>!disposed&&!lost;
 return {ready,states,renderer:'WebGPU',noteSkip:k=>skippedWhy.set(k,(skippedWhy.get(k)||0)+1),geometry:{events,caches:()=>({pipelines:pipelines.size,buffers:buffers.size,textures:textures.size})},
  drawBuffers(payload){if(!ready())throw new Error('Device lost');return draw(payload);},
  releaseResource(resource){const map=resource.kind==='texture'?textures:buffers;const e=map.get(resource.pointer);if(!e)return;if(e.texture)retire('texture',e.texture);else retire('buffer',e.buffer,e.size,e.usage);map.delete(resource.pointer);if(resource.kind==='texture')texGroups.clear();},
  draw(vertices){if(!ready())throw new Error('Device lost');drawUP(vertices);},
  clear(flags,c,z){if(!ready())throw new Error('Device lost');endPass();pendingClear={color:flags&1?{r:((c>>>16)&255)/255,g:((c>>>8)&255)/255,b:(c&255)/255,a:(c>>>24)/255}:null,depth:flags&2?z:undefined};},
  present(){if(!ready())throw new Error('Device lost');if(pendingClear)beginPass();endPass();encoder??=device.createCommandEncoder();
   encoder.copyTextureToTexture({texture:color},{texture:ctx.getCurrentTexture()},[W,H]);
   // Keep a recent copy of the frame for LockRect readbacks (WebGPU reads back asynchronously; one frame late).
   let rb=null;if(readbackPending&&!lastReadback?.busy){const bpr=(W*4+255)&~255;rb=device.createBuffer({size:bpr*H,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});encoder.copyTextureToBuffer({texture:color},{buffer:rb,bytesPerRow:bpr},[W,H]);readbackPending=false;}
   uploadUniforms();queue.submit([encoder.finish()]);encoder=null;afterSubmit();uniformSlot=0;indexCursor=0;upCursor=0;lightSlot=1;lastLights=null;frame++;
   if(frame%600===1)log('[webgpu] frame '+frame+' pipelines '+pipelines.size+' textures '+textures.size+' skipped '+JSON.stringify([...skippedWhy].sort((a,b)=>b[1]-a[1]).slice(0,12)));
   if(rb){const holder={busy:true};lastReadback=lastReadback||holder;rb.mapAsync(GPUMapMode.READ).then(()=>{const bpr=(W*4+255)&~255;const src=new Uint8Array(rb.getMappedRange());const out=new Uint8Array(W*H*4);
    for(let y=0;y<H;y++)out.set(src.subarray(y*bpr,y*bpr+W*4),y*W*4);if(format==='bgra8unorm')for(let i=0;i<out.length;i+=4){const b=out[i];out[i]=out[i+2];out[i+2]=b;}rb.unmap();rb.destroy();lastReadback={busy:false,data:out};}).catch(()=>{});}},
  readback({x,y,width,height}){readbackPending=true;const out=new Uint8Array(width*height*4);const src=lastReadback?.data;
   if(src)for(let r=0;r<height;r++)out.set(src.subarray(((y+r)*W+x)*4,((y+r)*W+x+width)*4),r*width*4);return {data:out,source:'WebGPU frame copy (one frame late)'};},
  writeback({x,y,width,height},rgba){if(!ready())throw new Error('Device lost');let data=rgba;if(format==='bgra8unorm'){data=new Uint8Array(rgba);for(let i=0;i<data.length;i+=4){const b=data[i];data[i]=data[i+2];data[i+2]=b;}}
   flush();queue.writeTexture({texture:color,origin:[x,y]},data,{bytesPerRow:width*4,rowsPerImage:height},[width,height]);},
  pixel(){return lastReadback?.data?[...lastReadback.data.subarray(0,4)]:[0,0,0,255];},
  dispose(){if(disposed)return;disposed=true;try{endPass();}catch{}for(const e of buffers.values())e.buffer.destroy();for(const e of textures.values())e.texture.destroy();color.destroy();depth.destroy();uniformBuffer.destroy();lightBuffer.destroy();indexRing.destroy();upRing.destroy();white.destroy();}
 };
}
