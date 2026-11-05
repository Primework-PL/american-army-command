import assert from 'node:assert/strict';
import {vertexLayout,decodeLevel,decodeDXT,multiply,combinerSource,createGeometryRenderer,PRIMITIVES} from './d3d-geometry.mjs';
// DXT to RGBA8 (WebGL2 without S3TC, iPhones): DXT1 four/three-color modes, DXT3 explicit and DXT5 interpolated alpha, levels under 4x4.
{let o=decodeDXT('DXT1',4,4,new Uint8Array([0x00,0xf8,0x1f,0x00,0,0,0,0]));assert.deepEqual([...o.slice(0,4)],[255,0,0,255]);
 o=decodeDXT('DXT1',4,4,new Uint8Array([0x1f,0x00,0x00,0xf8,0xff,0xff,0xff,0xff]));assert.deepEqual([...o.slice(0,4)],[0,0,0,0]);
 o=decodeDXT('DXT5',2,2,new Uint8Array([255,0,0x49,0x92,0x24,0x49,0x92,0x24,0x00,0xf8,0x1f,0x00,0,0,0,0]));assert.equal(o.length,16);assert.deepEqual([...o.slice(0,4)],[255,0,0,0]);
 o=decodeDXT('DXT3',4,4,new Uint8Array([0xff,0,0,0,0,0,0,0,0x00,0xf8,0x1f,0x00,0,0,0,0]));assert.deepEqual([o[3],o[7],o[11]],[255,255,0]);console.log('PASS DXT1/3/5 software decode for WebGL2 without S3TC');}
{const l=vertexLayout({fvf:0x44,stride:20});assert.deepEqual(l.problems,[]);assert.deepEqual(l.attributes.map(a=>[a.name,a.offset,a.size,a.type]),[['positionT',0,4,'FLOAT'],['diffuse',16,4,'UNSIGNED_BYTE']]);assert.ok(l.attributes[1].bgra);
 const m=vertexLayout({fvf:0x112,stride:32});assert.deepEqual(m.attributes.map(a=>[a.name,a.offset,a.size]),[['position',0,3],['normal',12,3],['texcoord0',24,2]]);assert.deepEqual(m.problems,[]);
 const two=vertexLayout({fvf:0x252|(1<<16),stride:48});assert.deepEqual(two.attributes.map(a=>[a.name,a.offset,a.size]),[['position',0,3],['normal',12,3],['diffuse',24,4],['texcoord0',28,3],['texcoord1',40,2]]);
 assert.ok(vertexLayout({fvf:0x112,stride:16}).problems.some(p=>p.includes('stride')));assert.ok(vertexLayout({fvf:0x40,stride:4}).problems.some(p=>p.includes('position')));
 const d=vertexLayout({elements:[{stream:0,offset:0,type:2,usage:0,usageIndex:0},{stream:0,offset:12,type:2,usage:3,usageIndex:0},{stream:0,offset:24,type:4,usage:10,usageIndex:0},{stream:0,offset:28,type:1,usage:5,usageIndex:1}],stride:36});
 assert.deepEqual(d.attributes.map(a=>[a.name,a.offset,a.size]),[['position',0,3],['normal',12,3],['diffuse',24,4],['texcoord1',28,2]]);assert.deepEqual(d.problems,[]);
 assert.ok(vertexLayout({elements:[{stream:1,offset:0,type:2,usage:0,usageIndex:0}],stride:12}).problems.some(p=>p.includes('stream 1')));assert.ok(vertexLayout({elements:[{stream:0,offset:0,type:2,usage:6,usageIndex:0}],stride:12}).problems.length>=2);
 console.log('PASS vertex layouts: FVF position/RHW/normal/colour/texcoord sizes, declarations, stride and stream problems');}
{const heap=new ArrayBuffer(256);const b=new Uint8Array(heap);b.set([0x11,0x22,0x33,0x44, 0xaa,0xbb,0xcc,0xdd],16);
 assert.deepEqual([...decodeLevel(21,{memory:16,size:8,width:2,height:1},heap).data],[0x33,0x22,0x11,0x44,0xcc,0xbb,0xaa,0xdd]);assert.deepEqual([...decodeLevel(22,{memory:16,size:8,width:2,height:1},heap).data],[0x33,0x22,0x11,255,0xcc,0xbb,0xaa,255]);
 new DataView(heap).setUint16(32,0xf800,true);new DataView(heap).setUint16(34,0x07e0,true);assert.deepEqual([...decodeLevel(23,{memory:32,size:4,width:2,height:1},heap).data],[255,0,0,255,0,255,0,255]);
 new DataView(heap).setUint16(40,0x801f,true);assert.deepEqual([...decodeLevel(25,{memory:40,size:2,width:1,height:1},heap).data],[0,0,255,255]);new DataView(heap).setUint16(42,0xf0f0,true);assert.deepEqual([...decodeLevel(26,{memory:42,size:2,width:1,height:1},heap).data],[0,255,0,255]);
 b[48]=7;assert.deepEqual([...decodeLevel(28,{memory:48,size:1,width:1,height:1},heap).data],[255,255,255,7]);assert.deepEqual([...decodeLevel(50,{memory:48,size:1,width:1,height:1},heap).data],[7,7,7,255]);b[49]=9;assert.deepEqual([...decodeLevel(51,{memory:48,size:2,width:1,height:1},heap).data],[7,7,7,9]);
 const dxt=decodeLevel(0x31545844,{memory:0,size:8,width:4,height:4},heap);assert.equal(dxt.compressed,true);assert.equal(dxt.name,'DXT1');assert.equal(dxt.data.length,8);assert.equal(decodeLevel(99,{memory:0,size:8,width:1,height:1},heap),null);
 console.log('PASS texture decoding: BGRA swizzle, X8 alpha, 565/1555/4444 expansion, A8/L8/A8L8 and DXT pass-through');}
{const t=[1,0,0,0,0,1,0,0,0,0,1,0,5,6,7,1],s=[2,0,0,0,0,2,0,0,0,0,2,0,0,0,0,1];const ts=multiply(t,s),st=multiply(s,t);assert.deepEqual([...ts.slice(12)],[10,12,14,1]);assert.deepEqual([...st.slice(12)],[5,6,7,1]);
 assert.equal(PRIMITIVES[4].count(2),6);assert.equal(PRIMITIVES[5].count(2),4);assert.equal(PRIMITIVES[6].count(3),5);assert.equal(PRIMITIVES[2].count(3),6);assert.equal(PRIMITIVES[3].count(3),4);assert.equal(PRIMITIVES[1].count(3),3);
 const problems=[];const src=combinerSource([{colorOp:4,colorArg1:2,colorArg2:1,alphaOp:2,alphaArg1:2,alphaArg2:1,coordIndex:0,transform:false,bound:true},{colorOp:1}],problems);assert.deepEqual(problems,[]);assert.ok(src.includes('texture(uTexture0, (vec4(vTexcoord0,0.0,1.0)).xy)'));assert.ok(src.includes('vec4 c=(a1*a2)'));
 const bad=[];combinerSource([{colorOp:99,alphaOp:2,colorArg1:2,colorArg2:1,alphaArg1:2,alphaArg2:1,coordIndex:0,bound:true}],bad);assert.ok(bad[0].includes('colour op 99'));const gen=[];combinerSource([{colorOp:4,alphaOp:2,colorArg1:2,colorArg2:1,alphaArg1:2,alphaArg2:1,coordIndex:0x40000,bound:true}],gen);assert.ok(gen[0].includes('generated'));
 const cam=[];const camSrc=combinerSource([{colorOp:4,alphaOp:2,colorArg1:2,colorArg2:1,alphaArg1:2,alphaArg2:1,coordIndex:0x20000,transform:true,bound:true}],cam);assert.deepEqual(cam,[]);assert.ok(camSrc.includes('uTextureMatrix0*vec4(vCameraPosition,1.0)'));assert.ok(combinerSource([{colorOp:4,alphaOp:2,colorArg1:2,colorArg2:1,alphaArg1:2,alphaArg2:1,coordIndex:0x30001,transform:false,bound:true}],[]).includes('reflect('));
 const extra=[];const extraSrc=combinerSource([{colorOp:18,colorArg1:2,colorArg2:0,colorArg0:1,alphaOp:2,alphaArg1:2,alphaArg2:1,alphaArg0:1,coordIndex:0,bound:true},{colorOp:26,colorArg0:3,colorArg1:2,colorArg2:1,alphaOp:25,alphaArg0:1,alphaArg1:2,alphaArg2:0,coordIndex:1,bound:true}],extra);assert.deepEqual(extra,[]);assert.ok(extraSrc.includes('a1.rgb+a1.a*a2.rgb')&&extraSrc.includes('a0*a1+(1.0-a0)*a2')&&extraSrc.includes('vec4 a0=uFactor'));
 const mods=[];const src2=combinerSource([{colorOp:13,colorArg1:0x12,colorArg2:0x21,alphaOp:3,alphaArg1:2,alphaArg2:0,coordIndex:1,transform:true,bound:true}],mods);assert.deepEqual(mods,[]);assert.ok(src2.includes('(1.0-tex)')&&src2.includes('cur.aaaa')&&src2.includes('uTextureMatrix0')&&src2.includes('vTexcoord1'));
 console.log('PASS matrices, primitive counts and stage combiners: row-vector order, modifiers, transforms, explicit unsupported ops and generated coordinates');}
{// Fake WebGL2 context recording calls
 const calls=[];const gl=new Proxy({},{get:(_,name)=>{if(name==='getShaderParameter'||name==='getProgramParameter')return ()=>true;if(name==='getError')return ()=>0;if(name==='getExtension')return ()=>({COMPRESSED_RGBA_S3TC_DXT1_EXT:1,COMPRESSED_RGBA_S3TC_DXT3_EXT:2,COMPRESSED_RGBA_S3TC_DXT5_EXT:3});if(name==='getUniformLocation')return (p,n)=>n;
  if(['createShader','createProgram','createBuffer','createTexture'].includes(name))return ()=>({name});if(typeof name==='string'&&name.toUpperCase()===name)return name;return (...args)=>{calls.push([name,...args.map(a=>a instanceof Uint8Array||a instanceof Float32Array?a.length:a)]);};}});
 const r=createGeometryRenderer(gl,{framebuffer:'fb',width:1024,height:768});const heap=new ArrayBuffer(4096);
 const vb={kind:'vertexBuffer',pointer:1,memory:0,size:96,writes:1},ib={kind:'indexBuffer',pointer:2,memory:96,size:12,format:101,writes:1};
 const base={type:4,primitives:2,fvf:0x112,elements:null,stride:32,vertexBuffer:vb,vertexOffset:0,indexBuffer:ib,heap,baseVertex:0,startIndex:0,transforms:{},textures:[null,null,null,null],stages:[{},{},{},{}],renderStates:{22:3},viewport:{x:0,y:0,width:1024,height:768,minZ:0,maxZ:1},scissor:[0,0,1024,768],shaders:{vertex:0,pixel:0}};
 const rec=r.draw(base);assert.equal(rec.drawn,6);assert.ok(!rec.skipped);assert.ok(calls.some(c=>c[0]==='drawElements'&&c[1]==='TRIANGLES'&&c[2]===6&&c[3]==='UNSIGNED_SHORT'&&c[4]===0));assert.equal(calls.filter(c=>c[0]==='bufferData').length,2);assert.ok(calls.some(c=>c[0]==='frontFace'&&c[1]==='CW'));
 calls.length=0;r.draw({...base,startIndex:3,baseVertex:2});assert.ok(calls.some(c=>c[0]==='drawElements'&&c[4]===6));assert.equal(calls.filter(c=>c[0]==='bufferData').length,0);assert.ok(calls.some(c=>c[0]==='vertexAttribPointer'&&c[6]===64));assert.equal(r.caches().programs,1);
 vb.writes=2;calls.length=0;r.draw({...base,indexBuffer:null,startVertex:1});assert.equal(calls.filter(c=>c[0]==='bufferData').length,1);assert.ok(calls.some(c=>c[0]==='drawArrays'&&c[2]===1&&c[3]===6));
 const skipped=r.draw({...base,shaders:{vertex:5,pixel:0}});assert.equal(skipped.skipped,true);assert.ok(skipped.problems[0].includes('shaders'));
 const tex={kind:'texture',pointer:9,format:21,levels:[{width:2,height:2,memory:200,size:16,writes:1},{width:1,height:1,memory:216,size:4,writes:1}]};calls.length=0;
 const textured=r.draw({...base,textures:[{resource:tex,sampler:{addressU:3,addressV:1,magFilter:2,minFilter:2,mipFilter:2}},null,null,null],stages:[{1:4,2:2,3:0},{},{},{}],renderStates:{15:1,25:5,24:128,22:1}});assert.equal(textured.drawn,6);assert.equal(calls.filter(c=>c[0]==='texImage2D').length,2);assert.ok(calls.some(c=>c[0]==='texParameteri'&&c[2]==='TEXTURE_MIN_FILTER'&&c[3]==='LINEAR_MIPMAP_LINEAR'));assert.ok(calls.some(c=>c[0]==='uniform1i'&&c[1]==='uAlphaFunc'&&c[2]===5));assert.ok(calls.some(c=>c[0]==='disable'&&c[1]==='CULL_FACE'));assert.equal(r.caches().textures,1);
 r.release(tex);assert.equal(r.caches().textures,0);const unsupported=r.draw({...base,stages:[{1:4,2:2,3:1,11:0x40000},{},{},{}],textures:[{resource:tex,sampler:{}},null,null,null]});assert.equal(unsupported.skipped,true);
 calls.length=0;const foggy=r.draw({...base,renderStates:{22:3,28:1,35:3,34:0xff8090a0,36:0x44160000,37:0x45bb8000}});assert.equal(foggy.drawn,6);assert.deepEqual(foggy.fog,{mode:3,start:600,end:6000});assert.ok(calls.some(c=>c[0]==='uniform1i'&&c[1]==='uFogMode'&&c[2]===3));assert.ok(calls.some(c=>c[0]==='uniform4fv'&&c[1]==='uFogColor'));
 const unfogged=r.draw({...base,renderStates:{22:3,28:0,35:3}});assert.equal(unfogged.fog,undefined);
 const camera=r.draw({...base,stages:[{1:4,2:2,3:1,11:0x20000,24:3},{},{},{}],textures:[{resource:tex,sampler:{}},null,null,null],transforms:{texture0:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}});assert.equal(camera.drawn,6);
 const vb1={kind:'vertexBuffer',pointer:3,memory:200,size:64,writes:1};calls.length=0;
 const two=r.draw({...base,fvf:0,elements:[{stream:0,offset:0,type:2,usage:0,usageIndex:0},{stream:1,offset:0,type:1,usage:5,usageIndex:0}],streams:[{buffer:vb,offset:0,stride:12},{buffer:vb1,offset:4,stride:8},null],baseVertex:1});assert.equal(two.drawn,6);assert.equal(two.streams,2);
 assert.ok(calls.some(c=>c[0]==='vertexAttribPointer'&&c[1]===4&&c[5]===8&&c[6]===4+8));assert.ok(calls.some(c=>c[0]==='vertexAttribPointer'&&c[1]===0&&c[5]===12&&c[6]===12));
 const unbound=r.draw({...base,fvf:0,elements:[{stream:0,offset:0,type:2,usage:0,usageIndex:0},{stream:2,offset:0,type:1,usage:5,usageIndex:0}],streams:[{buffer:vb,offset:0,stride:12},null,null]});assert.equal(unbound.skipped,true);assert.ok(unbound.problems[0].includes('stream 2'));
 // D3DCOLOR is BGRA in little-endian vertex memory; UBYTE4N is already RGBA.
 // Switching formats with identical semantic names must not reuse the wrong shader.
 const colours=type=>({...base,fvf:0,stride:20,elements:[
  {stream:0,offset:0,type:2,usage:0,usageIndex:0},
  {stream:0,offset:12,type,usage:10,usageIndex:0},
  {stream:0,offset:16,type,usage:10,usageIndex:1}]});
 calls.length=0;assert.equal(r.draw(colours(4)).drawn,6);
 let vertexSource=calls.find(c=>c[0]==='shaderSource'&&c[2].includes('void main()')&&c[2].includes('aDiffuse'))?.[2];
 assert.ok(vertexSource?.includes('vec4 colour0=aDiffuse.bgra'));
 assert.ok(vertexSource?.includes('vSpecular=aSpecular.bgra'));
 const colourPrograms=r.caches().programs;
 calls.length=0;assert.equal(r.draw(colours(8)).drawn,6);
 vertexSource=calls.find(c=>c[0]==='shaderSource'&&c[2].includes('aDiffuse'))?.[2];
 assert.ok(vertexSource?.includes('vec4 colour0=aDiffuse;'));
 assert.ok(vertexSource?.includes('vSpecular=aSpecular;'));
 assert.equal(r.caches().programs,colourPrograms+1);
 calls.length=0;r.draw(colours(4));assert.ok(!calls.some(c=>c[0]==='shaderSource'));
 console.log('PASS D3DCOLOR diffuse/specular swizzle and distinct RGBA shader cache');
 r.dispose();assert.deepEqual(r.caches(),{programs:0,buffers:0,textures:0});
 console.log('PASS geometry renderer on a recording GL: cached uploads by write count, base-vertex re-pointing, arrays vs elements, texture levels and samplers, alpha test, cull, explicit skips for shaders and generated coordinates');}
