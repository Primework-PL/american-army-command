import {cappedLog} from './capped-log.mjs';
import {createRenderStateTranslator} from './d3d-render-states.mjs';
import {writeDeviceCaps} from './d3d-caps.mjs';
import {createResourceFactory,TEXTURE_FORMATS} from './d3d-resources.mjs';
import {createGeometryRenderer} from './d3d-geometry.mjs';
export function createDeviceBackend(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true});if(!gl)throw new Error('WebGL2 unavailable');
 const states=createRenderStateTranslator(gl);let disposed=false;let glChecks=0;const checkGl=()=>glChecks++<600||(glChecks&255)===0;
 const color=gl.createTexture(),depth=gl.createRenderbuffer(),framebuffer=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,color);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,canvas.width,canvas.height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(framebuffer);gl.deleteTexture(color);gl.deleteRenderbuffer(depth);throw new Error('Backbuffer unavailable');}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
 let pipeline;const geometry=createGeometryRenderer(gl,{framebuffer,width:canvas.width,height:canvas.height});
 function getPipeline(){
  if(pipeline)return pipeline;const shaders=[];
  const compile=(type,src)=>{const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));return shader;};
  const program=gl.createProgram();
  try{gl.attachShader(program,compile(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 position;layout(location=1) in vec4 diffuse;out vec4 color;void main(){gl_Position=vec4(position,1.0);color=diffuse;}`));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec4 color;out vec4 pixel;void main(){pixel=color;}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);pipeline={program,buffer,vao};return pipeline;
  }catch(err){gl.deleteProgram(program);throw err;}finally{shaders.forEach(x=>gl.deleteShader(x));}
 }
 const ready=()=>!disposed&&!gl.isContextLost();
 return {ready,states,geometry,
  drawBuffers(payload){if(!ready())throw new Error('Device lost');gl.bindVertexArray(null);return geometry.draw(payload);},
  releaseResource(resource){geometry.release(resource);},
  draw(vertices){if(!ready())throw new Error('Device lost');const data=new Float32Array(vertices.length*7);vertices.forEach((v,i)=>data.set([(v.x+.5)/canvas.width*2-1,1-(v.y+.5)/canvas.height*2,v.z*2-1,((v.color>>>16)&255)/255,((v.color>>>8)&255)/255,(v.color&255)/255,(v.color>>>24)/255],i*7));
   const p=getPipeline();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(p.program);gl.bindVertexArray(p.vao);gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);gl.disable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,vertices.length);geometry.invalidate();if(gl.getError())throw new Error('DrawPrimitiveUP failed');
  },
  // gl.getError() waits for the GPU; clear/present check it during the first frames, then every 256th call.
  clear(flags,color,z){if(!ready())throw new Error('Device lost');geometry.invalidate();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);gl.clearColor(((color>>>16)&255)/255,((color>>>8)&255)/255,(color&255)/255,(color>>>24)/255);gl.clearDepth(z);const mask=states.snapshot()[14];if(flags&2)gl.depthMask(true);gl.clear((flags&1?gl.COLOR_BUFFER_BIT:0)|(flags&2?gl.DEPTH_BUFFER_BIT:0));if(flags&2)gl.depthMask(!!mask);if(checkGl()&&gl.getError())throw new Error('GL clear failed');},
  present(){if(!ready())throw new Error('Device lost');geometry.invalidate();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,canvas.width,canvas.height,0,0,canvas.width,canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.flush();if(checkGl()&&gl.getError())throw new Error('GL present failed');},
  readback({x,y,width,height}){if(!ready())throw new Error('Device lost');geometry.invalidate();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);const data=new Uint8Array(width*height*4);gl.readPixels(x,canvas.height-y-height,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError())throw new Error('Backbuffer readback failed');
   const flipped=new Uint8Array(width*height*4);for(let row=0;row<height;row++)flipped.set(data.subarray((height-1-row)*width*4,(height-row)*width*4),row*width*4);return {data:flipped,source:'WebGL2 framebuffer readPixels'};},
  // Write-back of a locked backbuffer region (top-down RGBA rows), used when original code writes pixels directly, e.g. Bink movie frames.
  writeback({x,y,width,height},rgba){if(!ready())throw new Error('Device lost');geometry.invalidate();const flipped=new Uint8Array(width*height*4);for(let row=0;row<height;row++)flipped.set(rgba.subarray(row*width*4,(row+1)*width*4),(height-1-row)*width*4);
   const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,color);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,x,canvas.height-y-height,width,height,gl.RGBA,gl.UNSIGNED_BYTE,flipped);gl.bindTexture(gl.TEXTURE_2D,previous);if(gl.getError())throw new Error('Backbuffer write-back failed');},
  pixel(presented=false,x=0,y=0){geometry.invalidate();gl.bindFramebuffer(gl.FRAMEBUFFER,presented?null:framebuffer);const data=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError())throw new Error('Readback failed');return [...data];},
  dispose(){if(disposed)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);geometry.dispose();if(pipeline){gl.bindVertexArray(null);gl.useProgram(null);gl.deleteVertexArray(pipeline.vao);gl.deleteBuffer(pipeline.buffer);gl.deleteProgram(pipeline.program);}gl.deleteFramebuffer(framebuffer);gl.deleteTexture(color);gl.deleteRenderbuffer(depth);disposed=true;}
 };
}
// IDirect3DDevice9 adapter. Implemented methods are bounded; every other slot fails explicitly.
export function createDeviceInterface({view,registerMethod,backend,recreateBackend=null,base=0x2b00000,parent=0,parameters={width:0,height:0,backBufferFormat:22,autoDepthStencilFormat:0,enableAutoDepthStencil:0,refreshRate:0},creation={adapter:0,deviceType:1,focusWindow:0,behaviorFlags:0},allocate=()=>{throw new Error('D3D resource memory unavailable');},free=null,tableArena}){
 const INVALID=0x8876086c,LOST=0x88760868,POINTER=0x80004003;let refs=1,inScene=false,fvf=0,cursorShown=0,softwareVertexProcessing=!!(creation.behaviorFlags&0x20);const events=cappedLog();
 const put=(p,v)=>view.setUint32(p,v>>>0,true),get=p=>view.getUint32(p,true),valid=(p,n=4)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const sizes={28:9,29:9,16:2,31:3,34:6,35:4,46:3,62:2,63:2,71:3,72:3,73:2,74:2,101:5,102:3,103:3,105:2,115:4,116:4,117:2,118:3,79:2,59:3,60:1,61:2,30:5,32:3,33:3,36:7,0:3,1:1,2:1,3:1,4:1,5:1,6:2,7:2,8:3,9:2,10:4,11:4,12:2,15:1,17:5,18:5,19:3,20:2,21:4,22:3,23:9,26:7,27:7,81:4,82:7,86:3,87:2,88:2,91:3,93:2,94:4,95:4,96:4,97:4,98:4,99:4,106:3,108:2,109:4,110:4,111:4,112:4,113:4,114:4,37:3,38:3,39:2,40:2,41:1,42:1,43:7,44:3,45:3,47:2,48:2,49:2,50:2,51:3,52:3,53:3,54:3,55:3,56:3,57:3,58:3,64:3,65:3,66:4,67:4,68:4,69:4,70:2,75:2,76:2,77:2,78:1,83:5,89:2,90:2,92:2,100:5,104:2,107:2};
 const names={28:'CreateRenderTarget',29:'CreateDepthStencilSurface',16:'Reset',31:'UpdateTexture',34:'StretchRect',35:'ColorFill',46:'MultiplyTransform',62:'SetClipStatus',63:'GetClipStatus',71:'SetPaletteEntries',72:'GetPaletteEntries',73:'SetCurrentTexturePalette',74:'GetCurrentTexturePalette',101:'GetStreamSource',102:'SetStreamSourceFreq',103:'GetStreamSourceFreq',105:'GetIndices',115:'DrawRectPatch',116:'DrawTriPatch',117:'DeletePatch',118:'CreateQuery',79:'SetNPatchMode',59:'CreateStateBlock',60:'BeginStateBlock',61:'EndStateBlock',30:'UpdateSurface',32:'GetRenderTargetData',33:'GetFrontBufferData',36:'CreateOffscreenPlainSurface',10:'SetCursorProperties',11:'SetCursorPosition',19:'GetRasterStatus',20:'SetDialogBoxMode',49:'SetMaterial',50:'GetMaterial',51:'SetLight',52:'GetLight',53:'LightEnable',54:'GetLightEnable',55:'SetClipPlane',56:'GetClipPlane',70:'ValidateDevice',4:'GetAvailableTextureMem',5:'EvictManagedResources',6:'GetDirect3D',7:'GetDeviceCaps',8:'GetDisplayMode',9:'GetCreationParameters',12:'ShowCursor',15:'GetNumberOfSwapChains',17:'Present',18:'GetBackBuffer',21:'SetGammaRamp',22:'GetGammaRamp',23:'CreateTexture',26:'CreateVertexBuffer',27:'CreateIndexBuffer',81:'DrawPrimitive',82:'DrawIndexedPrimitive',86:'CreateVertexDeclaration',87:'SetVertexDeclaration',88:'GetVertexDeclaration',91:'CreateVertexShader',93:'GetVertexShader',94:'SetVertexShaderConstantF',95:'GetVertexShaderConstantF',96:'SetVertexShaderConstantI',97:'GetVertexShaderConstantI',98:'SetVertexShaderConstantB',99:'GetVertexShaderConstantB',106:'CreatePixelShader',108:'GetPixelShader',109:'SetPixelShaderConstantF',110:'GetPixelShaderConstantF',111:'SetPixelShaderConstantI',112:'GetPixelShaderConstantI',113:'SetPixelShaderConstantB',114:'GetPixelShaderConstantB',37:'SetRenderTarget',38:'GetRenderTarget',39:'SetDepthStencilSurface',40:'GetDepthStencilSurface',41:'BeginScene',42:'EndScene',43:'Clear',44:'SetTransform',45:'GetTransform',47:'SetViewport',48:'GetViewport',57:'SetRenderState',58:'GetRenderState',64:'GetTexture',65:'SetTexture',66:'GetTextureStageState',67:'SetTextureStageState',68:'GetSamplerState',69:'SetSamplerState',75:'SetScissorRect',76:'GetScissorRect',77:'SetSoftwareVertexProcessing',78:'GetSoftwareVertexProcessing',83:'DrawPrimitiveUP',89:'SetFVF',90:'GetFVF',92:'SetVertexShader',100:'SetStreamSource',104:'SetIndices',107:'SetPixelShader'};
 const ptr=base+119*4;put(ptr,base);
 let arenaCursor=ptr+4;const localTable=n=>{if(tableArena)return tableArena(n);const p=arenaCursor;arenaCursor+=n;return p;};
 const resources=createResourceFactory({view,registerMethod,allocate,free,events,devicePointer:ptr,tableArena:localTable,onRelease:o=>{backend.releaseResource?.(o);texturesCache=null;streamsCache=null;},readback:backend.readback?region=>backend.readback(region):null,writeback:backend.writeback?(region,rgba)=>backend.writeback(region,rgba):null});
 let backBuffer=resources.surface({width:parameters.width,height:parameters.height,format:parameters.backBufferFormat,usage:1,role:'backbuffer'});
 let depthSurface=parameters.enableAutoDepthStencil?resources.surface({width:parameters.width,height:parameters.height,format:parameters.autoDepthStencilFormat,usage:2,role:'auto depth stencil'}):null;
 const state={renderTarget:backBuffer.pointer,depthStencil:depthSurface?depthSurface.pointer:0,viewport:{x:0,y:0,width:parameters.width,height:parameters.height,minZ:0,maxZ:1},scissor:[0,0,parameters.width,parameters.height],transforms:new Map(),textures:new Map(),stageStates:new Map(),samplerStates:new Map(),streams:new Map(),indices:0,vertexShader:0,pixelShader:0,vertexDeclaration:0,constants:{vertexF:new Map(),vertexI:new Map(),vertexB:new Map(),pixelF:new Map(),pixelI:new Map(),pixelB:new Map()},gammaRamp:null,material:null,lights:new Map(),lightsEnabled:new Map(),clipPlanes:new Map(),cursor:{x:0,y:0,hotspot:null,surface:0},dialogBoxMode:false,renderStates:new Map()};
 const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 let recordingBlock=false,blockVtable=0,npatchSegments=0;const blocks=new Map();
 // Translated + stored render states merged once per change, not once per draw.
 let stagesCache=null,lightsCache=null,argCaptures=0,presentDraws=0;// call arguments are kept for the first calls only (diagnostics, not per frame)
 // Per-draw payload parts that change rarely are cached and rebuilt only when the state they come from changes:
 // textures + sampler states (SetTexture / SetSamplerState), streams (SetStreamSource), transforms (SetTransform),
 // texture-stage states (SetTextureStageState keeps stageArr in step with the Map and bumps stagesVersion so the
 // backends re-key their shader only after a change). Building them per draw was a visible share of every frame.
 let texturesCache=null,streamsCache=null,transformsCache=null;const stageArr=[{},{},{},{}];let stagesVersion=1;
 const SKEYS=[];const skey=(st,t)=>SKEYS[st*64+t]||(SKEYS[st*64+t]=st+':'+t);const NO_SHADERS=Object.freeze({vertex:0,pixel:0});
 // Per-call diagnostic records (events, own.recorded, call arguments) stop after QUIET_AFTER calls: the start-up
 // reports and the tests have what they need by then, and a live frame makes thousands of calls.
 let calls=0;const QUIET_AFTER=65536;
 // One mutable merged render-state object (translated + stored) updated on every change; rebuilt only after Reset or
 // a state-block Apply (mergedStates=null). Backends read it during the draw and keep no reference.
 let mergedStates=null;const renderStatesNow=()=>mergedStates||(mergedStates={...backend.states.snapshot(),...Object.fromEntries(state.renderStates)});
 const noteRenderState=(k,v)=>{if(mergedStates)mergedStates[k]=v;};
 const invalidateCaches=()=>{stagesCache=null;lightsCache=null;mergedStates=null;texturesCache=null;streamsCache=null;transformsCache=null;};
 function buildStreams(){const arr=new Array(16);for(let i=0;i<16;i++){const st=state.streams.get(i);const o=st&&st.buffer?resources.get(st.buffer):null;arr[i]=o&&o.kind==='vertexBuffer'?{buffer:o,offset:st.offset,stride:st.stride}:null;}return arr;}
 function buildTransforms(){const g=k=>state.transforms.get(k);return {world:g(256),view:g(2),projection:g(3),texture0:g(16),texture1:g(17),texture2:g(18),texture3:g(19)};}
 function buildTextures(){const out=[];for(let st=0;st<4;st++){const t=state.textures.get(st);const r=t?resources.get(t):null;if(!r){out.push(null);continue;}
  const ss=state.samplerStates;const g=(ty,d)=>{const v=ss.get(skey(st,ty));return v===undefined?d:v;};const addressU=g(1,1),addressV=g(2,1),magFilter=g(5,1),minFilter=g(6,1),mipFilter=g(7,0);
  out.push({resource:r,sampler:{addressU,addressV,magFilter,minFilter,mipFilter,code:(addressU&7)|(addressV&7)<<3|(magFilter&7)<<6|(minFilter&7)<<9|(mipFilter&7)<<12}});}return out;}
 function buildLights(){return Array.from({length:8},(_,i)=>state.lights.has(i)?{enabled:!!state.lightsEnabled.get(i),data:state.lights.get(i)}:null);}
 function buildPayload(slot,a,type,primitives,buffer,stream,indexBuffer){
  const declaration=state.vertexDeclaration?resources.get(state.vertexDeclaration):null;
  const p={type,primitives,fvf,shaders:state.vertexShader||state.pixelShader?{vertex:state.vertexShader,pixel:state.pixelShader}:NO_SHADERS,stride:stream.stride,elements:declaration?declaration.elements:null,vertexBuffer:buffer,vertexOffset:stream.offset,
   streams:streamsCache||(streamsCache=buildStreams()),indexBuffer,heap:view.buffer,transforms:transformsCache||(transformsCache=buildTransforms()),textures:texturesCache||(texturesCache=buildTextures()),stages:stageArr,stagesVersion,
   renderStates:renderStatesNow(),viewport:state.viewport,scissor:state.scissor,material:state.material,lights:lightsCache||(lightsCache=buildLights())};
  if(slot===82){p.baseVertex=a(2)|0;p.minIndex=a(3);p.vertices=a(4);p.startIndex=a(5);}else p.startVertex=a(2);
  return p;
 }
 const readMatrix=p=>{const m=new Float32Array(16);for(let i=0;i<16;i++)m[i]=view.getFloat32(p+i*4,true);return m;};
 // The hot device methods without their diagnostic records (the slow path below wraps the same functions with them).
 // Returns null for a slot it does not handle.
 const QUICK=new Set([57,67,69,65,44,100,104,89,87,47,75,41,42,17,49,51,53,81,82]);
 function quickSlot(slot,a,bytes,draw=null){
  if(a(0)!==ptr||refs===0)return {value:POINTER,bytes};
  if(!backend.ready())return {value:LOST,bytes};
  switch(slot){
   case 57:{const k=a(1),v=a(2);if(k===0||k>209)return {value:INVALID,bytes};
    if(backend.states.supports&&!backend.states.supports(k)){if(state.renderStates.get(k)!==v){state.renderStates.set(k,v);noteRenderState(k,v);}return {value:0,bytes,recorded:true};}
    try{backend.states.set(k,v);}catch(err){if(!err.message.startsWith('Unsupported'))throw err;if(err.message.includes('render state '+k)){state.renderStates.set(k,v);noteRenderState(k,v);return {value:0,bytes,recorded:true};}return {value:INVALID,bytes,reason:err.message};}
    noteRenderState(k,v);return {value:0,bytes};}
   case 67:case 69:{const st=a(1),t=a(2),v=a(3);if(st>15||t===0||t>(slot===67?32:13))return {value:INVALID,bytes};const map=slot===67?state.stageStates:state.samplerStates;const key=skey(st,t);
    if(map.get(key)!==v){map.set(key,v);if(slot===67){if(st<4){stageArr[st][t]=v;stagesVersion++;}stagesCache=null;}else texturesCache=null;}return {value:0,bytes};}
   case 65:{const st=a(1),t=a(2);if(st>15)return {value:INVALID,bytes};if(t){const o=resources.get(t);if(!o||o.kind!=='texture')return {value:INVALID,bytes};}if(state.textures.get(st)!==t){state.textures.set(st,t);texturesCache=null;}return {value:0,bytes};}
   case 44:{if(!valid(a(2),64))return {value:POINTER,bytes};const kind=a(1);if(!(kind===2||kind===3||(kind>=16&&kind<=23)||(kind>=256&&kind<256+8)))return {value:INVALID,bytes};state.transforms.set(kind,readMatrix(a(2)));transformsCache=null;return {value:0,bytes};}
   case 100:{if(a(1)>15)return {value:INVALID,bytes};if(a(2)){const o=resources.get(a(2));if(!o||o.kind!=='vertexBuffer')return {value:INVALID,bytes};}state.streams.set(a(1),{buffer:a(2),offset:a(3),stride:a(4)});streamsCache=null;return {value:0,bytes};}
   case 104:{if(a(1)){const o=resources.get(a(1));if(!o||o.kind!=='indexBuffer')return {value:INVALID,bytes};}state.indices=a(1);return {value:0,bytes};}
   case 89:{const code=a(1);if(code&~0x0fffffff)return {value:INVALID,bytes};fvf=code;if(code)state.vertexDeclaration=0;return {value:0,bytes};}
   case 87:{if(a(1)){const o=resources.get(a(1));if(!o||o.kind!=='vertexDeclaration')return {value:INVALID,bytes};fvf=0;}state.vertexDeclaration=a(1);return {value:0,bytes};}
   case 47:{if(!valid(a(1),24))return {value:POINTER,bytes};const v={x:get(a(1)),y:get(a(1)+4),width:get(a(1)+8),height:get(a(1)+12),minZ:view.getFloat32(a(1)+16,true),maxZ:view.getFloat32(a(1)+20,true)};const target=resources.get(state.renderTarget);if(!target||v.width===0||v.height===0||v.x+v.width>target.width||v.y+v.height>target.height||!(v.minZ>=0&&v.maxZ<=1&&v.minZ<=v.maxZ))return {value:INVALID,bytes};state.viewport=v;backend.viewport?.(v);return {value:0,bytes};}
   case 75:{if(!valid(a(1),16))return {value:POINTER,bytes};const r=[view.getInt32(a(1),true),view.getInt32(a(1)+4,true),view.getInt32(a(1)+8,true),view.getInt32(a(1)+12,true)];if(r[2]<r[0]||r[3]<r[1])return {value:INVALID,bytes};state.scissor=r;return {value:0,bytes};}
   case 41:{if(inScene)return {value:INVALID,bytes};inScene=true;return {value:0,bytes};}
   case 42:{if(!inScene)return {value:INVALID,bytes};inScene=false;return {value:0,bytes};}
   case 17:{if(inScene||a(1)||a(2)||a(3)||a(4))return {value:INVALID,bytes};backend.present();globalThis.aacPresent?.(presentDraws);presentDraws=0;return {value:0,bytes};}
   case 49:{if(!valid(a(1),68))return {value:POINTER,bytes};state.material=Array.from({length:17},(_,i)=>view.getFloat32(a(1)+i*4,true));return {value:0,bytes};}
   case 51:{if(!valid(a(2),104))return {value:POINTER,bytes};const type=get(a(2));if(a(1)>7||type<1||type>3)return {value:INVALID,bytes};lightsCache=null;state.lights.set(a(1),Array.from({length:26},(_,i)=>i===0?type:view.getFloat32(a(2)+i*4,true)));return {value:0,bytes};}
   case 53:{if(a(1)>7)return {value:INVALID,bytes};lightsCache=null;state.lightsEnabled.set(a(1),!!a(2));return {value:0,bytes};}
   case 81:case 82:{const type=a(1);const primitives=slot===81?a(3):a(6);const stream=state.streams.get(0);
    if(!inScene||type<1||type>6||primitives<1||!stream||!stream.buffer||!stream.stride)return {value:INVALID,bytes};
    if(state.renderTarget!==backBuffer.pointer){backend.noteSkip?.('render-to-texture '+(resources.get(state.renderTarget)?.width||'?')+'x'+(resources.get(state.renderTarget)?.height||'?'));return {value:0,bytes,skipped:'render-target texture bound; render-to-texture not implemented'};}
    const buffer=resources.get(stream.buffer);if(!buffer||buffer.kind!=='vertexBuffer')return {value:INVALID,bytes};
    if(!fvf&&!state.vertexDeclaration)return {value:INVALID,bytes};
    let indexBuffer=null;if(slot===82){indexBuffer=resources.get(state.indices);if(!indexBuffer||indexBuffer.kind!=='indexBuffer')return {value:INVALID,bytes};}
    if(!backend.drawBuffers)return {value:0,bytes,payload:null};
    const payload=buildPayload(slot,a,type,primitives,buffer,stream,indexBuffer);
    if(globalThis.aacDrawDump)globalThis.aacDrawDump(payload);// diagnostics: worker 'drawdump' collects a few hundred draws
    presentDraws++;const record=backend.drawBuffers(payload,draw);return {value:0,bytes,payload,record};}
  }
  return null;
 }
 // State blocks (Direct3D 9): CreateStateBlock(type) captures the current device state of that type; Begin/EndStateBlock
 // records the Set* calls in between; Capture refreshes the captured values; Apply sets them all again. Covered:
 // render states, texture stage states, sampler states, textures, transforms, FVF / declaration, shaders, viewport,
 // scissor and material. D3DX-style code (fonts, the loading screen) saves the whole state, draws, and restores it;
 // with only render states restored, stage 0 stayed on COLORARG1=DIFFUSE and the world lost its textures.
 const RECORDED_SLOTS=new Set([44,47,49,57,65,67,69,75,87,89,92,107]);let recording=null;
 const TSS_DEFAULT=(st,t)=>({1:st===0?4:1,2:2,3:1,4:st===0?2:1,5:2,6:1,11:st,24:0,26:1,27:1,28:1})[t];
 const SAMP_DEFAULT={1:1,2:1,3:1,5:1,6:1,7:0};
 function recordEntry(slot,a){
  if(slot===57)return ['rs:'+a(1),a(2)];
  if(slot===67)return ['tss:'+a(1)+':'+a(2),a(3)];
  if(slot===69)return ['samp:'+a(1)+':'+a(2),a(3)];
  if(slot===65)return ['tex:'+a(1),a(2)];
  if(slot===44)return valid(a(2),64)?['xf:'+a(1),Array.from({length:16},(_,i)=>view.getFloat32(a(2)+i*4,true))]:null;
  if(slot===89)return ['fvf',a(1)];
  if(slot===87)return ['decl',a(1)];
  if(slot===92)return ['vs',a(1)];
  if(slot===107)return ['ps',a(1)];
  if(slot===47)return valid(a(1),24)?['vp',{x:get(a(1)),y:get(a(1)+4),width:get(a(1)+8),height:get(a(1)+12),minZ:view.getFloat32(a(1)+16,true),maxZ:view.getFloat32(a(1)+20,true)}]:null;
  if(slot===75)return valid(a(1),16)?['sc',[get(a(1)),get(a(1)+4),get(a(1)+8),get(a(1)+12)]]:null;
  if(slot===49)return valid(a(1),68)?['mat',Array.from({length:17},(_,i)=>view.getFloat32(a(1)+i*4,true))]:null;
  return null;
 }
 // Current value of one block entry.
 function currentEntry(k){
  const [kind,x,y]=k.split(':');
  if(kind==='rs')return renderStatesNow()[x];
  if(kind==='tss'){const v=state.stageStates.get(x+':'+y);return v!==undefined?v:TSS_DEFAULT(+x,+y);}
  if(kind==='samp'){const v=state.samplerStates.get(x+':'+y);return v!==undefined?v:SAMP_DEFAULT[y];}
  if(kind==='tex')return state.textures.get(+x)||0;
  if(kind==='xf'){const m=state.transforms.get(+x);return m?[...m]:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];}
  if(kind==='fvf')return fvf;if(kind==='decl')return state.vertexDeclaration;if(kind==='vs')return state.vertexShader;if(kind==='ps')return state.pixelShader;
  if(kind==='vp')return {...state.viewport};if(kind==='sc')return [...state.scissor];if(kind==='mat')return state.material?[...state.material]:null;
 }
 function captureKeys(type){
  const keys=[];const rs=renderStatesNow();for(const n of Object.keys(rs))keys.push('rs:'+n);
  const stageKeys=type===3?[11,24]:[1,2,3,4,5,6,11,24,26,27,28];
  for(let st=0;st<8;st++)for(const t of stageKeys)keys.push('tss:'+st+':'+t);
  for(const k of state.stageStates.keys())if(!keys.includes('tss:'+k)&&(type!==3||[11,24].includes(+k.split(':')[1])))keys.push('tss:'+k);
  if(type!==3){for(let st=0;st<4;st++)for(const t of Object.keys(SAMP_DEFAULT))keys.push('samp:'+st+':'+t);for(const k of state.samplerStates.keys())if(!keys.includes('samp:'+k))keys.push('samp:'+k);keys.push('ps');}
  if(type!==2)keys.push('vs','decl','fvf');
  if(type===1){for(let st=0;st<8;st++)keys.push('tex:'+st);for(const k of [2,3,16,17,18,19,256])keys.push('xf:'+k);keys.push('vp','sc','mat');}
  return keys;
 }
 const synthetic=args=>i=>(i===0?ptr:args[i-1])>>>0;
 function applyEntry(k,v){
  const [kind,x,y]=k.split(':');
  if(kind==='rs')callSlot(57,synthetic([+x,v]));
  else if(kind==='tss')callSlot(67,synthetic([+x,+y,v]));
  else if(kind==='samp')callSlot(69,synthetic([+x,+y,v]));
  else if(kind==='tex'){if(!v||resources.get(v)?.kind==='texture')state.textures.set(+x,v);texturesCache=null;}
  else if(kind==='xf'){state.transforms.set(+x,Float32Array.from(v));transformsCache=null;}
  else if(kind==='fvf'){if(v){fvf=v;state.vertexDeclaration=0;}}
  else if(kind==='decl'){if(!v||resources.get(v)?.kind==='vertexDeclaration'){state.vertexDeclaration=v;if(v)fvf=0;}}
  else if(kind==='vs'||kind==='ps'){const name=kind==='vs'?'vertexShader':'pixelShader';if(!v||resources.get(v)?.kind===name)state[name]=v;}
  else if(kind==='vp')state.viewport={...v};else if(kind==='sc')state.scissor=[...v];else if(kind==='mat'&&v)state.material=[...v];
 }
 function stateBlock(values){
  if(!blockVtable){blockVtable=allocate(24);const m=(i,name,fn)=>put(blockVtable+i*4,registerMethod('StateBlock9.'+name,fn));
   m(0,'QueryInterface',a=>{if(valid(a(2)))put(a(2),0);return {value:0x80004002,bytes:12};});
   m(1,'AddRef',a=>{const b=blocks.get(a(0));if(b)b.refs++;return {value:b?b.refs:0,bytes:4};});
   m(2,'Release',a=>{const b=blocks.get(a(0));if(!b)return {value:0,bytes:4};b.refs--;if(!b.refs)blocks.delete(a(0));return {value:b.refs,bytes:4};});
   m(3,'GetDevice',a=>{if(valid(a(1))){put(a(1),ptr);refs++;}return {value:0,bytes:8};});
   m(4,'Capture',a=>{const b=blocks.get(a(0));if(!b)return {value:INVALID,bytes:4};for(const k of b.values.keys())b.values.set(k,currentEntry(k));return {value:0,bytes:4};});
   m(5,'Apply',a=>{const b=blocks.get(a(0));if(!b)return {value:INVALID,bytes:4};for(const [k,v] of b.values)if(v!==undefined)applyEntry(k,v);invalidateCaches();return {value:0,bytes:4};});}
  const pointer=allocate(8);put(pointer,blockVtable);blocks.set(pointer,{refs:1,values});return {pointer};}
 const snapshotStates=()=>({...backend.states.snapshot(),...Object.fromEntries(state.renderStates)});
 const callSlot=(slot,a)=>{
  if(sizes[slot]===undefined)throw new Error('UNIMPLEMENTED_DEVICE9_METHOD: '+slot);
  if(++calls>QUIET_AFTER&&!recordingBlock&&!globalThis.aacSlotCounts&&QUICK.has(slot)){const r=quickSlot(slot,a,sizes[slot]*4);if(r)return r;}
  const own={slot,method:names[slot]};const done=value=>{if(own.result===undefined){own.result=value>>>0;if(++argCaptures<=4096)own.args=Array.from({length:sizes[slot]-1},(_,i)=>a(i+1));}return {value:value>>>0,bytes:sizes[slot]*4};};
  if(a(0)!==ptr||refs===0)return done(POINTER);
  // Between BeginStateBlock and EndStateBlock, Set* calls are recorded into the new block instead of being applied.
  if(recordingBlock&&RECORDED_SLOTS.has(slot)&&a(0)===ptr){const e=recordEntry(slot,a);if(e)recording.set(e[0],e[1]);return done(0);}
  events.push(own);if(globalThis.aacSlotCounts){globalThis.aacSlotCounts[slot]=(globalThis.aacSlotCounts[slot]||0)+1;const q=(globalThis.aacCallSeq||=[]);if(q.length<1500)q.push(slot===67||slot===57||slot===69?slot+':'+a(1)+':'+a(2)+':'+a(3):slot===65?'65:'+a(1)+':'+(a(2)?1:0):String(slot));}
  if(slot===0){if(!valid(a(2)))return done(POINTER);put(a(2),0);if(!a(1)||a(1)+16>view.byteLength)return done(0x80004002);const guid=Array.from(new Uint8Array(view.buffer,a(1),16),x=>x.toString(16).padStart(2,'0')).join('');if(!['0000000000000000c000000000000046','963b22d07abffd4392bda43b0d82b9eb'].includes(guid))return done(0x80004002);refs++;put(a(2),ptr);return done(0);}
  if(slot===1)return done(++refs);
  if(slot===2){if(--refs===0)backend.dispose();return done(refs);}
  if(!backend.ready())return done(LOST);
  if(slot===3)return done(0);
  if(QUICK.has(slot)){let draw=null;
   if(slot===81||slot===82){const type=a(1);const primitives=slot===81?a(3):a(6);const stream=state.streams.get(0);
    draw={type,primitives,fvf,declaration:state.vertexDeclaration?resources.get(state.vertexDeclaration)?.summary:null,shaders:{vertex:state.vertexShader,pixel:state.pixelShader},stride:stream?.stride,vertexBuffer:stream?.buffer,textures:[...state.textures.entries()].filter(([,t])=>t).map(([stage])=>stage)};
    if(slot===82)Object.assign(draw,{indexBuffer:state.indices,baseVertex:a(2)|0,minIndex:a(3),vertices:a(4),startIndex:a(5)});else draw.startVertex=a(2);}
   const r=quickSlot(slot,a,sizes[slot]*4,draw);
   if(slot===57){if(r.recorded)own.recorded={state:a(1),value:a(2),scope:'render state stored for GetRenderState; no WebGL2 translation yet'};else if(r.reason)own.rejected={state:a(1),value:a(2),reason:r.reason};}
   else if(slot===67||slot===69)own.recorded={stage:a(1),type:a(2),value:a(3),scope:'recorded for later translation; not applied to WebGL2'};
   else if(slot===53)own.scope='fixed-function light state recorded; not applied to WebGL2';
   else if(slot===89)own.fvf=a(1);
   else if(slot===81||slot===82){
    if(r.skipped)draw.skipped=r.skipped;else if(r.value===0&&r.payload===null)draw.scope='geometry draw recorded on the adapter; backend has no stream/texture rasterisation yet';if(r.record)draw.result=r.record;own.draw=draw;}
   return done(r.value);}
  if(slot===4)return done(268435456);
  if(slot===5)return done(0);
  if(slot===6){if(!valid(a(1)))return done(POINTER);if(!parent)return done(INVALID);put(a(1),parent);return done(0);}
  if(slot===7)return done(writeDeviceCaps(view,a(1),creation.adapter,creation.deviceType));
  if(slot===8){if(a(1)!==0)return done(INVALID);if(!valid(a(2),16))return done(POINTER);[parameters.width,parameters.height,parameters.refreshRate||0,parameters.backBufferFormat].forEach((v,i)=>put(a(2)+i*4,v));return done(0);}
  if(slot===9){if(!valid(a(1),16))return done(POINTER);[creation.adapter,creation.deviceType,creation.focusWindow,creation.behaviorFlags].forEach((v,i)=>put(a(1)+i*4,v));return done(0);}
  if(slot===10){if(a(3)){const o=resources.get(a(3));if(!o||o.kind!=='surface')return done(INVALID);}state.cursor={...state.cursor,hotspot:[a(1),a(2)],surface:a(3)};own.scope='hardware cursor image recorded; browser cursor unchanged';return done(0);}
  if(slot===11){state.cursor={...state.cursor,x:a(1)|0,y:a(2)|0};return done(0);}
  if(slot===12){const previous=cursorShown;cursorShown=a(1)?1:0;return done(previous);}
  if(slot===19){if(a(1)!==0)return done(INVALID);if(!valid(a(2),8))return done(POINTER);put(a(2),0);put(a(2)+4,0);own.scope='raster status reports scanline 0 outside vblank; no real beam position';return done(0);}
  if(slot===20){state.dialogBoxMode=!!a(1);return done(0);}
  if(slot===50){if(!valid(a(1),68))return done(POINTER);(state.material||[1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0]).forEach((v,i)=>view.setFloat32(a(1)+i*4,v,true));return done(0);}
  if(slot===52){if(!valid(a(2),104))return done(POINTER);const light=state.lights.get(a(1));if(!light)return done(INVALID);light.forEach((v,i)=>i===0?put(a(2),v):view.setFloat32(a(2)+i*4,v,true));return done(0);}
  if(slot===54){if(!valid(a(2)))return done(POINTER);if(a(1)>7)return done(INVALID);put(a(2),state.lightsEnabled.get(a(1))?1:0);return done(0);}
  if(slot===55){if(!valid(a(2),16))return done(POINTER);if(a(1)>5)return done(INVALID);state.clipPlanes.set(a(1),Array.from({length:4},(_,i)=>view.getFloat32(a(2)+i*4,true)));return done(0);}
  if(slot===56){if(!valid(a(2),16))return done(POINTER);if(a(1)>5)return done(INVALID);(state.clipPlanes.get(a(1))||[0,0,0,0]).forEach((v,i)=>view.setFloat32(a(2)+i*4,v,true));return done(0);}
  if(slot===70){if(!valid(a(1)))return done(POINTER);put(a(1),1);own.scope='single pass reported; no stage validation';return done(0);}
  if(slot===15)return done(1);
  // Remaining IDirect3DDevice9 methods with faithful-enough defaults, so a rarely used call does not stop the game:
  // copies and fills without effect, getters that report 'nothing bound', no occlusion queries (D3DERR_NOTAVAILABLE,
  // which the engine handles), no palettes or patches. Render targets and depth surfaces are real surface objects.
  if(slot===28||slot===29){if(!valid(a(7)))return done(POINTER);put(a(7),0);if(a(8))return done(INVALID);const width=a(1),height=a(2);if(!width||!height||width>8192||height>8192)return done(INVALID);
   const surface=resources.surface({width,height,format:a(3),usage:slot===28?1:2,role:slot===28?'render target':'depth stencil'});put(a(7),surface.pointer);return done(0);}
  // Reset: like Direct3D 9, every device state returns to its default (render, texture-stage and sampler states,
  // textures, streams, indices, shaders, transforms, lights, material, viewport and scissor over the back buffer).
  // The original renderer resets its own state cache at the same time; keeping the old values here left stage 0 on
  // COLORARG1=DIFFUSE after the multiplayer join, so the world and menus were drawn without their textures.
  if(slot===16){events.push({method:'Reset'});
   // New back buffer size (D3DPRESENT_PARAMETERS BackBufferWidth/Height; 0 keeps the current size): the backend is
   // rebuilt at that size (canvas, colour and depth targets), the back buffer and depth surfaces are created anew.
   const pp=a(1);if(valid(pp,56)){const w=get(pp)||parameters.width,h=get(pp+4)||parameters.height;
    if((w!==parameters.width||h!==parameters.height)&&w>0&&h>0&&w<=8192&&h<=8192&&recreateBackend){
     try{backend.dispose();}catch{}backend=recreateBackend({width:w,height:h});parameters.width=w;parameters.height=h;
     backBuffer=resources.surface({width:w,height:h,format:parameters.backBufferFormat,usage:1,role:'backbuffer'});
     depthSurface=parameters.enableAutoDepthStencil?resources.surface({width:w,height:h,format:parameters.autoDepthStencilFormat,usage:2,role:'auto depth stencil'}):null;
     state.renderTarget=backBuffer.pointer;state.depthStencil=depthSurface?depthSurface.pointer:0;}}
   state.renderStates.clear();for(const [k,v] of [[7,parameters.enableAutoDepthStencil?1:0],[14,1],[23,4],[27,0],[19,2],[20,1],[171,1]])if(backend.states.supports?.(k)!==false){try{backend.states.set(k,v);}catch{}}
   state.stageStates.clear();for(const o of stageArr)for(const k of Object.keys(o))delete o[k];stagesVersion++;state.samplerStates.clear();state.textures.clear();state.streams.clear();state.indices=0;state.vertexShader=0;state.pixelShader=0;state.vertexDeclaration=0;fvf=0;
   state.transforms.clear();state.lights.clear();state.lightsEnabled.clear();state.clipPlanes.clear();state.material=null;
   state.viewport={x:0,y:0,width:parameters.width,height:parameters.height,minZ:0,maxZ:1};state.scissor=[0,0,parameters.width,parameters.height];
   for(const m of Object.values(state.constants))m.clear();invalidateCaches();
   return done(0);}
  if(slot===31||slot===34||slot===35||slot===46||slot===62||slot===71||slot===73||slot===102||slot===115||slot===116||slot===117){events.push({method:names[slot]});return done(0);}
  if(slot===63){if(valid(a(1),24))for(let i=0;i<6;i++)put(a(1)+i*4,0);return done(0);}
  if(slot===72){if(valid(a(2),1024))for(let i=0;i<256;i++)put(a(2)+i*4,0xff000000);return done(0);}
  if(slot===74){if(valid(a(1)))put(a(1),0xffff);return done(0);}
  if(slot===101){if(valid(a(2)))put(a(2),0);if(valid(a(3)))put(a(3),0);if(valid(a(4)))put(a(4),0);return done(0);}
  if(slot===103){if(valid(a(2)))put(a(2),1);return done(0);}
  if(slot===105){if(valid(a(1)))put(a(1),0);return done(0);}
  if(slot===118){if(valid(a(2)))put(a(2),0);return done(a(2)?0x8876086a:0x8876086a);}
  // SetNPatchMode(segments): N-patch tessellation, which this renderer does not do (like most hardware of the time).
  if(slot===79){npatchSegments=a(1);return done(0);}
  // State blocks (CreateStateBlock / BeginStateBlock / EndStateBlock): a block remembers render states; Capture refreshes
  // them, Apply sets them again. Transforms and textures are not part of the block yet.
  if(slot===59){if(!valid(a(2)))return done(POINTER);const type=a(1);if(type<1||type>3)return done(INVALID);put(a(2),stateBlock(new Map(captureKeys(type).map(k=>[k,currentEntry(k)]))).pointer);return done(0);}
  if(slot===60){if(recordingBlock)return done(INVALID);recordingBlock=true;recording=new Map();return done(0);}
  if(slot===61){if(!valid(a(1)))return done(POINTER);if(!recordingBlock)return done(INVALID);recordingBlock=false;put(a(1),stateBlock(recording).pointer);recording=null;return done(0);}
  // GetRenderTargetData(renderTarget, destSurface) / GetFrontBufferData(swapChain, destSurface): copies of the rendered
  // image into a CPU surface (the loading screen keeps a snapshot). The destination keeps its contents for now.
  // UpdateSurface(source, sourceRect, destination, destPoint): system-memory surface to a default-pool one (loading
  // screen pictures). Accepted without a copy for now; the destination keeps its contents.
  if(slot===30){if(!a(1)||!a(3))return done(INVALID);events.push({method:'UpdateSurface',source:a(1),destination:a(3)});return done(0);}
  if(slot===32||slot===33){if(!a(1)&&slot===32||!a(2))return done(INVALID);events.push({method:names[slot],source:a(1),destination:a(2)});return done(0);}
  // CreateOffscreenPlainSurface(width, height, format, pool, ppSurface, sharedHandle): a CPU-side surface (the game uses it
  // around loading screens); same surface object as render targets, never bound for drawing.
  if(slot===36){if(!valid(a(5)))return done(POINTER);put(a(5),0);if(a(6))return done(INVALID);const width=a(1),height=a(2);if(!width||!height||width>8192||height>8192)return done(INVALID);
   const surface=resources.surface({width,height,format:a(3),usage:0,pool:a(4),role:'offscreen plain'});put(a(5),surface.pointer);return done(0);}
  if(slot===18){if(!valid(a(4)))return done(POINTER);put(a(4),0);if(a(1)!==0||a(2)!==0||a(3)!==0)return done(INVALID);backBuffer.refs++;put(a(4),backBuffer.pointer);return done(0);}
  if(slot===21){if(a(1)!==0||!valid(a(3),1536))return done(0);state.gammaRamp=new Uint16Array(view.buffer.slice(a(3),a(3)+1536));globalThis.aacGamma?.(state.gammaRamp);own.scope='gamma ramp applied by the page (SVG component transfer on the game canvas)';return done(0);}
  if(slot===22){if(a(1)!==0||!valid(a(2),1536))return done(0);const ramp=state.gammaRamp||Uint16Array.from({length:768},(_,i)=>(i%256)*257);new Uint8Array(view.buffer,a(2),1536).set(new Uint8Array(ramp.buffer,ramp.byteOffset,1536));return done(0);}
  if(slot===26||slot===27){const output=a(5);if(!valid(output))return done(POINTER);put(output,0);const size=a(1),usage=a(2),pool=a(4);if(size===0||size>0x1000000||a(6)!==0||pool>3)return done(INVALID);const o=slot===26?resources.vertexBuffer({size,usage,fvf:a(3),pool}):resources.indexBuffer({size,usage,format:a(3),pool});if(slot===27&&![101,102].includes(a(3)))return done(INVALID);put(output,o.pointer);return done(0);}
  if(slot===37){if(a(1)!==0)return done(INVALID);const o=resources.get(a(2));if(!o||o.kind!=='surface'||o.usage!==1)return done(INVALID);state.renderTarget=a(2);return done(0);}
  if(slot===38){if(!valid(a(2)))return done(POINTER);put(a(2),0);if(a(1)!==0)return done(INVALID);const o=resources.get(state.renderTarget);if(!o)return done(0x88760869);o.refs++;put(a(2),state.renderTarget);return done(0);}
  if(slot===39){if(a(1)){const o=resources.get(a(1));if(!o||o.kind!=='surface'||o.usage!==2)return done(INVALID);}state.depthStencil=a(1);return done(0);}
  if(slot===40){if(!valid(a(1)))return done(POINTER);put(a(1),0);const o=resources.get(state.depthStencil);if(!o)return done(0x88760869);o.refs++;put(a(1),state.depthStencil);return done(0);}
  if(slot===43){const raw=new DataView(new ArrayBuffer(4));raw.setUint32(0,a(5),true);const z=raw.getFloat32(0,true),flags=a(3);if(a(1)||a(2)||!flags||(flags&~3)||!Number.isFinite(z)||z<0||z>1)return done(INVALID);if(state.renderTarget!==backBuffer.pointer){own.skipped='clear of a render-target texture; render-to-texture not implemented';return done(0);}backend.clear(flags,a(4),z);return done(0);}
  if(slot===45){if(!valid(a(2),64))return done(POINTER);(state.transforms.get(a(1))||identity).forEach((v,i)=>view.setFloat32(a(2)+i*4,v,true));return done(0);}
  if(slot===48){if(!valid(a(1),24))return done(POINTER);const v=state.viewport;[v.x,v.y,v.width,v.height].forEach((x,i)=>put(a(1)+i*4,x));view.setFloat32(a(1)+16,v.minZ,true);view.setFloat32(a(1)+20,v.maxZ,true);return done(0);}
  if(slot===58){if(!valid(a(2)))return done(INVALID);const translated=backend.states.snapshot()[a(1)];const value=translated!==undefined?translated:state.renderStates.get(a(1));if(value===undefined)return done(INVALID);put(a(2),value);return done(0);}
  if(slot===23){const output=a(7);if(!valid(output))return done(POINTER);put(output,0);const [width,height,levels,usage,format,pool]=[a(1),a(2),a(3),a(4),a(5),a(6)];
   if(!width||!height||width>4096||height>4096||levels>16||pool>3||a(8)!==0)return done(INVALID);
   if(!TEXTURE_FORMATS[format]){own.rejected={format,reason:'texture format without guest layout'};return done(INVALID);}
   if(usage&~0x611){throw new Error('UNIMPLEMENTED_DEVICE9_METHOD: 23 (CreateTexture usage 0x'+usage.toString(16)+': depth-stencil textures are not implemented)');}
   if((usage&1)&&![21,22,23].includes(format))return done(INVALID);
   const o=resources.texture({width,height,levels,usage,format,pool});own.texture={pointer:o.pointer,width,height,levels:o.levelCount,format:TEXTURE_FORMATS[format].name,bytes:o.bytes,renderTarget:!!(usage&1),scope:usage&1?'render-target texture; draws into it are recorded and skipped':'guest memory texture; no GPU upload until a draw consumes it'};put(output,o.pointer);return done(0);}
  if(slot===64){if(!valid(a(2)))return done(POINTER);const bound=state.textures.get(a(1))||0;const o=bound?resources.get(bound):null;if(o)o.refs++;put(a(2),o?bound:0);return done(0);}
  if(slot===66||slot===68){const map=slot===66?state.stageStates:state.samplerStates;if(!valid(a(3)))return done(POINTER);const key=a(1)+':'+a(2);if(!map.has(key))return done(INVALID);put(a(3),map.get(key));return done(0);}

  if(slot===76){if(!valid(a(1),16))return done(POINTER);state.scissor.forEach((v,i)=>view.setInt32(a(1)+i*4,v,true));return done(0);}
  if(slot===77){if(!(creation.behaviorFlags&0x80)&&!!a(1)!==softwareVertexProcessing)return done(INVALID);softwareVertexProcessing=!!a(1);return done(0);}
  if(slot===78)return done(softwareVertexProcessing?1:0);
  if(slot===90){if(!valid(a(1)))return done(INVALID);put(a(1),fvf);return done(0);}
  if(slot===92||slot===107){const kind=slot===92?'vertexShader':'pixelShader';if(a(1)){const o=resources.get(a(1));if(!o||o.kind!==kind)return done(INVALID);}state[kind]=a(1);return done(0);}
  if(slot===93||slot===108){if(!valid(a(1)))return done(POINTER);const bound=state[slot===93?'vertexShader':'pixelShader'];const o=bound?resources.get(bound):null;if(o)o.refs++;put(a(1),o?bound:0);return done(0);}
  if(slot===91||slot===106){const kind=slot===91?'vertexShader':'pixelShader';if(!valid(a(2)))return done(POINTER);put(a(2),0);const o=resources.shader(kind,a(1));if(!o){own.rejected='shader bytecode without a valid version/end token';return done(INVALID);}own.shader={kind,version:o.version,bytes:o.bytes,scope:'bytecode stored for inspection; no translation to GLSL yet'};put(a(2),o.pointer);return done(0);}
  if(slot===86){if(!valid(a(2)))return done(POINTER);put(a(2),0);const o=resources.vertexDeclaration(a(1));if(!o){own.rejected='vertex element array invalid or unterminated';return done(INVALID);}own.declaration=o.summary;put(a(2),o.pointer);return done(0);}
  if(slot===88){if(!valid(a(1)))return done(POINTER);const o=state.vertexDeclaration?resources.get(state.vertexDeclaration):null;if(o)o.refs++;put(a(1),o?state.vertexDeclaration:0);return done(0);}
  if(slot>=94&&slot<=99||slot>=109&&slot<=114){const pixel=slot>=109,base=pixel?109:94,index=slot-base,setter=index%2===0,kind=['F','I','B'][index>>1],width=kind==='B'?4:16,limit=kind==='F'?(pixel?224:256):kind==='I'?16:16;const map=state.constants[(pixel?'pixel':'vertex')+kind];const start=a(1),count=a(3);
   if(count===0)return done(0);if(start+count>limit||!valid(a(2),count*width))return done(INVALID);
   for(let i=0;i<count;i++){const at=a(2)+i*width;if(setter)map.set(start+i,kind==='B'?get(at):Array.from({length:4},(_,k)=>kind==='F'?view.getFloat32(at+k*4,true):view.getInt32(at+k*4,true)));
    else{const v=map.get(start+i);if(kind==='B')put(at,v||0);else (v||[0,0,0,0]).forEach((x,k)=>kind==='F'?view.setFloat32(at+k*4,x,true):view.setInt32(at+k*4,x,true));}}
   if(setter)own.constants={start,count,kind};return done(0);}
  if(slot===83){const count=a(2),start=a(3),stride=a(4);if(!inScene||fvf!==0x44||a(1)!==4||count<1||count>4096||stride!==20||!start||start+count*3*stride>view.byteLength)return done(INVALID);
   const vertices=[];for(let i=0;i<count*3;i++){const p=start+i*stride,x=view.getFloat32(p,true),y=view.getFloat32(p+4,true),z=view.getFloat32(p+8,true),rhw=view.getFloat32(p+12,true);if(![x,y,z].every(Number.isFinite)||z<0||z>1||rhw!==1)return done(INVALID);vertices.push({x,y,z,color:view.getUint32(p+16,true)});}backend.draw(vertices);return done(0);
  }
  throw new Error('UNIMPLEMENTED_DEVICE9_METHOD: '+slot);
 };
 for(let slot=0;slot<119;slot++)put(base+slot*4,registerMethod('Device9.'+slot,a=>callSlot(slot,a)));
 return {pointer:ptr,events,state,resources,backBuffer,depthSurface};
}
