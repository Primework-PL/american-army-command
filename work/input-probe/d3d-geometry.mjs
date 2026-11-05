// Fixed-function Direct3D 9 geometry on WebGL2: vertex layouts (FVF or declarations), guest-memory textures,
// texture-stage combiners, alpha test, cull mode and the world/view/projection chain.
// Anything outside the translated subset is reported in the draw record and the draw is skipped: no pixels are invented.
import {cappedLog} from './capped-log.mjs';
import {TEXTURE_FORMATS} from './d3d-resources.mjs';
export const PRIMITIVES={1:{mode:'POINTS',count:n=>n},2:{mode:'LINES',count:n=>n*2},3:{mode:'LINE_STRIP',count:n=>n+1},4:{mode:'TRIANGLES',count:n=>n*3},5:{mode:'TRIANGLE_STRIP',count:n=>n+2},6:{mode:'TRIANGLE_FAN',count:n=>n+2}};
const DECL_TYPES={0:{size:1,type:'FLOAT'},1:{size:2,type:'FLOAT'},2:{size:3,type:'FLOAT'},3:{size:4,type:'FLOAT'},4:{size:4,type:'UNSIGNED_BYTE',normalized:true,bgra:true},5:{size:4,type:'UNSIGNED_BYTE'},6:{size:2,type:'SHORT'},7:{size:4,type:'SHORT'},8:{size:4,type:'UNSIGNED_BYTE',normalized:true},9:{size:2,type:'SHORT',normalized:true},10:{size:4,type:'SHORT',normalized:true}};
const USAGES={0:'position',3:'normal',4:'positionT',5:'texcoord',10:'color'};
// Attribute list for one vertex stream. FVF texcoord sizes come from the two-bit fields above bit 16 (0=2 floats, 1=3, 2=4, 3=1).
export function vertexLayout({fvf=0,elements=null,stride,strides=null}){
 const attributes=[];const problems=[];const strideOf=stream=>strides?strides[stream]:stream===0?stride:undefined;
 if(elements){
  for(const e of elements){const t=DECL_TYPES[e.type],usage=USAGES[e.usage];
   if(!t||!usage){problems.push('vertex element usage '+e.usage+' type '+e.type);continue;}
   if(strideOf(e.stream)===undefined){problems.push('vertex stream '+e.stream+' not bound');continue;}
   if(usage==='color'&&e.usageIndex>1){problems.push('colour set '+e.usageIndex);continue;}
   attributes.push({name:usage==='color'?(e.usageIndex?'specular':'diffuse'):usage==='texcoord'?'texcoord'+e.usageIndex:usage,offset:e.offset,stream:e.stream,...t});}
 }else{
  let offset=0;const position=fvf&0xe;
  if(position===0x2){attributes.push({name:'position',offset,size:3,type:'FLOAT'});offset+=12;}
  else if(position===0x4){attributes.push({name:'positionT',offset,size:4,type:'FLOAT'});offset+=16;}
  else if(position>=0x6){const blends=(position-0x6)/2+1;attributes.push({name:'position',offset,size:3,type:'FLOAT'});offset+=12+blends*4;problems.push('vertex blend weights ignored');}
  else problems.push('FVF without position');
  if(fvf&0x10){attributes.push({name:'normal',offset,size:3,type:'FLOAT'});offset+=12;}
  if(fvf&0x20){offset+=4;}
  if(fvf&0x40){attributes.push({name:'diffuse',offset,size:4,type:'UNSIGNED_BYTE',normalized:true,bgra:true});offset+=4;}
  if(fvf&0x80){attributes.push({name:'specular',offset,size:4,type:'UNSIGNED_BYTE',normalized:true,bgra:true});offset+=4;}
  const sets=(fvf>>8)&0xf;
  for(let i=0;i<sets;i++){const code=(fvf>>(16+i*2))&3,size=[2,3,4,1][code];attributes.push({name:'texcoord'+i,offset,size,type:'FLOAT'});offset+=size*4;}
  if(offset>stride)problems.push('FVF needs '+offset+' bytes but stride is '+stride);
 }
 if(!attributes.some(a=>a.name==='position'||a.name==='positionT'))problems.push('no position attribute');
 for(const a of attributes){a.stream??=0;const s=strideOf(a.stream);if(s!==undefined&&a.offset+a.size*(a.type==='FLOAT'?4:a.type==='SHORT'?2:1)>s)problems.push(a.name+' exceeds stride of stream '+a.stream);}
 return {attributes,problems};
}
// Decode one texture level from guest memory into something texImage2D/compressedTexImage2D accepts.
export function decodeLevel(format,level,heap){
 const f=TEXTURE_FORMATS[format];if(!f)return null;
 const bytes=new Uint8Array(heap,level.memory,level.size);
 if(f.block)return {compressed:true,name:f.name,data:bytes};
 const count=level.width*level.height;
 if(format===21||format===22){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){out[i*4]=bytes[i*4+2];out[i*4+1]=bytes[i*4+1];out[i*4+2]=bytes[i*4];out[i*4+3]=format===22?255:bytes[i*4+3];}return {name:f.name,data:out,channels:4};}
 if(format===23){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){const v=bytes[i*2]|(bytes[i*2+1]<<8);out[i*4]=((v>>11)&31)*255/31;out[i*4+1]=((v>>5)&63)*255/63;out[i*4+2]=(v&31)*255/31;out[i*4+3]=255;}return {name:f.name,data:out,channels:4};}
 if(format===25){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){const v=bytes[i*2]|(bytes[i*2+1]<<8);out[i*4]=((v>>10)&31)*255/31;out[i*4+1]=((v>>5)&31)*255/31;out[i*4+2]=(v&31)*255/31;out[i*4+3]=v&0x8000?255:0;}return {name:f.name,data:out,channels:4};}
 if(format===26){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){const v=bytes[i*2]|(bytes[i*2+1]<<8);out[i*4]=((v>>8)&15)*17;out[i*4+1]=((v>>4)&15)*17;out[i*4+2]=(v&15)*17;out[i*4+3]=(v>>12)*17;}return {name:f.name,data:out,channels:4};}
 if(format===28){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){out[i*4]=out[i*4+1]=out[i*4+2]=255;out[i*4+3]=bytes[i];}return {name:f.name,data:out,channels:4};}
 if(format===50){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){out[i*4]=out[i*4+1]=out[i*4+2]=bytes[i];out[i*4+3]=255;}return {name:f.name,data:out,channels:4};}
 if(format===51){const out=new Uint8Array(count*4);for(let i=0;i<count;i++){out[i*4]=out[i*4+1]=out[i*4+2]=bytes[i*2];out[i*4+3]=bytes[i*2+1];}return {name:f.name,data:out,channels:4};}
 return null;
}
// DXT1/3/5 blocks to RGBA8, for WebGL2 without WEBGL_compressed_texture_s3tc (iPhones: Apple GPUs have no BC formats,
// so WebKit offers neither S3TC in WebGL nor texture-compression-bc in WebGPU). Same rules as the D3D9 decoder: DXT1
// with color0 <= color1 has three colors and transparent black; DXT3/DXT5 always use the four-color mode.
export function decodeDXT(name,width,height,bytes){
 const out=new Uint8Array(width*height*4),bw=Math.max(1,(width+3)>>2),bh=Math.max(1,(height+3)>>2),bs=name==='DXT1'?8:16;
 const pal=new Uint8Array(16),alpha=new Uint8Array(16),av=new Uint8Array(8);
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){const o=(by*bw+bx)*bs;if(o+bs>bytes.length)return out;
  const c=name==='DXT1'?o:o+8,c0=bytes[c]|(bytes[c+1]<<8),c1=bytes[c+2]|(bytes[c+3]<<8);
  const rgb=v=>[((v>>11)&31)*255/31|0,((v>>5)&63)*255/63|0,(v&31)*255/31|0];const a0=rgb(c0),a1=rgb(c1);
  for(let k=0;k<3;k++){pal[k]=a0[k];pal[4+k]=a1[k];
   if(c0>c1||name!=='DXT1'){pal[8+k]=(2*a0[k]+a1[k])/3|0;pal[12+k]=(a0[k]+2*a1[k])/3|0;}else{pal[8+k]=(a0[k]+a1[k])>>1;pal[12+k]=0;}}
  pal[3]=pal[7]=pal[11]=255;pal[15]=name==='DXT1'&&c0<=c1?0:255;
  if(name==='DXT3')for(let i=0;i<16;i++)alpha[i]=((bytes[o+(i>>1)]>>((i&1)*4))&15)*17;
  else if(name==='DXT5'){const x=bytes[o],y=bytes[o+1];av[0]=x;av[1]=y;
   if(x>y)for(let i=1;i<7;i++)av[i+1]=((7-i)*x+i*y)/7|0;else{for(let i=1;i<5;i++)av[i+1]=((5-i)*x+i*y)/5|0;av[6]=0;av[7]=255;}
   let bits=0n;for(let i=5;i>=0;i--)bits=(bits<<8n)|BigInt(bytes[o+2+i]);for(let i=0;i<16;i++)alpha[i]=av[Number((bits>>BigInt(3*i))&7n)];}
  for(let i=0;i<16;i++){const px=bx*4+(i&3),py=by*4+(i>>2);if(px>=width||py>=height)continue;
   const idx=(bytes[c+4+(i>>2)]>>((i&3)*2))&3,d=(py*width+px)*4;
   out[d]=pal[idx*4];out[d+1]=pal[idx*4+1];out[d+2]=pal[idx*4+2];out[d+3]=name==='DXT1'?pal[idx*4+3]:alpha[i];}}
 return out;}
