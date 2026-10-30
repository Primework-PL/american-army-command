// First real browser graphics backend. It is not yet an IDirect3DDevice9 adapter.
export function probeGraphics(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true});
 if(!gl)throw new Error('WebGL2 is unavailable');
 const shaders=[],programs=[],buffers=[];
 const shader=(type,text)=>{const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 try{
  const vs=shader(gl.VERTEX_SHADER,`#version 300 es
  in vec2 position; void main(){gl_Position=vec4(position,0.0,1.0);}`);
  const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float; out vec4 color; void main(){color=vec4(0.0,1.0,0.0,1.0);}`);
  const p=gl.createProgram();programs.push(p);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));gl.useProgram(p);
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.8,-.8,.8,-.8,0,.8]),gl.STATIC_DRAW);
  const location=gl.getAttribLocation(p,'position');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
  const pixel=(x,y)=>{const v=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,v);return [...v];};
  const checks=[];
  for(const [w,h] of [[256,256],[384,192]]){
   canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
   const center=pixel(w/2,h/2),corner=pixel(0,h-1),error=gl.getError();
   if(center.join()!=='0,255,0,255'||corner.join()!=='0,0,0,255'||error!==gl.NO_ERROR||gl.isContextLost())throw new Error('GPU readback verification failed');
   checks.push({width:w,height:h,center,corner,error,status:'PASS'});
  }
  return {status:'PASS',api:'WebGL2',version:gl.getParameter(gl.VERSION),shadingLanguage:gl.getParameter(gl.SHADING_LANGUAGE_VERSION),renderer:gl.getParameter(gl.RENDERER),limits:{maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE),maxVertexAttributes:gl.getParameter(gl.MAX_VERTEX_ATTRIBS),maxTextureImageUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)},contextAttributes:gl.getContextAttributes(),checks,scope:'Standalone real browser draw/readback probe. Not original game rendering, not a D3D9 device, not an FPS benchmark. Renderer identification may be generic; hardware acceleration is not asserted.'};
 }finally{buffers.forEach(b=>gl.deleteBuffer(b));programs.forEach(p=>gl.deleteProgram(p));shaders.forEach(s=>gl.deleteShader(s));}
}
