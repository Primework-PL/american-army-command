import {createRenderStateTranslator} from './d3d-render-states.mjs';
export function createDeviceBackend(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true});if(!gl)throw new Error('WebGL2 unavailable');
 const states=createRenderStateTranslator(gl);let disposed=false;
 const color=gl.createTexture(),depth=gl.createRenderbuffer(),framebuffer=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,color);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,canvas.width,canvas.height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(framebuffer);gl.deleteTexture(color);gl.deleteRenderbuffer(depth);throw new Error('Backbuffer unavailable');}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
 let pipeline;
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
 return {ready,states,
  draw(vertices){if(!ready())throw new Error('Device lost');const data=new Float32Array(vertices.length*7);vertices.forEach((v,i)=>data.set([(v.x+.5)/canvas.width*2-1,1-(v.y+.5)/canvas.height*2,v.z*2-1,((v.color>>>16)&255)/255,((v.color>>>8)&255)/255,(v.color&255)/255,(v.color>>>24)/255],i*7));
   const p=getPipeline();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(p.program);gl.bindVertexArray(p.vao);gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);gl.disable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,vertices.length);if(gl.getError())throw new Error('DrawPrimitiveUP failed');
  },
  clear(flags,color,z){if(!ready())throw new Error('Device lost');gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);gl.clearColor(((color>>>16)&255)/255,((color>>>8)&255)/255,(color&255)/255,(color>>>24)/255);gl.clearDepth(z);const mask=states.snapshot()[14];if(flags&2)gl.depthMask(true);gl.clear((flags&1?gl.COLOR_BUFFER_BIT:0)|(flags&2?gl.DEPTH_BUFFER_BIT:0));if(flags&2)gl.depthMask(!!mask);if(gl.getError())throw new Error('GL clear failed');},
  present(){if(!ready())throw new Error('Device lost');gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,canvas.width,canvas.height,0,0,canvas.width,canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.flush();if(gl.getError())throw new Error('GL present failed');},
  pixel(presented=false,x=0,y=0){gl.bindFramebuffer(gl.FRAMEBUFFER,presented?null:framebuffer);const data=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError())throw new Error('Readback failed');return [...data];},
  dispose(){if(disposed)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(pipeline){gl.bindVertexArray(null);gl.useProgram(null);gl.deleteVertexArray(pipeline.vao);gl.deleteBuffer(pipeline.buffer);gl.deleteProgram(pipeline.program);}gl.deleteFramebuffer(framebuffer);gl.deleteTexture(color);gl.deleteRenderbuffer(depth);disposed=true;}
 };
}
// Diagnostic subset of IDirect3DDevice9. Original CreateDevice stays unavailable.
export function createDeviceInterface({view,registerMethod,backend,base=0x2b00000}){
 const INVALID=0x8876086c,LOST=0x88760868;let refs=1,inScene=false,fvf=0;const events=[];
 const put=(p,v)=>view.setUint32(p,v>>>0,true),valid=p=>p>0&&p+4<=view.byteLength;
 const sizes={0:3,1:1,2:1,3:1,17:5,41:1,42:1,43:7,57:3,58:3,83:5,89:2,90:2};
 const ptr=base+119*4;put(ptr,base);
 for(let slot=0;slot<119;slot++)put(base+slot*4,registerMethod('Device9.'+slot,a=>{
  if(sizes[slot]===undefined)throw new Error('UNIMPLEMENTED_DEVICE9_METHOD: '+slot);
  const done=value=>({value:value>>>0,bytes:sizes[slot]*4});
  if(a(0)!==ptr||refs===0)return done(0x80004003);
  events.push({slot});
  if(slot===0){if(!valid(a(2)))return done(0x80004003);put(a(2),0);if(!a(1)||a(1)+16>view.byteLength)return done(0x80004002);const guid=Array.from(new Uint8Array(view.buffer,a(1),16),x=>x.toString(16).padStart(2,'0')).join('');if(!['0000000000000000c000000000000046','963b22d07abffd4392bda43b0d82b9eb'].includes(guid))return done(0x80004002);refs++;put(a(2),ptr);return done(0);}
  if(slot===1)return done(++refs);
  if(slot===2){if(--refs===0)backend.dispose();return done(refs);}
  if(!backend.ready())return done(LOST);
  if(slot===3)return done(0);
  if(slot===41){if(inScene)return done(INVALID);inScene=true;return done(0);}
  if(slot===42){if(!inScene)return done(INVALID);inScene=false;return done(0);}
  if(slot===43){const raw=new DataView(new ArrayBuffer(4));raw.setUint32(0,a(5),true);const z=raw.getFloat32(0,true),flags=a(3);if(a(1)||a(2)||!flags||(flags&~3)||!Number.isFinite(z)||z<0||z>1)return done(INVALID);backend.clear(flags,a(4),z);return done(0);}
  if(slot===89){if(a(1)!==0x44)return done(INVALID);fvf=a(1);return done(0);}
  if(slot===90){if(!valid(a(1)))return done(INVALID);put(a(1),fvf);return done(0);}
  if(slot===83){const count=a(2),start=a(3),stride=a(4);if(!inScene||fvf!==0x44||a(1)!==4||count<1||count>4096||stride!==20||!start||start+count*3*stride>view.byteLength)return done(INVALID);
   const vertices=[];for(let i=0;i<count*3;i++){const p=start+i*stride,x=view.getFloat32(p,true),y=view.getFloat32(p+4,true),z=view.getFloat32(p+8,true),rhw=view.getFloat32(p+12,true);if(![x,y,z].every(Number.isFinite)||z<0||z>1||rhw!==1)return done(INVALID);vertices.push({x,y,z,color:view.getUint32(p+16,true)});}backend.draw(vertices);return done(0);
  }
  if(slot===57){try{backend.states.set(a(1),a(2));}catch(err){if(err.message.startsWith('Unsupported'))return done(INVALID);throw err;}return done(0);}
  if(slot===58){const state=backend.states.snapshot()[a(1)];if(state===undefined||!valid(a(2)))return done(INVALID);put(a(2),state);return done(0);}
  if(slot===17){if(inScene||[1,2,3,4].some(i=>a(i)))return done(INVALID);backend.present();return done(0);}
 }));
 return {pointer:ptr,events};
}
