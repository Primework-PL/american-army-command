import {createRenderStateTranslator} from './d3d-render-states.mjs';
// Measured backend behavior only; does not imply D3D9 API support.
export function probeCapabilities(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true});if(!gl)throw new Error('WebGL2 unavailable');
 const states=createRenderStateTranslator(gl);
 const shaders=[],programs=[],textures=[],framebuffers=[],renderbuffers=[],checks=[];
 const shader=(type,source)=>{const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 const program=fragment=>{const p=gl.createProgram();programs.push(p);gl.attachShader(p,shader(gl.VERTEX_SHADER,`#version 300 es
 uniform float z; out vec2 uv; void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.0-1.0,z,1.0);}`));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;};
 const texture=(w,h,data)=>{const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return t;};
 const pixel=(x=8,y=8)=>{const p=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p];};
 const check=(name,actual,expected,tolerance=0)=>{const error=gl.getError();if(error||gl.isContextLost()||actual.some((x,i)=>Math.abs(x-expected[i])>tolerance))throw new Error(name+' failed '+JSON.stringify({actual,expected,error}));checks.push({name,actual,expected,tolerance,error,status:'PASS'});};
 try{
  const target=texture(16,16,null),fb=gl.createFramebuffer();framebuffers.push(fb);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
  const depth=gl.createRenderbuffer();renderbuffers.push(depth);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,16,16);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('RGBA8/depth16 framebuffer incomplete');
  gl.viewport(0,0,16,16);states.set(27,0);states.set(7,0);
  const texProgram=program(`#version 300 es
 precision highp float;in vec2 uv;uniform sampler2D image;out vec4 color;void main(){color=texture(image,uv);}`);
  const tile=texture(2,2,new Uint8Array([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255]));gl.useProgram(texProgram);gl.uniform1i(gl.getUniformLocation(texProgram,'image'),0);gl.uniform1f(gl.getUniformLocation(texProgram,'z'),0);gl.drawArrays(gl.TRIANGLES,0,3);
  check('RGBA8 texture lower-left',pixel(4,4),[255,0,0,255]);check('RGBA8 texture lower-right',pixel(12,4),[0,255,0,255]);check('RGBA8 texture upper-left',pixel(4,12),[0,0,255,255]);check('RGBA8 texture upper-right',pixel(12,12),[255,255,255,255]);
  const solid=program(`#version 300 es
 precision highp float;uniform vec4 tint;out vec4 color;void main(){color=tint;}`);gl.useProgram(solid);
  const draw=(z,color)=>{gl.uniform1f(gl.getUniformLocation(solid,'z'),z);gl.uniform4fv(gl.getUniformLocation(solid,'tint'),color);gl.drawArrays(gl.TRIANGLES,0,3);};
  states.set(7,1);states.set(23,2);states.set(14,1);gl.clearDepth(1);
  for(const order of ['near-first','far-first']){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(order==='near-first'){draw(-.5,[1,0,0,1]);draw(.5,[0,1,0,1]);}else{draw(.5,[0,1,0,1]);draw(-.5,[1,0,0,1]);}check('Depth16 LESS '+order,pixel(),[255,0,0,255]);}
  states.set(7,0);states.set(27,0);draw(0,[0,0,1,1]);states.set(27,1);states.set(171,1);states.set(19,5);states.set(20,6);draw(0,[1,0,0,.5]);check('D3D9 source alpha blend (shared color/alpha factors)',pixel(),[128,0,128,191],1);
  states.set(27,0);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,16,16,0,0,canvas.width,canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);if(gl.getError()!==gl.NO_ERROR)throw new Error('Preview blit failed');
  return {translatedStates:states.snapshot(),translationScope:'Seven render-state helpers tested through WebGL2; not yet exposed through an IDirect3DDevice9 object.',status:'PASS',api:'WebGL2',checks,backendVerified:['RGBA8 upload and nearest/clamp sampling','RGBA8 offscreen framebuffer','Depth16 storage and LESS comparison in both draw orders','SRC_ALPHA/ONE_MINUS_SRC_ALPHA color blending'],d3d9ExposedFeatures:[],getDeviceCapsReady:false,missingTranslation:['D3D9 texture and surface objects','Remaining D3D9 render states and device integration','D3D9 vertex declarations and shader translation','D3D9 device creation and presentation'],scope:'Live browser backend tests only. These results do not implement or authorize advertising D3DCAPS9 flags. No original map rendering or FPS benchmark.'};
 }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);gl.useProgram(null);framebuffers.forEach(x=>gl.deleteFramebuffer(x));renderbuffers.forEach(x=>gl.deleteRenderbuffer(x));textures.forEach(x=>gl.deleteTexture(x));programs.forEach(x=>gl.deleteProgram(x));shaders.forEach(x=>gl.deleteShader(x));}
}