// Row-vector D3D matrices: result = a * b, both stored row-major as 16 floats.
export function multiply(a,b){const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[i*4+k]*b[k*4+j];r[i*4+j]=s;}return r;}
const IDENTITY=Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const OPS={1:'disable',2:'a1',3:'a2',4:'a1*a2',5:'a1*a2*2.0',6:'a1*a2*4.0',7:'a1+a2',8:'a1+a2-0.5',9:'(a1+a2-0.5)*2.0',10:'a1-a2',11:'a1+a2-a1*a2',12:'mix(a2,a1,vDiffuse.a)',13:'mix(a2,a1,tex.a)',14:'mix(a2,a1,uFactor.a)',16:'mix(a2,a1,cur.a)',18:'vec4(a1.rgb+a1.a*a2.rgb,a1.a)',19:'vec4(a1.rgb*a2.rgb+a1.a,a1.a)',20:'vec4(a1.rgb+(1.0-a1.a)*a2.rgb,a1.a)',21:'vec4((1.0-a1.rgb)*a2.rgb+a1.a,a1.a)',24:'vec4(vec3(4.0*dot(a1.rgb-0.5,a2.rgb-0.5)),4.0*dot(a1.rgb-0.5,a2.rgb-0.5))',25:'a1*a2+a0',26:'a0*a1+(1.0-a0)*a2'};
const ARGS={0:'vDiffuse',1:'cur',2:'tex',3:'uFactor',4:'vSpecular',6:'uFactor'};
function argExpression(code,problems){const base=ARGS[code&0xf];if(base===undefined){problems.push('texture stage argument '+code);return 'cur';}let e=base;if(code&0x10)e='(1.0-'+e+')';if(code&0x20)e=e+'.aaaa';return e;}
// Per-stage combiner source. Stage states default to MODULATE(texture,current)/SELECTARG1(texture) on stage 0 and DISABLE above.
// Like Direct3D 9, every stage result is clamped to 0..1 before the next stage reads it (MODULATE2X/4X lightmaps
// would otherwise carry values above 1 into the detail-texture stage and brighten the world).
export function combinerSource(stages,problems){
 let src='';
 for(let s=0;s<stages.length;s++){const st=stages[s];const colorOp=st.colorOp,alphaOp=st.alphaOp;
  if(colorOp===1)break;
  if(!OPS[colorOp]){problems.push('stage '+s+' colour op '+colorOp);break;}
  if(!OPS[alphaOp]||alphaOp===1&&s===0){problems.push('stage '+s+' alpha op '+alphaOp);break;}
  const generated=st.coordIndex&0xffff0000,set=st.coordIndex&0xffff;
  // D3DTSS_TCI_*: 0x10000 camera-space normal, 0x20000 camera-space position, 0x30000 camera-space reflection vector; anything else stops here.
  const source=generated===0?(st.transform?'vec4(vTexcoord'+Math.min(set,3)+',1.0,0.0)':'vec4(vTexcoord'+Math.min(set,3)+',0.0,1.0)'):generated===0x10000?'vec4(normalize(vCameraNormal),1.0)':generated===0x20000?'vec4(vCameraPosition,1.0)':generated===0x30000?'vec4(reflect(normalize(vCameraPosition),normalize(vCameraNormal)),1.0)':null;
  if(!source){problems.push('stage '+s+' generated texture coordinates 0x'+st.coordIndex.toString(16));break;}
  const sample=st.bound?'texture(uTexture'+s+', '+(st.transform?'(uTextureMatrix'+s+'*'+source+').xy':'('+source+').xy')+')':'vec4(0.0)';
  src+=' { vec4 tex='+sample+';vec4 a0='+argExpression(st.colorArg0,problems)+';vec4 a1='+argExpression(st.colorArg1,problems)+';vec4 a2='+argExpression(st.colorArg2,problems)+';vec4 c=('+OPS[colorOp]+');';
  src+='a0='+argExpression(st.alphaArg0,problems)+';a1='+argExpression(st.alphaArg1,problems)+';a2='+argExpression(st.alphaArg2,problems)+';vec4 al='+(alphaOp===1?'cur':'('+OPS[alphaOp]+')')+';cur=clamp(vec4(c.rgb,al.a),0.0,1.0); }\n';
 }
 return src;
}
export function createGeometryRenderer(gl,{framebuffer,width,height,events=cappedLog()}){
 let errorChecks=0;
 const programs=new Map(),buffers=new Map(),textures=new Map();
 const s3tc=gl.getExtension('WEBGL_compressed_texture_s3tc');
 const compile=(type,src)=>{const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error('Shader compile failed: '+log+'\n'+src);}return shader;};
 function program(key,attributes,stageCount,stages,positionT,alphaTest,problems){
  if(programs.has(key))return programs.get(key);
  // D3DCOLOR bytes arrive BGRA; normalized RGBA declarations must keep their order.
  const names=new Set(attributes.map(a=>a.name));
  const vs=`#version 300 es
layout(location=0) in vec4 aPosition;layout(location=1) in vec3 aNormal;layout(location=2) in vec4 aDiffuse;layout(location=3) in vec4 aSpecular;
layout(location=4) in vec4 aTexcoord0;layout(location=5) in vec4 aTexcoord1;layout(location=6) in vec4 aTexcoord2;layout(location=7) in vec4 aTexcoord3;
uniform mat4 uMatrix;uniform mat4 uModelView;uniform vec2 uTargetSize;out vec4 vDiffuse;out vec4 vSpecular;out vec2 vTexcoord0;out vec2 vTexcoord1;out vec2 vTexcoord2;out vec2 vTexcoord3;out vec3 vCameraPosition;out vec3 vCameraNormal;
// Fixed-function lighting: D3DLIGHT9 records in camera space (type, diffuse, ambient, position, direction, range, attenuation), material and global ambient.
uniform int uLighting;uniform vec4 uGlobalAmbient;uniform vec4 uMaterialDiffuse;uniform vec4 uMaterialAmbient;uniform vec4 uMaterialEmissive;uniform int uDiffuseSource;uniform int uAmbientSource;uniform int uLightCount;
uniform vec4 uLightType[8];uniform vec4 uLightDiffuse[8];uniform vec4 uLightAmbient[8];uniform vec4 uLightPosition[8];uniform vec4 uLightDirection[8];uniform vec4 uLightAttenuation[8];
vec4 lit(vec3 n,vec3 p,vec4 colour0){
 vec4 materialDiffuse=uDiffuseSource==1?colour0:uMaterialDiffuse;vec4 materialAmbient=uAmbientSource==1?colour0:uMaterialAmbient;
 vec3 c=uMaterialEmissive.rgb+uGlobalAmbient.rgb*materialAmbient.rgb;
 for(int i=0;i<8;i++){if(i>=uLightCount)break;float type=uLightType[i].x;if(type<0.5)continue;vec3 l;float att=1.0;
  if(type>2.5){l=-normalize(uLightDirection[i].xyz);}
  else{vec3 d=uLightPosition[i].xyz-p;float dist=length(d);if(dist>uLightPosition[i].w)continue;l=d/max(dist,1e-6);att=1.0/max(uLightAttenuation[i].x+uLightAttenuation[i].y*dist+uLightAttenuation[i].z*dist*dist,1e-6);
   if(type>1.5){float cosA=dot(-l,normalize(uLightDirection[i].xyz));float cosPhi=uLightAttenuation[i].w,cosTheta=uLightDirection[i].w;if(cosA<cosPhi)continue;if(cosA<cosTheta)att*=(cosA-cosPhi)/max(cosTheta-cosPhi,1e-6);}}
  c+=att*(uLightAmbient[i].rgb*materialAmbient.rgb+uLightDiffuse[i].rgb*materialDiffuse.rgb*max(dot(n,l),0.0));}
 return vec4(clamp(c,0.0,1.0),materialDiffuse.a);}
void main(){
 vCameraPosition=(uModelView*vec4(aPosition.xyz,1.0)).xyz;vCameraNormal=mat3(uModelView)*${names.has('normal')?'aNormal':'vec3(0.0,0.0,1.0)'};
 ${positionT?'float w=aPosition.w>0.0?1.0/aPosition.w:1.0;vec2 ndc=vec2(aPosition.x/uTargetSize.x*2.0-1.0,1.0-aPosition.y/uTargetSize.y*2.0);gl_Position=vec4(ndc*w,(aPosition.z*2.0-1.0)*w,w);':'vec4 p=uMatrix*vec4(aPosition.xyz,1.0);gl_Position=vec4(p.x,p.y,2.0*p.z-p.w,p.w);'}
 vec4 colour0=${names.has('diffuse')?(attributes.find(a=>a.name==='diffuse').bgra?'aDiffuse.bgra':'aDiffuse'):'vec4(1.0)'};vDiffuse=uLighting==1?lit(normalize(vCameraNormal),vCameraPosition,colour0):colour0;vSpecular=${names.has('specular')?(attributes.find(a=>a.name==='specular').bgra?'aSpecular.bgra':'aSpecular'):'vec4(0.0)'};
 vTexcoord0=aTexcoord0.xy;vTexcoord1=aTexcoord1.xy;vTexcoord2=aTexcoord2.xy;vTexcoord3=aTexcoord3.xy;}`;
  const fs=`#version 300 es
precision highp float;in vec4 vDiffuse;in vec4 vSpecular;in vec2 vTexcoord0;in vec2 vTexcoord1;in vec2 vTexcoord2;in vec2 vTexcoord3;in vec3 vCameraPosition;in vec3 vCameraNormal;
uniform sampler2D uTexture0;uniform sampler2D uTexture1;uniform sampler2D uTexture2;uniform sampler2D uTexture3;uniform mat4 uTextureMatrix0;uniform mat4 uTextureMatrix1;uniform mat4 uTextureMatrix2;uniform mat4 uTextureMatrix3;
uniform vec4 uFactor;uniform int uAlphaFunc;uniform float uAlphaRef;uniform int uFogMode;uniform vec4 uFogColor;uniform vec3 uFogParams;out vec4 oColor;
void main(){vec4 cur=vDiffuse;
${combinerSource(stages,problems)}
 if(uAlphaFunc==1)discard;if(uAlphaFunc==2&&!(cur.a<uAlphaRef))discard;if(uAlphaFunc==3&&!(cur.a==uAlphaRef))discard;if(uAlphaFunc==4&&!(cur.a<=uAlphaRef))discard;
 if(uAlphaFunc==5&&!(cur.a>uAlphaRef))discard;if(uAlphaFunc==6&&!(cur.a!=uAlphaRef))discard;if(uAlphaFunc==7&&!(cur.a>=uAlphaRef))discard;
 // D3DRS_FOGENABLE with linear (3), exp (1) or exp2 (2) mode on camera-space depth; fog colour replaces the RGB, alpha is kept.
 if(uFogMode!=0){float depth=length(vCameraPosition);float f=uFogMode==3?clamp((uFogParams.y-depth)/max(uFogParams.y-uFogParams.x,1e-6),0.0,1.0):uFogMode==1?exp(-uFogParams.z*depth):exp(-uFogParams.z*uFogParams.z*depth*depth);cur=vec4(mix(uFogColor.rgb,cur.rgb,clamp(f,0.0,1.0)),cur.a);}
 oColor=cur;}`;
  if(problems.length)return null;
  const p=gl.createProgram();const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Program link failed: '+gl.getProgramInfoLog(p));
  const entry={program:p,uniforms:Object.fromEntries(['uFogMode','uFogColor','uFogParams','uLighting','uGlobalAmbient','uMaterialDiffuse','uMaterialAmbient','uMaterialEmissive','uDiffuseSource','uAmbientSource','uLightCount','uLightType','uLightDiffuse','uLightAmbient','uLightPosition','uLightDirection','uLightAttenuation','uMatrix','uModelView','uTargetSize','uFactor','uAlphaFunc','uAlphaRef','uTexture0','uTexture1','uTexture2','uTexture3','uTextureMatrix0','uTextureMatrix1','uTextureMatrix2','uTextureMatrix3'].map(n=>[n,gl.getUniformLocation(p,n)]))};
  programs.set(key,entry);return entry;
 }
 function buffer(kind,resource,heap){
  const target=kind==='vertex'?gl.ARRAY_BUFFER:gl.ELEMENT_ARRAY_BUFFER;let entry=buffers.get(resource.pointer);
  const version=resource.writes||0;
  if(!entry){entry={handle:gl.createBuffer(),version:-1};buffers.set(resource.pointer,entry);}
  gl.bindBuffer(target,entry.handle);
  if(entry.version!==version){gl.bufferData(target,new Uint8Array(heap,resource.memory,resource.size),gl.STATIC_DRAW);entry.version=version;}
  return entry.handle;
 }
 function texture(resource,sampler,heap,problems){
  let entry=textures.get(resource.pointer);const version=resource.levels.reduce((n,l)=>n+(l.writes||0),0);
  if(!entry){entry={handle:gl.createTexture(),version:-1};textures.set(resource.pointer,entry);}
  gl.bindTexture(gl.TEXTURE_2D,entry.handle);
  if(entry.version!==version){
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   for(let i=0;i<resource.levels.length;i++){const level=resource.levels[i],decoded=decodeLevel(resource.format,level,heap);if(!decoded){problems.push('texture format '+resource.format);return null;}
    if(decoded.compressed&&!s3tc){gl.texImage2D(gl.TEXTURE_2D,i,gl.RGBA8,level.width,level.height,0,gl.RGBA,gl.UNSIGNED_BYTE,decodeDXT(decoded.name,level.width,level.height,decoded.data));}
    else if(decoded.compressed){const fmt={DXT1:s3tc.COMPRESSED_RGBA_S3TC_DXT1_EXT,DXT3:s3tc.COMPRESSED_RGBA_S3TC_DXT3_EXT,DXT5:s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT}[decoded.name];gl.compressedTexImage2D(gl.TEXTURE_2D,i,fmt,level.width,level.height,0,decoded.data);}
    else gl.texImage2D(gl.TEXTURE_2D,i,gl.RGBA8,level.width,level.height,0,gl.RGBA,gl.UNSIGNED_BYTE,decoded.data);}
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,resource.levels.length-1);entry.version=version;
  }
  const wrap={1:gl.REPEAT,2:gl.MIRRORED_REPEAT,3:gl.CLAMP_TO_EDGE,4:gl.CLAMP_TO_EDGE};
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap[sampler.addressU]||gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap[sampler.addressV]||gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,sampler.magFilter>=2?gl.LINEAR:gl.NEAREST);
  const mip=resource.levels.length>1?sampler.mipFilter:0;
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip===0?(sampler.minFilter>=2?gl.LINEAR:gl.NEAREST):mip===1?(sampler.minFilter>=2?gl.LINEAR_MIPMAP_NEAREST:gl.NEAREST_MIPMAP_NEAREST):(sampler.minFilter>=2?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST_MIPMAP_LINEAR));
  return entry.handle;
 }
 const typeOf=t=>gl[t];
 const transformPoint=(m,v)=>[v[0]*m[0]+v[1]*m[4]+v[2]*m[8]+m[12],v[0]*m[1]+v[1]*m[5]+v[2]*m[9]+m[13],v[0]*m[2]+v[1]*m[6]+v[2]*m[10]+m[14]];
 const transformDirection=(m,v)=>[v[0]*m[0]+v[1]*m[4]+v[2]*m[8],v[0]*m[1]+v[1]*m[5]+v[2]*m[9],v[0]*m[2]+v[1]*m[6]+v[2]*m[10]];
 const argb=v=>[((v>>>16)&255)/255,((v>>>8)&255)/255,(v&255)/255,(v>>>24)/255];
 // D3DRS_LIGHTING(137) with D3DLIGHT9 records in world space; the view matrix (row-vector) moves them into camera space.
 function applyLighting(entry,payload,rs,view,hasDiffuse,record){
  const lighting=rs[137]!==undefined?!!rs[137]:true;gl.uniform1i(entry.uniforms.uLighting,lighting?1:0);if(!lighting)return;
  const material=payload.material||[1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0];const colourVertex=rs[145]!==undefined?!!rs[145]:true;
  const source=(state,fallback)=>colourVertex&&hasDiffuse?(rs[state]??fallback):0;
  gl.uniform1i(entry.uniforms.uDiffuseSource,source(148,1));gl.uniform1i(entry.uniforms.uAmbientSource,source(150,0));
  gl.uniform4fv(entry.uniforms.uGlobalAmbient,argb(rs[139]??0));gl.uniform4fv(entry.uniforms.uMaterialDiffuse,material.slice(0,4));gl.uniform4fv(entry.uniforms.uMaterialAmbient,material.slice(4,8));gl.uniform4fv(entry.uniforms.uMaterialEmissive,material.slice(12,16));
  const lights=(payload.lights||[]).slice(0,8);const type=new Float32Array(32),diffuse=new Float32Array(32),ambient=new Float32Array(32),position=new Float32Array(32),direction=new Float32Array(32),attenuation=new Float32Array(32);
  lights.forEach((l,i)=>{if(!l||!l.enabled)return;const d=l.data;type[i*4]=d[0];diffuse.set(d.slice(1,5),i*4);ambient.set(d.slice(9,13),i*4);const p=transformPoint(view,d.slice(13,16));position.set([p[0],p[1],p[2],d[19]],i*4);const dir=transformDirection(view,d.slice(16,19));direction.set([dir[0],dir[1],dir[2],Math.cos(d[24]/2)],i*4);attenuation.set([d[21],d[22],d[23],Math.cos(d[25]/2)],i*4);});
  gl.uniform1i(entry.uniforms.uLightCount,lights.length);gl.uniform4fv(entry.uniforms.uLightType,type);gl.uniform4fv(entry.uniforms.uLightDiffuse,diffuse);gl.uniform4fv(entry.uniforms.uLightAmbient,ambient);gl.uniform4fv(entry.uniforms.uLightPosition,position);gl.uniform4fv(entry.uniforms.uLightDirection,direction);gl.uniform4fv(entry.uniforms.uLightAttenuation,attenuation);
  record.lighting={lights:lights.filter(l=>l&&l.enabled).length,ambient:rs[139]??0,diffuseSource:source(148,1)};
 }
 function draw(payload){
  const problems=[];const record={type:payload.type,primitives:payload.primitives,problems};
  if(payload.shaders&&(payload.shaders.vertex||payload.shaders.pixel))problems.push('programmable shaders bound');
  const streams=payload.streams||[{buffer:payload.vertexBuffer,offset:payload.vertexOffset||0,stride:payload.stride}];
  const layout=vertexLayout({fvf:payload.fvf,elements:payload.elements,stride:payload.stride,strides:streams.map(st=>st&&st.buffer?st.stride:undefined)});problems.push(...layout.problems);
  const positionT=layout.attributes.some(a=>a.name==='positionT');
  const stages=[];for(let s=0;s<4;s++){const st=payload.stages[s]||{};const bound=!!payload.textures[s];stages.push({colorOp:st[1]??(s===0?4:1),colorArg1:st[2]??2,colorArg2:st[3]??1,colorArg0:st[26]??1,alphaOp:st[4]??(s===0?2:1),alphaArg1:st[5]??2,alphaArg2:st[6]??1,alphaArg0:st[27]??1,coordIndex:st[11]??s,transform:(st[24]??0)!==0,bound});}
  const prim=PRIMITIVES[payload.type];if(!prim)problems.push('primitive type '+payload.type);
  const rs=payload.renderStates;const alphaFunc=rs[15]?(rs[25]??8):8;
  const key=JSON.stringify([layout.attributes.map(a=>[a.name,!!a.bgra]),stages.map(s=>[s.colorOp,s.colorArg0,s.colorArg1,s.colorArg2,s.alphaOp,s.alphaArg0,s.alphaArg1,s.alphaArg2,s.coordIndex,s.transform,s.bound]),positionT]);

  if(rs[60]!==undefined&&rs[60]!==0xffffffff)record.factor=rs[60]>>>0;
  const entry=problems.length?null:program(key,layout.attributes,stages.length,stages,positionT,alphaFunc,problems);
  if(problems.length){record.skipped=true;events.push(record);return record;}
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  const vp=payload.viewport;gl.viewport(vp.x,height-vp.y-vp.height,vp.width,vp.height);gl.depthRange(vp.minZ,vp.maxZ);
  gl.useProgram(entry.program);
  const slots={position:0,positionT:0,normal:1,diffuse:2,specular:3,texcoord0:4,texcoord1:5,texcoord2:6,texcoord3:7};
  for(let i=0;i<8;i++)gl.disableVertexAttribArray(i);
  const bindAttributes=baseVertex=>{let bound=-1;
   for(const a of layout.attributes){const slot=slots[a.name];if(slot===undefined)continue;const st=streams[a.stream];
    if(bound!==a.stream){gl.bindBuffer(gl.ARRAY_BUFFER,buffer('vertex',st.buffer,payload.heap));bound=a.stream;}
    gl.enableVertexAttribArray(slot);const at=st.offset+a.offset+baseVertex*st.stride;
    if(a.bgra){gl.vertexAttribPointer(slot,4,gl.UNSIGNED_BYTE,true,st.stride,at);record.bgra=true;}
    else gl.vertexAttribPointer(slot,a.size,typeOf(a.type),!!a.normalized,st.stride,at);}};
  bindAttributes(0);record.streams=[...new Set(layout.attributes.map(a=>a.stream))].length;
  const t=payload.transforms;const modelView=multiply(t.world||IDENTITY,t.view||IDENTITY),combined=multiply(modelView,t.projection||IDENTITY);
  gl.uniformMatrix4fv(entry.uniforms.uMatrix,false,combined);gl.uniformMatrix4fv(entry.uniforms.uModelView,false,modelView);
  applyLighting(entry,payload,rs,t.view||IDENTITY,layout.attributes.some(a=>a.name==='diffuse'),record);
  // Fog: table mode (35) wins over vertex mode (140); start/end/density arrive as raw float bits in the render-state values.
  const bits=v=>{const b=new DataView(new ArrayBuffer(4));b.setUint32(0,v>>>0,true);return b.getFloat32(0,true);};
  const fogMode=rs[28]?((rs[35]??0)||(rs[140]??0)):0;gl.uniform1i(entry.uniforms.uFogMode,fogMode);
  if(fogMode){gl.uniform4fv(entry.uniforms.uFogColor,argb(rs[34]??0));gl.uniform3f(entry.uniforms.uFogParams,bits(rs[36]??0),bits(rs[37]??0x3f800000),bits(rs[38]??0x3f800000));record.fog={mode:fogMode,start:bits(rs[36]??0),end:bits(rs[37]??0x3f800000)};}gl.uniform2f(entry.uniforms.uTargetSize,width,height);
  const factor=(rs[60]??0xffffffff)>>>0;gl.uniform4f(entry.uniforms.uFactor,((factor>>16)&255)/255,((factor>>8)&255)/255,(factor&255)/255,(factor>>>24)/255);
  gl.uniform1i(entry.uniforms.uAlphaFunc,alphaFunc);gl.uniform1f(entry.uniforms.uAlphaRef,((rs[24]??0)&255)/255);
  for(let s=0;s<4;s++){const tex=payload.textures[s];gl.activeTexture(gl.TEXTURE0+s);if(tex){if(!texture(tex.resource,tex.sampler,payload.heap,problems)){record.skipped=true;events.push(record);return record;}}else gl.bindTexture(gl.TEXTURE_2D,null);
   gl.uniform1i(entry.uniforms['uTexture'+s],s);if(stages[s].transform)gl.uniformMatrix4fv(entry.uniforms['uTextureMatrix'+s],false,t['texture'+s]||IDENTITY);}
  const cull=rs[22]??3;if(cull===1)gl.disable(gl.CULL_FACE);else{gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(cull===2?gl.CCW:gl.CW);}
  const mask=rs[168]??15;gl.colorMask(!!(mask&1),!!(mask&2),!!(mask&4),!!(mask&8));
  if(rs[174]&&payload.scissor){gl.enable(gl.SCISSOR_TEST);const [l,tp,r,b]=payload.scissor;gl.scissor(l,height-b,r-l,b-tp);}else gl.disable(gl.SCISSOR_TEST);
  const count=prim.count(payload.primitives);
  if(payload.indexBuffer){const handle=buffer('index',payload.indexBuffer,payload.heap);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,handle);
   const wide=payload.indexBuffer.format===102;
   // D3D adds BaseVertexIndex to every index; WebGL2 has no base-vertex draw, so re-point the vertex attributes instead.
   if(payload.baseVertex)bindAttributes(payload.baseVertex);
   gl.drawElements(gl[prim.mode],count,wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,payload.startIndex*(wide?4:2));
  }else gl.drawArrays(gl[prim.mode],payload.startVertex||0,count);
  // gl.getError() waits for the GPU in Chrome; it is checked on the first 256 draws and then every 256th draw.
  // WebGL errors stay latched until read, so a failure is still reported (attributed to the checked draw).
  const checkError=errorChecks++<256||(errorChecks&255)===0;const error=checkError?gl.getError():0;if(error){record.glError=error;record.skipped=true;}else record.drawn=count;
  events.push(record);return record;
 }
 function release(resource){const map=resource.kind==='texture'?textures:buffers;const entry=map.get(resource.pointer);if(!entry)return;if(resource.kind==='texture')gl.deleteTexture(entry.handle);else gl.deleteBuffer(entry.handle);map.delete(resource.pointer);}
 function dispose(){for(const e of programs.values())gl.deleteProgram(e.program);for(const e of buffers.values())gl.deleteBuffer(e.handle);for(const e of textures.values())gl.deleteTexture(e.handle);programs.clear();buffers.clear();textures.clear();}
 return {draw,release,dispose,events,caches:()=>({programs:programs.size,buffers:buffers.size,textures:textures.size})};
}
