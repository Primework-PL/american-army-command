import assert from 'node:assert/strict';
import {createGdi} from './gdi.mjs';
const view=new DataView(new ArrayBuffer(0x40000)),objects=new Map(),events=[];let next=0xd0000100,heap=0x10000;const freed=[];
const newObject=(type,properties)=>{const h=next++;objects.set(h,{type,...properties});return h;};
const wide=p=>{let s='';for(;view.getUint16(p,true);p+=2)s+=String.fromCharCode(view.getUint16(p,true));return s;};
const gdi=createGdi({view,objects,events,allocate:n=>{const p=heap;heap+=n;return p;},free:p=>freed.push(p),wide,newObject});
const call=(dll,symbol,...args)=>gdi.call(dll.toLowerCase(),symbol,i=>(args[i]??0)>>>0);
const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true),putInt=(p,v)=>view.setInt32(p,v|0,true);
objects.set(0xd0000001,{type:'dc',window:0,bitsPerPixel:32,origin:[0,0],position:[0,0]});
const brush=newObject('brush',{colorRef:0x0000ff});

const mem=call('GDI32.dll','CreateCompatibleDC',0xd0000001).value;assert.ok(mem);assert.equal(call('GDI32.dll','CreateCompatibleDC',0x1234).error,6);
const bmi=0x1000;put(bmi,40);putInt(bmi+4,8);putInt(bmi+8,-4);view.setUint16(bmi+12,1,true);view.setUint16(bmi+14,32,true);put(bmi+16,0);
assert.equal(call('GDI32.dll','CreateDIBSection',mem,bmi,0,0x2000,0,0).bytes,24);const dib=call('GDI32.dll','CreateDIBSection',mem,bmi,0,0x2000,0,0).value;assert.ok(dib);const bits=get(0x2000);assert.equal(bits,0x10000+8*4*4);
assert.equal(objects.get(dib).topDown,true);assert.equal(objects.get(dib).stride,32);
view.setUint16(bmi+14,24,true);assert.throws(()=>call('GDI32.dll','CreateDIBSection',mem,bmi,0,0x2000,0,0),/UNIMPLEMENTED_GDI: CreateDIBSection 24-bit/);view.setUint16(bmi+14,32,true);
put(bmi+16,3);put(bmi+40,0xff0000);put(bmi+44,0xff00);put(bmi+48,0xff);assert.ok(call('GDI32.dll','CreateDIBSection',0,bmi,0,0x2000,0,0).value);put(bmi+44,0xff);assert.throws(()=>call('GDI32.dll','CreateDIBSection',0,bmi,0,0x2000,0,0),/DIB bit masks/);put(bmi+16,0);
assert.equal(call('GDI32.dll','CreateDIBSection',mem,bmi,1,0x2000,0,0).error,87);
assert.equal(call('GDI32.dll','GetObjectW',dib,24,0x3000).value,24);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(0x3000+o,true)),[0,8,-4,32]);assert.equal(view.getUint16(0x3000+18,true),32);assert.equal(get(0x3000+20),bits);assert.equal(call('GDI32.dll','GetObjectW',dib,0,0).value,24);
console.log('PASS GDI surfaces: memory DC, 32-bit DIB sections (top-down, bitfields), rejected formats and BITMAP descriptor');

