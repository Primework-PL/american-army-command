import assert from 'node:assert/strict';import {createWindowSystem} from './window-system.mjs';
const view=new DataView(new ArrayBuffer(262144));const put=(p,v)=>view.setUint32(p,v,true),get=p=>view.getUint32(p,true);
const writeWide=(p,s)=>{for(let i=0;i<=s.length;i++)view.setUint16(p+i*2,i<s.length?s.charCodeAt(i):0,true);};
const wide=p=>{let s='';for(let i=0;view.getUint16(p+i*2,true);i++)s+=String.fromCharCode(view.getUint16(p+i*2,true));return s;};
const ansi=p=>{let s='';for(;view.getUint8(p);p++)s+=String.fromCharCode(view.getUint8(p));return s;};
let proc=0xee200000;const modules=[{name:'Window',base:65536,attached:true},{name:'WinDrv',base:98304,attached:false}];
view.setUint16(65536+0x104,2,true);
const ui=createWindowSystem({view,wide,writeWide,ansi,registerProc:()=>proc++,resources:[{module:'Window',type:14,id:128,rva:0x100,size:34}],modules,arenaStart:0x1a000,arenaEnd:0x1f000});
const call=(dll,symbol,...args)=>ui.call(dll,symbol,i=>args[i]??0);
const str=s=>{writeWide(0x18000,s);return 0x18000;};
assert.equal(call('USER32.dll','CreateWindowExW').error,1407);
assert.equal(call('KERNEL32.dll','GetModuleHandleW',str('Window.dll')).value,65536);
assert.equal(call('KERNEL32.dll','GetModuleHandleW',str('WinDrv.dll')).error,126);
assert.equal(call('KERNEL32.dll','GetModuleHandleW',0).value,0x10900000);
put(0x1000,48);assert.equal(call('USER32.dll','GetClassInfoExW',0,str('LISTBOX'),0x1000).value,1);
const originalProc=get(0x1008);put(0x1014,65536);put(0x1028,str('GameList'));put(0x1008,0x11019d60);
const cls=call('USER32.dll','RegisterClassExW',0x1000);assert(cls.value>=0xc000);assert.equal(call('USER32.dll','RegisterClassExW',0x1000).error,1410);
str('unrelated stack content');put(0x1000,48);assert.equal(call('USER32.dll','GetClassInfoExW',65536,str('gamelist'),0x1000).value,1);assert.equal(wide(get(0x1028)),'GameList');assert.equal(get(0x1008),0x11019d60);assert.notEqual(get(0x1008),originalProc);
put(0x1000,0);assert.equal(call('USER32.dll','GetClassInfoExW',0,str('LISTBOX'),0x1000).error,87);
call('COMCTL32.dll','#17');assert(ui.classes.has('0:systreeview32'));const count=ui.classes.size;call('COMCTL32.dll','#17');assert.equal(ui.classes.size,count);
call('KERNEL32.dll','LoadLibraryW',str('RICHED32.DLL'));assert(ui.classes.has('0:richedit'));
const icon=call('USER32.dll','LoadIconW',65536,128);assert(icon.value);assert.equal(ui.objects.get(icon.value).entries,2);assert.equal(call('USER32.dll','LoadIconW',65536,128).value,icon.value);assert.equal(call('USER32.dll','LoadIconW',65536,129).error,1814);
const brush=call('GDI32.dll','CreateSolidBrush',0x332211).value;assert.equal(ui.objects.get(brush).colorRef,0x332211);
const font=call('GDI32.dll','GetStockObject',17).value;assert.equal(call('GDI32.dll','GetStockObject',17).value,font);
const dc=call('USER32.dll','GetDC',0).value;assert.equal(call('USER32.dll','ReleaseDC',0,dc).value,1);assert.equal(call('USER32.dll','ReleaseDC',0,dc).value,0);
const msg=call('USER32.dll','RegisterWindowMessageW',str('UnrealOpen')).value;assert(msg>=0xc000);assert.equal(call('USER32.dll','RegisterWindowMessageW',str('UnrealOpen')).value,msg);
assert.equal(call('virtual-control','LISTBOX').handled,false);
console.log('PASS: class copy/lifetime, duplicates, case, invalid structures, idempotent controls, module state, resource existence/sharing, brushes, font, DC release, messages and explicit unimplemented window/procedure paths');

const desktop=call('USER32.dll','GetDesktopWindow').value;
assert.equal(call('USER32.dll','GetDesktopWindow').value,desktop);
const displayDC=call('USER32.dll','GetDC',desktop).value;
assert.equal(call('GDI32.dll','GetDeviceCaps',displayDC,12).value,32);
assert.equal(call('USER32.dll','ReleaseDC',0,displayDC).value,0);
assert.equal(call('USER32.dll','ReleaseDC',desktop,displayDC).value,1);
assert.equal(call('GDI32.dll','GetDeviceCaps',displayDC,12).error,6);
assert.throws(()=>call('GDI32.dll','GetDeviceCaps',call('USER32.dll','GetDC',0).value,999));
console.log('Display context: PASS');

