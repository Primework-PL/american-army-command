// Bounded GDI software rasteriser over guest-memory DIB sections. 32-bit BI_RGB/BI_BITFIELDS surfaces only.
// Glyph rendering: DrawTextW / DrawTextA only (OffscreenCanvas); the other text calls fail explicitly so the boundary stays visible.
const SRCCOPY=0x00cc0020;
export function createGdi({view,objects,events,allocate,free=()=>{},wide,newObject}){
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true),getInt=p=>view.getInt32(p,true),putInt=(p,v)=>view.setInt32(p,v|0,true);
 const valid=(p,n=4)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const out=(value,bytes,error=0)=>({handled:true,value:value>>>0,bytes,error});
 const object=(type,properties)=>newObject(type,properties);
 const dc=h=>{const o=objects.get(h);return o&&o.type==='dc'?o:null;};
 const surface=d=>{const b=d.bitmap?objects.get(d.bitmap):null;if(!b||b.type!=='bitmap'||!b.bits)throw new Error('GDI drawing requires a DIB section selected into the device context');return b;};
 const colorToPixel=c=>(((c&0xff)<<16)|(c&0xff00)|((c>>>16)&0xff)|0xff000000)>>>0;// COLORREF 0x00BBGGRR -> BGRA memory (little-endian 0xAARRGGBB)
 const pixelToColor=p=>(((p&0xff)<<16)|(p&0xff00)|((p>>>16)&0xff))>>>0;
 const address=(b,x,y)=>{if(x<0||y<0||x>=b.width||y>=b.height)return 0;const row=b.topDown?y:b.height-1-y;return b.bits+row*b.stride+x*(b.bitsPerPixel>>3);};
 const nearest=(b,color)=>{let best=0,bestDistance=Infinity;const r=color&0xff,g=(color>>>8)&0xff,bl=(color>>>16)&0xff;b.palette.forEach((entry,i)=>{const d=(r-(entry&0xff))**2+(g-((entry>>>8)&0xff))**2+(bl-((entry>>>16)&0xff))**2;if(d<bestDistance){bestDistance=d;best=i;}});return best;};
 const toPixel=(b,color)=>b.bitsPerPixel===8?nearest(b,color):colorToPixel(color);
 const readPixel=(b,p)=>b.bitsPerPixel===8?view.getUint8(p):get(p);
 const writePixel=(b,p,value)=>{if(b.bitsPerPixel===8)view.setUint8(p,value&0xff);else put(p,value);};
 const invertPixel=(b,p)=>{if(b.bitsPerPixel===8)view.setUint8(p,nearest(b,pixelToColor(b.palette[view.getUint8(p)])^0xffffff));else put(p,get(p)^0x00ffffff);};
 const clipOf=d=>{const b=surface(d);let r=[0,0,b.width,b.height];if(d.clip){const c=objects.get(d.clip);if(c&&c.type==='region')r=[Math.max(r[0],c.rect[0]),Math.max(r[1],c.rect[1]),Math.min(r[2],c.rect[2]),Math.min(r[3],c.rect[3])];}return r;};
 const plot=(d,b,clip,x,y,pixel)=>{x+=d.origin[0];y+=d.origin[1];if(x<clip[0]||y<clip[1]||x>=clip[2]||y>=clip[3])return;writePixel(b,address(b,x,y),pixel);};
 const fill=(d,rect,pixel,mode='set')=>{const b=surface(d),clip=clipOf(d);const [l,t,r,bt]=[Math.max(rect[0]+d.origin[0],clip[0]),Math.max(rect[1]+d.origin[1],clip[1]),Math.min(rect[2]+d.origin[0],clip[2]),Math.min(rect[3]+d.origin[1],clip[3])];for(let y=t;y<bt;y++)for(let x=l;x<r;x++){const p=address(b,x,y);if(mode==='invert')invertPixel(b,p);else writePixel(b,p,pixel);}return [l,t,r,bt];};
 // DrawTextW / DrawTextA (8 Nov 2026, OWNER-TASKS 34): D3D9Drv's built-in D3DX font draws its glyph sheet and the
 // loading text with DrawText into a 32-bit DIB section, then copies the grey levels into a texture. The browser engine
 // reaches it once the guest runs a real full-screen device (the in-game Full Screen box, StartupFullscreen=True).
 // Glyphs come from an OffscreenCanvas (worker / page) in the selected LOGFONT; without one (node) the text is only
 // measured. Single line, line breaks and DT_WORDBREAK; DT_CALCRECT, DT_CENTER / RIGHT, DT_VCENTER / BOTTOM, DT_NOCLIP.
 let textCanvas=null;
 const fontCss=f=>{const px=Math.max(1,Math.abs(f?f.height|0:0)||13)*(f&&f.height>0?0.8:1);const face=String(f&&f.face||'').trim();
  const fam=/courier|mono|console|fixedsys|terminal/i.test(face)?'monospace':/times|serif|georgia/i.test(face)&&!/sans/i.test(face)?'serif':'sans-serif';
  return {px,css:(f&&f.italic?'italic ':'')+Math.max(100,Math.min(900,Math.round(((f&&f.weight)||400)/100)*100))+' '+px.toFixed(2)+'px '+(face?'"'+face.replace(/"/g,'')+'", ':'')+fam};};
 const textContext=()=>{if(textCanvas===null){try{textCanvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(64,64):false;}catch{textCanvas=false;}}return textCanvas?textCanvas.getContext('2d',{willReadFrequently:true}):null;};
 function drawText(isWide,a){const h=a(0),str=a(1),count=a(2)|0,rp=a(3),format=a(4)>>>0;const d=dc(h);if(!d||!valid(rp,16)||!str)return out(0,20);
  let text='';if(isWide){for(let i=0;(count<0||i<count)&&i<8192;i++){const c=view.getUint16(str+i*2,true);if(count<0&&!c)break;text+=String.fromCharCode(c);}}
  else{for(let i=0;(count<0||i<count)&&i<8192;i++){const c=view.getUint8(str+i);if(count<0&&!c)break;text+=String.fromCharCode(c);}}
  if(!(format&0x800))text=text.replace(/&(.)/g,'$1');// DT_NOPREFIX off: "&x" draws x (the underline is not drawn)
  text=text.replace(/\t/g,'    ');
  const font=d.font?objects.get(d.font):null,{px,css}=fontCss(font),ctx=textContext();if(ctx)ctx.font=css;
  const width=t=>ctx?ctx.measureText(t).width:t.length*px*0.55;
  let ascent=Math.ceil(px*0.9),descent=Math.ceil(px*0.25);if(ctx){const m=ctx.measureText('Hg');if(m.fontBoundingBoxAscent)ascent=Math.ceil(m.fontBoundingBoxAscent);if(m.fontBoundingBoxDescent)descent=Math.ceil(m.fontBoundingBoxDescent);}
  const lineH=ascent+descent,rect=[0,4,8,12].map(o=>getInt(rp+o)),boxW=rect[2]-rect[0];
  let lines=format&0x20?[text.replace(/\r?\n/g,' ')]:text.split(/\r?\n/);
  if(format&0x10&&!(format&0x20)&&boxW>0)lines=lines.flatMap(l=>{const words=l.split(/(\s+)/),out=[];let cur='';for(const w of words){if(cur&&width(cur+w)>boxW&&w.trim()){out.push(cur.trimEnd());cur=w.trimStart();}else cur+=w;}out.push(cur);return out;});
  const widths=lines.map(width),textW=Math.ceil(Math.max(0,...widths)),textH=lineH*lines.length;
  if(format&0x400){putInt(rp+8,rect[0]+textW);putInt(rp+12,rect[1]+textH);events.push({operation:isWide?'DrawTextW':'DrawTextA',calcRect:[textW,textH],font:css});return out(textH,20);}
  const top=format&0x20&&format&0x4?rect[1]+Math.floor((rect[3]-rect[1]-lineH)/2):format&0x20&&format&0x8?rect[3]-lineH:rect[1];
  let drawn=0;
  if(ctx&&textW>0){const b=surface(d),clip=format&0x100?[0,0,b.width,b.height]:clipOf(d);const cw=Math.min(4096,textW+2),ch=Math.min(4096,textH+2);
   if(textCanvas.width<cw||textCanvas.height<ch){textCanvas.width=Math.max(textCanvas.width,cw);textCanvas.height=Math.max(textCanvas.height,ch);}
   ctx.font=css;ctx.clearRect(0,0,cw,ch);ctx.fillStyle='#fff';ctx.textBaseline='alphabetic';lines.forEach((l,i)=>ctx.fillText(l,0,i*lineH+ascent));
   const img=ctx.getImageData(0,0,cw,ch).data,fg=d.textColor&0xffffff,bg=d.bkColor&0xffffff,opaque=d.bkMode===2;
   const mix=(c0,c1,t)=>{const r=(x,s)=>(x>>>s)&0xff;return ((Math.round(r(c0,0)*(1-t)+r(c1,0)*t))|(Math.round(r(c0,8)*(1-t)+r(c1,8)*t)<<8)|(Math.round(r(c0,16)*(1-t)+r(c1,16)*t)<<16))>>>0;};
   lines.forEach((l,i)=>{const lw=Math.ceil(widths[i]);const x0=format&0x1?rect[0]+Math.floor((boxW-lw)/2):format&0x2?rect[2]-lw:rect[0];const y0=top+i*lineH;
    for(let y=0;y<lineH;y++)for(let x=0;x<lw;x++){const tx=x0+x+d.origin[0],ty=y0+y+d.origin[1];if(tx<clip[0]||ty<clip[1]||tx>=clip[2]||ty>=clip[3])continue;
     const al=img[((i*lineH+y)*cw+x)*4+3]/255;if(!opaque&&al===0)continue;const p=address(b,tx,ty);if(!p)continue;
     const under=opaque?bg:pixelToColor(readPixel(b,p)&0xffffff);writePixel(b,p,toPixel(b,mix(under,fg,al)));drawn++;}});}
  events.push({operation:isWide?'DrawTextW':'DrawTextA',width:textW,height:textH,pixels:drawn,font:css,rasteriser:ctx?'canvas':'none'});
  return out(textH,20);}
 function call(dll,symbol,a){
  if(dll==='kernel32.dll'){
   if(symbol==='MulDiv'){const n=a(0)|0,m=a(1)|0,d=a(2)|0;if(d===0)return out(-1,12);const product=n*m,half=Math.abs(d)/2,value=product>=0?Math.floor((product+half)/d):Math.ceil((product-half)/d);return out(Math.max(-2147483648,Math.min(2147483647,value)),12);}
   if(symbol==='InterlockedIncrement'||symbol==='InterlockedDecrement'){const p=a(0);if(!valid(p))throw new Error('Interlocked pointer out of bounds');const value=(getInt(p)+(symbol==='InterlockedIncrement'?1:-1))|0;putInt(p,value);return out(value,4);}
   return {handled:false};
  }
  if(dll==='user32.dll'){
   if(symbol==='FillRect'||symbol==='FrameRect'||symbol==='InvertRect'){const d=dc(a(0));if(!d||!valid(a(1),16))return out(0,symbol==='InvertRect'?8:12);const rect=[0,4,8,12].map(o=>getInt(a(1)+o));if(rect[2]<rect[0]||rect[3]<rect[1])return out(0,symbol==='InvertRect'?8:12);
    if(symbol==='InvertRect'){fill(d,rect,0,'invert');return out(1,8);}
    const brush=objects.get(a(2));if(!brush||brush.type!=='brush')return out(0,12);const pixel=toPixel(surface(d),brush.colorRef);
    if(symbol==='FillRect')fill(d,rect,pixel);else{fill(d,[rect[0],rect[1],rect[2],rect[1]+1],pixel);fill(d,[rect[0],rect[3]-1,rect[2],rect[3]],pixel);fill(d,[rect[0],rect[1],rect[0]+1,rect[3]],pixel);fill(d,[rect[2]-1,rect[1],rect[2],rect[3]],pixel);}
    return out(1,12);}
   if(symbol==='DrawTextW'||symbol==='DrawTextA')return drawText(symbol==='DrawTextW',a);
   if(symbol==='DrawTextExW'||symbol==='DrawIconEx'||symbol==='LoadImageW')throw new Error('UNIMPLEMENTED_GDI: '+symbol+' (no glyph or image rasteriser)');
   return {handled:false};
  }
  if(dll!=='gdi32.dll')return {handled:false};
  if(symbol==='CreateCompatibleDC'){if(a(0)&&!dc(a(0)))return out(0,4,6);const h=object('dc',{window:0,bitsPerPixel:32,memory:true,bitmap:0,font:0,pen:0,brush:0,clip:0,textColor:0,bkColor:0xffffff,bkMode:2,mapMode:1,origin:[0,0],position:[0,0]});events.push({operation:symbol,handle:h});return out(h,4);}
  if(symbol==='DeleteDC'){const d=dc(a(0));if(!d||!d.memory)return out(0,4);objects.delete(a(0));return out(1,4);}
  if(symbol==='CreateDIBSection'){
   const d=a(0),bmi=a(1),usage=a(2),bitsOut=a(3);if(d&&!dc(d))return out(0,24,6);if(!valid(bmi,40)||!valid(bitsOut))return out(0,24,87);put(bitsOut,0);
   const size=get(bmi),width=getInt(bmi+4),height=getInt(bmi+8),planes=view.getUint16(bmi+12,true),bits=view.getUint16(bmi+14,true),compression=get(bmi+16);
   if(size<40||planes!==1||usage!==0||a(4)!==0||a(5)!==0)return out(0,24,87);
   if(!((bits===32&&(compression===0||compression===3))||(bits===8&&compression===0)))throw new Error('UNIMPLEMENTED_GDI: CreateDIBSection '+bits+'-bit compression '+compression);
   let palette=null;if(bits===8){const used=get(bmi+32)||256;if(used>256||!valid(bmi+size,used*4))return out(0,24,87);palette=Array.from({length:used},(_,i)=>{const q=get(bmi+size+i*4);return ((q&0xff)<<16)|(q&0xff00)|((q>>>16)&0xff);});}
   if(compression===3){const masks=[get(bmi+40),get(bmi+44),get(bmi+48)];if(masks.join()!=='16711680,65280,255')throw new Error('UNIMPLEMENTED_GDI: DIB bit masks '+masks.map(m=>m.toString(16)).join('/'));}
   if(width<=0||height===0||Math.abs(height)>8192||width>8192)return out(0,24,87);
   const stride=bits===8?(width+3)&~3:width*4,bytes=stride*Math.abs(height),memory=allocate(bytes);new Uint8Array(view.buffer,memory,bytes).fill(0);
   const h=object('bitmap',{width,height:Math.abs(height),topDown:height<0,stride,bitsPerPixel:bits,palette,bits:memory,bytes});put(bitsOut,memory);events.push({operation:symbol,handle:h,width,height:Math.abs(height),topDown:height<0,bitsPerPixel:bits,bytes});return out(h,24);
  }
  if(symbol==='SelectObject'){const d=dc(a(0)),o=objects.get(a(1));if(!d||!o)return out(0,8);const slot={bitmap:'bitmap',font:'font',pen:'pen',brush:'brush',region:'clip'}[o.type];if(!slot)return out(0,8);if(o.type==='bitmap'&&!d.memory)return out(0,8);const previous=d[slot];d[slot]=a(1);if(o.type==='region')return out(1,8);return out(previous||(o.type==='bitmap'?0:0),8);}
  if(symbol==='DeleteObject'){const o=objects.get(a(0));if(!o||!['bitmap','font','pen','brush','region'].includes(o.type))return out(0,4);if([...objects.values()].some(x=>x.type==='dc'&&(x.bitmap===a(0)||x.font===a(0)||x.pen===a(0)||x.brush===a(0)||x.clip===a(0))))return out(0,4);if(o.type==='bitmap'&&o.bits)free(o.bits);objects.delete(a(0));return out(1,4);}
  if(symbol==='GetObjectW'||symbol==='GetObjectA'){const o=objects.get(a(0)),size=a(1),p=a(2);if(!o)return out(0,12);
   if(o.type==='bitmap'){if(!p)return out(24,12);if(size<24||!valid(p,24))return out(0,12);[0,o.width,o.topDown?-o.height:o.height,o.stride].forEach((v,i)=>putInt(p+i*4,v));view.setUint16(p+16,1,true);view.setUint16(p+18,o.bitsPerPixel,true);put(p+20,o.bits);return out(24,12);}
   if(o.type==='font'){const n=symbol.endsWith('W')?92:60;if(!p)return out(n,12);if(size<n||!valid(p,n))return out(0,12);new Uint8Array(view.buffer,p,n).set(o.logfont.subarray(0,n));return out(n,12);}
   return out(0,12);}
  // ANSI twin (LOGFONTA: 60 bytes, face name at +28 as 8-bit chars). 7 Nov 2026: the engine takes this path when the
  // released IDirect3D9 answers the display-mode queries again (direct3d9.mjs) and a client joins a server.
  if(symbol==='CreateFontIndirectA'){const p=a(0);if(!valid(p,60))return out(0,4,87);const logfont=new Uint8Array(view.buffer.slice(p,p+60));let face='';for(let i=0;i<32;i++){const c=view.getUint8(p+28+i);if(!c)break;face+=String.fromCharCode(c);}
   const h=object('font',{logfont,height:getInt(p),width:getInt(p+4),weight:getInt(p+16),italic:view.getUint8(p+20),face});events.push({operation:symbol,handle:h,face,height:getInt(p),weight:getInt(p+16),scope:'font metadata only; no glyph rasteriser'});return out(h,4);}
  if(symbol==='CreateFontIndirectW'){const p=a(0);if(!valid(p,92))return out(0,4,87);const logfont=new Uint8Array(view.buffer.slice(p,p+92));const face=wide(p+28);const h=object('font',{logfont,height:getInt(p),width:getInt(p+4),weight:getInt(p+16),italic:view.getUint8(p+20),face});events.push({operation:symbol,handle:h,face,height:getInt(p),weight:getInt(p+16),scope:'font metadata only; no glyph rasteriser'});return out(h,4);}
  if(symbol==='CreatePen'){const style=a(0),width=a(1)|0,color=a(2);if(style>8||width<0)return out(0,12,87);return out(object('pen',{style,width,colorRef:color}),12);}
  if(symbol==='CreateRectRgn'){const r=[a(0)|0,a(1)|0,a(2)|0,a(3)|0];if(r[2]<r[0]||r[3]<r[1])return out(0,16,87);return out(object('region',{rect:r}),16);}
  if(symbol==='SelectClipRgn'){const d=dc(a(0));if(!d)return out(0,8);if(a(1)){const r=objects.get(a(1));if(!r||r.type!=='region')return out(0,8);d.clip=a(1);return out(r.rect[2]>r.rect[0]&&r.rect[3]>r.rect[1]?2:1,8);}d.clip=0;return out(2,8);}
  if(symbol==='GdiFlush')return out(1,0);
  if(symbol==='SetBkColor'||symbol==='SetTextColor'){const d=dc(a(0));if(!d)return out(0xffffffff,8);const key=symbol==='SetBkColor'?'bkColor':'textColor',previous=d[key];d[key]=a(1)&0xffffff;return out(previous,8);}
  if(symbol==='SetBkMode'){const d=dc(a(0));if(!d||![1,2].includes(a(1)))return out(0,8);const previous=d.bkMode;d.bkMode=a(1);return out(previous,8);}
  if(symbol==='SetMapMode'){const d=dc(a(0));if(!d)return out(0,8);if(a(1)!==1)throw new Error('UNIMPLEMENTED_GDI: map mode '+a(1));return out(1,8);}
  if(symbol==='SetViewportOrgEx'||symbol==='OffsetViewportOrgEx'){const d=dc(a(0));if(!d)return out(0,16);if(a(3)){if(!valid(a(3),8))return out(0,16);putInt(a(3),d.origin[0]);putInt(a(3)+4,d.origin[1]);}d.origin=symbol==='SetViewportOrgEx'?[a(1)|0,a(2)|0]:[d.origin[0]+(a(1)|0),d.origin[1]+(a(2)|0)];return out(1,16);}
  if(symbol==='MoveToEx'){const d=dc(a(0));if(!d)return out(0,16);if(a(3)){if(!valid(a(3),8))return out(0,16);putInt(a(3),d.position[0]);putInt(a(3)+4,d.position[1]);}d.position=[a(1)|0,a(2)|0];return out(1,16);}
  if(symbol==='LineTo'){const d=dc(a(0));if(!d)return out(0,12);const b=surface(d),clip=clipOf(d),pen=d.pen?objects.get(d.pen):null;const pixel=toPixel(b,pen?pen.colorRef:0);if(pen&&pen.width>1)throw new Error('UNIMPLEMENTED_GDI: pen width '+pen.width);
   let [x0,y0]=d.position;const x1=a(1)|0,y1=a(2)|0;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let err=dx+dy;
   if(!(pen&&pen.style===5))for(let guard=0;guard<65536;guard++){if(x0===x1&&y0===y1)break;plot(d,b,clip,x0,y0,pixel);const e2=2*err;if(e2>=dy){err+=dy;x0+=sx;}if(e2<=dx){err+=dx;y0+=sy;}}
   d.position=[x1,y1];return out(1,12);}
  if(symbol==='SetPixel'){const d=dc(a(0));if(!d)return out(0xffffffff,16);const b=surface(d),clip=clipOf(d),x=(a(1)|0)+d.origin[0],y=(a(2)|0)+d.origin[1];if(x<clip[0]||y<clip[1]||x>=clip[2]||y>=clip[3])return out(0xffffffff,16);const pixel=toPixel(b,a(3));writePixel(b,address(b,x,y),pixel);return out(b.bitsPerPixel===8?b.palette[pixel]:a(3)&0xffffff,16);}
  if(symbol==='BitBlt'){const d=dc(a(0)),s=dc(a(5));if(!d||!s)return out(0,36);if(a(8)!==SRCCOPY)throw new Error('UNIMPLEMENTED_GDI: raster operation 0x'+a(8).toString(16));const db=surface(d),sb=surface(s),clip=clipOf(d);if(db.bitsPerPixel!==sb.bitsPerPixel)throw new Error('UNIMPLEMENTED_GDI: BitBlt between '+sb.bitsPerPixel+'-bit and '+db.bitsPerPixel+'-bit surfaces');const x=(a(1)|0)+d.origin[0],y=(a(2)|0)+d.origin[1],w=a(3)|0,h=a(4)|0,sx=(a(6)|0)+s.origin[0],sy=(a(7)|0)+s.origin[1];if(w<0||h<0)return out(0,36);
   let copied=0;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const tx=x+i,ty=y+j,fx=sx+i,fy=sy+j;if(tx<clip[0]||ty<clip[1]||tx>=clip[2]||ty>=clip[3]||fx<0||fy<0||fx>=sb.width||fy>=sb.height)continue;writePixel(db,address(db,tx,ty),readPixel(sb,address(sb,fx,fy)));copied++;}
   events.push({operation:symbol,width:w,height:h,pixels:copied});return out(1,36);}
  if(symbol==='TextOutW'||symbol==='ExtTextOutA'||symbol==='ExtTextOutW'||symbol==='GetTextExtentPoint32W'||symbol==='GetTextExtentPoint32A')throw new Error('UNIMPLEMENTED_GDI: '+symbol+' (no glyph rasteriser)');
  return {handled:false};
 }
 return {call,colorToPixel,pixelToColor,address};
}