assert.throws(()=>call('GDI32.dll','SetPixel',mem,0,0,0xff),/requires a DIB section/);
assert.equal(call('GDI32.dll','SelectObject',mem,dib).value,0);assert.equal(call('GDI32.dll','SelectObject',mem,dib).value,dib);assert.equal(call('GDI32.dll','SelectObject',0xd0000001,dib).value,0);
assert.equal(call('GDI32.dll','SetPixel',mem,1,2,0x0000ff).value,0x0000ff);assert.equal(get(bits+2*32+1*4),0xffff0000);
assert.equal(call('GDI32.dll','SetPixel',mem,8,0,0xff).value,0xffffffff);
const pen=call('GDI32.dll','CreatePen',0,1,0x00ff00).value;assert.ok(pen);assert.equal(call('GDI32.dll','SelectObject',mem,pen).value,0);
assert.equal(call('GDI32.dll','MoveToEx',mem,0,0,0x3100).value,1);assert.deepEqual([view.getInt32(0x3100,true),view.getInt32(0x3104,true)],[0,0]);assert.equal(call('GDI32.dll','LineTo',mem,4,0).value,1);
assert.deepEqual([0,1,2,3].map(x=>get(bits+x*4)),[0xff00ff00,0xff00ff00,0xff00ff00,0xff00ff00]);assert.equal(get(bits+4*4),0);
assert.equal(call('GDI32.dll','MoveToEx',mem,0,3,0x3100).value,1);assert.deepEqual([view.getInt32(0x3100,true),view.getInt32(0x3104,true)],[4,0]);assert.equal(call('GDI32.dll','LineTo',mem,3,0).value,1);assert.equal(get(bits+3*32+0*4),0xff00ff00);assert.equal(get(bits+2*32+1*4),0xff00ff00);
const wide2=call('GDI32.dll','CreatePen',0,3,0).value;call('GDI32.dll','SelectObject',mem,wide2);assert.throws(()=>call('GDI32.dll','LineTo',mem,0,0),/pen width 3/);call('GDI32.dll','SelectObject',mem,pen);
putInt(0x3200,2);putInt(0x3204,1);putInt(0x3208,6);putInt(0x320c,3);assert.equal(call('USER32.dll','FillRect',mem,0x3200,brush).value,1);assert.equal(get(bits+1*32+2*4),0xffff0000);assert.equal(get(bits+2*32+5*4),0xffff0000);assert.equal(get(bits+3*32+2*4),0);assert.equal(get(bits+1*32+6*4),0);
assert.equal(call('USER32.dll','InvertRect',mem,0x3200).value,1);assert.equal(get(bits+1*32+2*4),0xff00ffff);assert.equal(call('USER32.dll','InvertRect',mem,0x3200).bytes,8);
putInt(0x3200,0);putInt(0x3204,0);putInt(0x3208,8);putInt(0x320c,4);assert.equal(call('USER32.dll','FrameRect',mem,0x3200,brush).value,1);assert.equal(get(bits+0*32+7*4),0xffff0000);assert.equal(get(bits+3*32+0*4),0xffff0000);assert.equal(get(bits+2*32+3*4),0xffff0000);assert.equal(get(bits+2*32+6*4),0);
console.log('PASS GDI drawing: pixels, Bresenham lines with pen colour, fill/frame/invert rectangles and explicit pen width boundary');

const rgn=call('GDI32.dll','CreateRectRgn',0,0,2,2).value;assert.ok(rgn);assert.equal(call('GDI32.dll','CreateRectRgn',3,3,1,1).error,87);assert.equal(call('GDI32.dll','SelectClipRgn',mem,rgn).value,2);
assert.equal(call('GDI32.dll','SetPixel',mem,5,0,0x123456).value,0xffffffff);assert.equal(call('GDI32.dll','SetPixel',mem,1,1,0x123456).value,0x123456);assert.equal(call('GDI32.dll','SelectClipRgn',mem,0).value,2);assert.equal(call('GDI32.dll','SetPixel',mem,5,0,0x123456).value,0x123456);
assert.equal(call('GDI32.dll','SetViewportOrgEx',mem,1,1,0x3300).value,1);assert.deepEqual([view.getInt32(0x3300,true),view.getInt32(0x3304,true)],[0,0]);call('GDI32.dll','SetPixel',mem,0,0,0xabcdef);assert.equal(get(bits+1*32+1*4),gdi.colorToPixel(0xabcdef));assert.equal(call('GDI32.dll','OffsetViewportOrgEx',mem,-1,-1,0).value,1);
assert.equal(call('GDI32.dll','SetBkColor',mem,0x112233).value,0xffffff);assert.equal(call('GDI32.dll','SetTextColor',mem,0x445566).value,0);assert.equal(call('GDI32.dll','SetBkMode',mem,1).value,2);assert.equal(call('GDI32.dll','SetBkMode',mem,9).value,0);assert.equal(call('GDI32.dll','SetMapMode',mem,1).value,1);assert.throws(()=>call('GDI32.dll','SetMapMode',mem,2),/map mode 2/);
const mem2=call('GDI32.dll','CreateCompatibleDC',0).value;put(bmi,40);putInt(bmi+4,4);putInt(bmi+8,2);const dib2=call('GDI32.dll','CreateDIBSection',mem2,bmi,0,0x2000,0,0).value;assert.equal(objects.get(dib2).topDown,false);call('GDI32.dll','SelectObject',mem2,dib2);
assert.equal(call('GDI32.dll','BitBlt',mem2,0,0,4,2,mem,0,0,0x00cc0020).value,1);assert.equal(events.at(-1).pixels,8);const b2=get(0x2000);assert.equal(get(b2+1*16+0*4),get(bits+0*32+0*4));assert.equal(get(b2+0*16+1*4),get(bits+1*32+1*4));
assert.throws(()=>call('GDI32.dll','BitBlt',mem2,0,0,4,2,mem,0,0,0x00ee0086),/raster operation/);assert.equal(call('GDI32.dll','BitBlt',mem2,0,0,4,2,0x55,0,0,0x00cc0020).value,0);
assert.equal(call('GDI32.dll','GdiFlush').value,1);assert.equal(call('GDI32.dll','GdiFlush').bytes,0);
console.log('PASS GDI state: clip regions, viewport origin, colours, modes, SRCCOPY blits between top-down and bottom-up surfaces');