assert.equal(call('USER32.dll','GetFocus').value,0);ui.objects.set(0xd1000000,{type:'window',focused:true});assert.equal(call('USER32.dll','GetFocus').value,0xd1000000);ui.objects.set(0xd1000001,{type:'window',focused:true});assert.throws(()=>call('USER32.dll','GetFocus'),/Multiple focused/);ui.objects.delete(0xd1000001);ui.objects.get(0xd1000000).focused=false;assert.equal(call('USER32.dll','GetFocus').value,0);ui.objects.delete(0xd1000000);console.log('Focus lookup: PASS empty, focused window, duplicate rejection and focus loss');

ui.objects.set(0xd1000002,{type:'window',extra:new Uint8Array(8),procedure:123,instance:456,style:0x10cf0000});const w=0xd1000002;assert.equal(call('USER32.dll','GetWindowLongW',w,0).value,0);assert.equal(call('USER32.dll','SetWindowLongW',w,0,0xdeadbeef).value,0);assert.equal(call('USER32.dll','GetWindowLongW',w,0).value,0xdeadbeef);assert.equal(call('USER32.dll','SetWindowLongW',w,-21,42).value,0);assert.equal(call('USER32.dll','SetWindowLongW',w,-21,43).value,42);assert.equal(call('USER32.dll','GetWindowLongW',w,-4).value,123);assert.equal(call('USER32.dll','GetWindowLongW',w,5).error,1413);assert.equal(call('USER32.dll','GetWindowLongW',0,0).error,1400);assert.equal(call('USER32.dll','GetWindowLongW',w,-99).error,1413);ui.objects.get(w).width=1032;ui.objects.get(w).height=799;ui.objects.get(w).insets={left:4,right:4,top:27,bottom:4};assert.equal(call('USER32.dll','SetWindowLongW',w,-16,0x80000000).value,0x10cf0000);assert.equal(ui.objects.get(w).style,0x80000000);assert.deepEqual(ui.objects.get(w).clientRect,[0,0,1032,799]);assert.equal(call('USER32.dll','GetWindowLongW',w,-16).value,0x80000000);assert.equal(call('USER32.dll','SetWindowLongW',w,-20,0x8).value,0);assert.equal(ui.objects.get(w).exStyle,8);assert.throws(()=>call('USER32.dll','SetWindowLongW',w,-16,0x40000000),/Child window styles unsupported/);assert.throws(()=>call('USER32.dll','SetWindowLongW',w,-8,1),/relationship/);ui.objects.delete(w);console.log('Window data: PASS storage, previous values, pointer bits, procedure and invalid handle/offset');

ui.objects.set(0xd1000003,{type:'window',extra:new Uint8Array(0)});const ime=0xd1000003;assert.deepEqual(call('IMM32.dll','ImmAssociateContext',ime,0),{handled:true,value:0,bytes:8,error:0});assert.equal(ui.objects.get(ime).imeContext,0);assert.equal(call('IMM32.dll','ImmAssociateContext',ime,0).value,0);assert.equal(call('IMM32.dll','ImmAssociateContext',0,0).error,1400);assert.equal(call('IMM32.dll','ImmAssociateContext',ui.objects.keys().next().value,0).error,1400);assert.equal(call('IMM32.dll','ImmAssociateContext',ime,0x1234).error,87);assert.equal(ui.events.filter(e=>e.operation==='ImmAssociateContext').length,2);assert.equal(call('IMM32.dll','ImmGetContext',ime).value,0);assert.equal(call('IMM32.dll','ImmGetContext',0).error,1400);assert.equal(call('IMM32.dll','ImmReleaseContext',ime,0).value,1);assert.equal(call('IMM32.dll','ImmReleaseContext',ime,5).value,0);const ctx=call('IMM32.dll','ImmCreateContext').value;assert.ok(ctx);assert.equal(call('IMM32.dll','ImmCreateContext').bytes,0);assert.equal(call('IMM32.dll','ImmAssociateContext',ime,ctx).value,0);assert.equal(call('IMM32.dll','ImmGetContext',ime).value,ctx);assert.equal(call('IMM32.dll','ImmGetCompositionStringW',ctx,8,0,0).value,0);assert.equal(call('IMM32.dll','ImmGetCompositionStringW',0x99,8,0,0).value,0xfffffffe);assert.equal(call('IMM32.dll','ImmDestroyContext',ctx).error,5);assert.equal(call('IMM32.dll','ImmAssociateContext',ime,0).value,ctx);assert.equal(call('IMM32.dll','ImmDestroyContext',ctx).value,1);assert.equal(call('IMM32.dll','ImmDestroyContext',ctx).error,87);ui.objects.delete(ime);console.log('IME contexts: PASS association bookkeeping, get/release, create/destroy ordering and empty composition');
{const arrow=call('USER32.dll','LoadCursorW',0,32512).value;assert.ok(arrow);assert.equal(call('USER32.dll','LoadCursorA',0,32512).value,arrow);const wait=call('USER32.dll','LoadCursorW',0,32514).value;assert.ok(wait&&wait!==arrow);assert.equal(ui.objects.get(wait).css,'wait');assert.equal(ui.objects.get(call('USER32.dll','LoadCursorW',0,32515).value).css,'crosshair');assert.equal(call('USER32.dll','LoadCursorW',0,32700).value,0);assert.equal(call('USER32.dll','LoadCursorW',0,32700).error,1814);assert.equal(call('USER32.dll','LoadCursorW',0,1023).value,0);console.log('System cursors: PASS arrow/wait/cross handles shared across A/W variants, unknown ids rejected');}