const lf=0x3400;new Uint8Array(view.buffer,lf,92).fill(0);putInt(lf,-13);putInt(lf+16,700);'Arial'.split('').forEach((ch,i)=>view.setUint16(lf+28+i*2,ch.charCodeAt(0),true));
const font=call('GDI32.dll','CreateFontIndirectW',lf).value;assert.ok(font);assert.equal(objects.get(font).face,'Arial');assert.equal(objects.get(font).height,-13);assert.equal(objects.get(font).weight,700);
assert.equal(call('GDI32.dll','SelectObject',mem,font).value,0);assert.equal(call('GDI32.dll','SelectObject',mem,font).value,font);assert.equal(call('GDI32.dll','GetObjectW',font,92,0x3500).value,92);assert.equal(wide(0x3500+28),'Arial');assert.equal(call('GDI32.dll','GetObjectA',font,60,0x3500).value,60);
assert.throws(()=>call('GDI32.dll','TextOutW',mem,0,0,0x3500,5),/no glyph rasteriser/);assert.throws(()=>call('USER32.dll','DrawTextExW',mem,0x3500,5,0x3200,0,0),/no glyph or image rasteriser/);
assert.equal(call('KERNEL32.dll','MulDiv',10,3,4).value,8);assert.equal(call('KERNEL32.dll','MulDiv',-10,3,4).value>>>0,(-8)>>>0);assert.equal(call('KERNEL32.dll','MulDiv',1,1,0).value>>>0,0xffffffff);
putInt(0x3600,5);assert.equal(call('KERNEL32.dll','InterlockedIncrement',0x3600).value,6);assert.equal(call('KERNEL32.dll','InterlockedDecrement',0x3600).value,5);assert.equal(view.getInt32(0x3600,true),5);
assert.equal(call('GDI32.dll','DeleteObject',dib).value,0);assert.equal(call('GDI32.dll','SelectObject',mem,dib2).value,dib);assert.equal(call('GDI32.dll','DeleteObject',dib).value,1);assert.deepEqual(freed,[bits]);assert.equal(objects.has(dib),false);
assert.equal(call('GDI32.dll','DeleteDC',0xd0000001).value,0);assert.equal(call('GDI32.dll','DeleteDC',mem).value,1);assert.equal(call('GDI32.dll','DeleteDC',mem).value,0);
assert.equal(call('GDI32.dll','Unknown').handled,false);assert.equal(call('winmm.dll','SetPixel').handled,false);
console.log('PASS GDI objects: fonts without glyphs, explicit text boundary, MulDiv rounding, interlocked counters, deletion rules and memory release');
{const pal=0x3800;put(pal,40);putInt(pal+4,6);putInt(pal+8,-2);view.setUint16(pal+12,1,true);view.setUint16(pal+14,8,true);put(pal+16,0);put(pal+32,4);[0x000000,0xffffff,0xff0000,0x00ff00].forEach((q,i)=>put(pal+40+i*4,q));
 const dc8=call('GDI32.dll','CreateCompatibleDC',0).value,dib8=call('GDI32.dll','CreateDIBSection',dc8,pal,0,0x2000,0,0).value;assert.ok(dib8);const bits8=get(0x2000);assert.equal(objects.get(dib8).stride,8);assert.equal(objects.get(dib8).bitsPerPixel,8);assert.deepEqual(objects.get(dib8).palette,[0x000000,0xffffff,0x0000ff,0x00ff00]);
 call('GDI32.dll','SelectObject',dc8,dib8);assert.equal(call('GDI32.dll','SetPixel',dc8,1,0,0x0000ff).value,0x0000ff);assert.equal(view.getUint8(bits8+1),2);assert.equal(call('GDI32.dll','SetPixel',dc8,2,0,0x1010f0).value,0x0000ff);assert.equal(view.getUint8(bits8+2),2);assert.equal(call('GDI32.dll','SetPixel',dc8,3,1,0xf0f0f0).value,0xffffff);assert.equal(view.getUint8(bits8+8+3),1);
 putInt(0x3200,0);putInt(0x3204,1);putInt(0x3208,2);putInt(0x320c,2);assert.equal(call('USER32.dll','FillRect',dc8,0x3200,brush).value,1);assert.deepEqual([view.getUint8(bits8+8),view.getUint8(bits8+9),view.getUint8(bits8+10)],[2,2,0]);
 assert.equal(call('GDI32.dll','GetObjectW',dib8,24,0x3000).value,24);assert.equal(view.getUint16(0x3000+18,true),8);assert.deepEqual([view.getInt32(0x3000+4,true),view.getInt32(0x3000+12,true)],[6,8]);
 const dc8b=call('GDI32.dll','CreateCompatibleDC',0).value,dib8b=call('GDI32.dll','CreateDIBSection',dc8b,pal,0,0x2000,0,0).value;call('GDI32.dll','SelectObject',dc8b,dib8b);assert.equal(call('GDI32.dll','BitBlt',dc8b,0,0,6,2,dc8,0,0,0x00cc0020).value,1);assert.equal(view.getUint8(get(0x2000)+1),2);assert.equal(view.getUint8(get(0x2000)+8+3),1);
 assert.throws(()=>call('GDI32.dll','BitBlt',mem2,0,0,2,2,dc8,0,0,0x00cc0020),/between 8-bit and 32-bit/);
 view.setUint16(pal+14,4,true);assert.throws(()=>call('GDI32.dll','CreateDIBSection',dc8,pal,0,0x2000,0,0),/4-bit/);
 console.log('PASS GDI 8-bit: palettised DIB sections, nearest-palette pixels, fills, descriptors, same-depth blits and explicit depth-conversion boundary');}
// DrawTextW (8 Nov 2026): measured without a canvas in node; DT_CALCRECT grows the rect, the return value is the height.
{const m=call('GDI32.dll','CreateCompatibleDC',0).value;put(0x9000,40);putInt(0x9004,64);putInt(0x9008,-16);view.setUint16(0x900c,1,true);view.setUint16(0x900e,32,true);put(0x9010,0);
 const dib=call('GDI32.dll','CreateDIBSection',m,0x9000,0,0x9100,0,0).value;call('GDI32.dll','SelectObject',m,dib);
 const lf=0x9200;for(let i=0;i<60;i++)view.setUint8(lf+i,0);putInt(lf,-12);putInt(lf+16,700);'Arial'.split('').forEach((c,i)=>view.setUint8(lf+28+i,c.charCodeAt(0)));
 const f=call('GDI32.dll','CreateFontIndirectA',lf).value;call('GDI32.dll','SelectObject',m,f);
 'Hello'.split('').forEach((c,i)=>view.setUint16(0x9300+i*2,c.charCodeAt(0),true));view.setUint16(0x930a,0,true);
 [0,0,0,0].forEach((v,i)=>putInt(0x9400+i*4,v));const r=call('USER32.dll','DrawTextW',m,0x9300,-1,0x9400,0x400|0x20|0x800);
 assert.equal(r.bytes,20);assert.ok(r.value>=12);assert.ok(view.getInt32(0x9408,true)>20);assert.equal(view.getInt32(0x940c,true),r.value);
 const d=call('USER32.dll','DrawTextA',m,0x9500,0,0x9400,0x20);assert.equal(d.bytes,20);
 assert.equal(call('USER32.dll','DrawTextW',0x1234,0x9300,-1,0x9400,0).value,0);}
console.log('gdi DrawText PASS');
