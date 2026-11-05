import assert from 'node:assert/strict';
import {createWindowSession} from './window-session.mjs';
const view=new DataView(new ArrayBuffer(65536)),objects=new Map(),events=[],calls=[];
let tick=1000;
const procs=new Map();
const invokeProc=(proc,hwnd,message,wparam,lparam)=>{calls.push([hwnd,message,wparam,lparam]);return procs.get(proc)?.(hwnd,message,wparam,lparam)??0;};
const lifecycle=[];
const session=createWindowSession({view,objects,events,invokeProc,display:{width:1280,height:720},now:()=>tick++,threadId:0x77,processId:5,onWindow:(h,state)=>lifecycle.push([h,state])});
const call=(dll,symbol,...args)=>session.call(dll.toLowerCase(),symbol,i=>(args[i]??0)>>>0);
const insets={left:4,right:4,top:27,bottom:4};
const makeWindow=(h,proc,extra={})=>{objects.set(h,{type:'window',procedure:proc,x:10,y:20,width:1032,height:799,insets,clientRect:[0,0,1024,768],focused:false,visible:false,invalid:false,enabled:true,extra:new Uint8Array(0),...extra});return h;};
const A=makeWindow(0xd0000010,1),B=makeWindow(0xd0000011,2);
const messagesFor=h=>calls.filter(c=>c[0]===h).map(c=>c[1]);

// Focus and activation
assert.deepEqual(call('USER32.dll','SetFocus',0),{handled:true,value:0,bytes:4,error:0});
assert.equal(call('USER32.dll','SetFocus',0xd0000099).error,1400);
assert.equal(call('USER32.dll','SetFocus',A).value,0);assert.equal(objects.get(A).focused,true);assert.deepEqual(messagesFor(A),[7]);
assert.equal(call('USER32.dll','SetFocus',B).value,A);assert.equal(objects.get(A).focused,false);assert.equal(objects.get(B).focused,true);assert.deepEqual(messagesFor(A),[7,8]);assert.deepEqual(messagesFor(B),[7]);
assert.equal(call('USER32.dll','SetFocus',B).value,B);assert.deepEqual(messagesFor(B),[7]);
calls.length=0;
assert.equal(call('USER32.dll','GetActiveWindow').value,0);
assert.equal(call('USER32.dll','SetActiveWindow',A).value,0);assert.deepEqual(messagesFor(A),[0x86,6,7]);assert.deepEqual(messagesFor(B),[8]);
assert.equal(call('USER32.dll','GetForegroundWindow').value,A);assert.equal(call('USER32.dll','GetForegroundWindow').bytes,0);
assert.equal(call('USER32.dll','SetForegroundWindow',B).value,1);assert.equal(call('USER32.dll','GetActiveWindow').value,B);assert.deepEqual(messagesFor(A).slice(3),[0x86,6,8]);
assert.equal(call('USER32.dll','SetActiveWindow',0xd0000099).error,1400);
assert.deepEqual(lifecycle.slice(0,3),[[A,'focused'],[A,'unfocused'],[B,'focused']]);session.created(A);assert.deepEqual(lifecycle.at(-1),[A,'created']);
console.log('PASS focus/activation: previous handles, kill/set focus order, activation messages and invalid handles');

// Show, size, move, paint
calls.length=0;
assert.equal(call('USER32.dll','ShowWindow',A,5).value,0);assert.equal(objects.get(A).visible,true);assert.equal(objects.get(A).invalid,true);
assert.deepEqual(messagesFor(A),[0x18,0x86,6,7,5,3]);
const size=calls.find(c=>c[0]===A&&c[1]===5);assert.equal(size[3],(1024)|(768<<16));
const move=calls.find(c=>c[0]===A&&c[1]===3);assert.equal(move[3],14|(47<<16));
assert.equal(call('USER32.dll','ShowWindow',A,5).value,1);assert.equal(messagesFor(A).length,6);
assert.throws(()=>call('USER32.dll','ShowWindow',A,3),/Unsupported ShowWindow command/);
calls.length=0;assert.equal(call('USER32.dll','ShowWindow',B,4).value,0);assert.equal(objects.get(B).visible,true);assert.deepEqual(messagesFor(B),[0x18,5,3]);assert.equal(session.state().active,A);assert.equal(objects.get(B).focused,false);
assert.equal(call('USER32.dll','ShowWindow',B,8).value,1);assert.equal(messagesFor(B).length,3);assert.equal(call('USER32.dll','ShowWindow',B,0).value,1);assert.equal(objects.get(B).visible,false);assert.equal(session.state().active,A);
calls.length=0;assert.equal(call('USER32.dll','ShowWindow',B,5).value,0);assert.equal(session.state().active,B);assert.equal(call('USER32.dll','ShowWindow',A,5).value,1);assert.equal(session.state().active,A);assert.ok(messagesFor(A).includes(6));call('USER32.dll','ShowWindow',B,0);calls.length=0;
assert.equal(call('USER32.dll','ShowWindow',0xd0000099,5).error,1400);
calls.length=0;assert.equal(call('USER32.dll','UpdateWindow',A).value,1);assert.deepEqual(messagesFor(A),[0x0f]);
assert.equal(session.defaultMessage(objects.get(A),0x0f,0,0),0);assert.equal(objects.get(A).invalid,false);
calls.length=0;assert.equal(call('USER32.dll','UpdateWindow',A).value,1);assert.deepEqual(messagesFor(A),[]);
assert.equal(call('USER32.dll','InvalidateRect',A,0,1).value,1);assert.equal(objects.get(A).invalid,true);
assert.equal(call('USER32.dll','GetUpdateRect',A,4096,0).value,1);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[0,0,1024,768]);
assert.equal(call('USER32.dll','ValidateRect',A,0).value,1);assert.equal(call('USER32.dll','GetUpdateRect',A,4096,0).value,0);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[0,0,0,0]);
objects.get(A).invalid=true;const dc=call('USER32.dll','BeginPaint',A,8192).value;assert.ok(dc);assert.equal(view.getUint32(8192,true),dc);assert.equal(view.getUint32(8196,true),1);assert.deepEqual([8,12,16,20].map(o=>view.getInt32(8192+o,true)),[0,0,1024,768]);assert.equal(objects.get(A).invalid,false);
assert.equal(call('USER32.dll','EndPaint',B,8192).value,0);assert.equal(call('USER32.dll','EndPaint',A,8192).value,1);assert.equal(objects.has(dc),false);assert.equal(call('USER32.dll','EndPaint',A,8192).value,0);
assert.equal(call('USER32.dll','BeginPaint',A,65530).error,87);
console.log('PASS show/paint: visibility messages, size/move encoding, idempotent show, update region, paint structure and release');

// Geometry
assert.equal(call('USER32.dll','GetClientRect',A,4096).value,1);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[0,0,1024,768]);
assert.equal(call('USER32.dll','GetWindowRect',A,4096).value,1);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[10,20,1042,819]);
assert.equal(call('USER32.dll','GetClientRect',A,0).error,87);
view.setInt32(4096,100,true);view.setInt32(4100,200,true);assert.equal(call('USER32.dll','ClientToScreen',A,4096).value,1);assert.deepEqual([view.getInt32(4096,true),view.getInt32(4100,true)],[114,247]);
assert.equal(call('USER32.dll','ScreenToClient',A,4096).value,1);assert.deepEqual([view.getInt32(4096,true),view.getInt32(4100,true)],[100,200]);
calls.length=0;assert.equal(call('USER32.dll','SetWindowPos',A,0,50,60,808,627,0x4).value,1);const w=objects.get(A);assert.deepEqual([w.x,w.y,w.width,w.height],[50,60,808,627]);assert.deepEqual(w.clientRect,[0,0,800,596]);assert.deepEqual(messagesFor(A),[5,3]);
calls.length=0;assert.equal(call('USER32.dll','SetWindowPos',A,0,0,0,0,0,0x3).value,1);assert.deepEqual(messagesFor(A),[]);
assert.equal(call('USER32.dll','SetWindowPos',A,0,0,0,2,2,0).error,87);assert.deepEqual([w.x,w.y,w.width,w.height],[50,60,808,627]);
assert.throws(()=>call('USER32.dll','SetWindowPos',A,0,0,0,0,0,0x400),/Unsupported SetWindowPos flags/);
calls.length=0;assert.equal(call('USER32.dll','MoveWindow',A,10,20,1032,799,1).value,1);assert.deepEqual(w.clientRect,[0,0,1024,768]);assert.equal(w.invalid,true);assert.deepEqual(messagesFor(A),[5,3]);
assert.equal(call('USER32.dll','GetSystemMetrics',0).value,1280);assert.equal(call('USER32.dll','GetSystemMetrics',1).value,720);assert.equal(call('USER32.dll','GetSystemMetrics',4).value,23);assert.equal(call('USER32.dll','GetSystemMetrics',80).value,1);
assert.throws(()=>call('USER32.dll','GetSystemMetrics',999),/Unsupported system metric/);
[100,200,300,400].forEach((v,i)=>view.setInt32(4096+4*i,v,true));const mapped=call('USER32.dll','MapWindowPoints',A,0,4096,2).value;assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[114,247,314,447]);assert.equal(mapped,(14&0xffff)|((47&0xffff)<<16));
assert.equal(call('USER32.dll','MapWindowPoints',0,A,4096,2).value>>>0,((-14&0xffff)|((-47&0xffff)<<16))>>>0);assert.deepEqual([0,4,8,12].map(o=>view.getInt32(4096+o,true)),[100,200,300,400]);
assert.equal(call('USER32.dll','MapWindowPoints',A,A,4096,1).value,0);assert.equal(call('USER32.dll','MapWindowPoints',A,0,4096,0).value,(14&0xffff)|((47&0xffff)<<16));assert.equal(call('USER32.dll','MapWindowPoints',A,0,65530,1).error,87);assert.throws(()=>call('USER32.dll','MapWindowPoints',0xd0000099,0,4096,1),/existing windows/);
assert.equal(call('USER32.dll','AttachThreadInput',0x77,0x78,1).value,1);assert.equal(call('USER32.dll','AttachThreadInput',0x77,0x77,1).error,87);assert.equal(events.filter(e=>e.operation==='AttachThreadInput').length,1);
console.log('PASS geometry: client/window rectangles, coordinate conversion, reposition messages, flag handling, invalid sizes and system metrics');

// Cursor and capture
assert.equal(call('USER32.dll','GetCursorPos',4096).value,1);assert.deepEqual([view.getInt32(4096,true),view.getInt32(4100,true)],[640,360]);
assert.equal(call('USER32.dll','SetCursorPos',5,7).value,1);assert.equal(call('USER32.dll','GetCursorPos',4096).value,1);assert.deepEqual([view.getInt32(4096,true),view.getInt32(4100,true)],[5,7]);
[100,100,200,150].forEach((v,i)=>view.setInt32(4096+4*i,v,true));assert.equal(call('USER32.dll','ClipCursor',4096).value,1);assert.equal(call('USER32.dll','SetCursorPos',900,900).value,1);call('USER32.dll','GetCursorPos',8192);assert.deepEqual([view.getInt32(8192,true),view.getInt32(8196,true)],[199,149]);
[5,5,4,4].forEach((v,i)=>view.setInt32(4096+4*i,v,true));assert.equal(call('USER32.dll','ClipCursor',4096).error,87);
assert.equal(call('USER32.dll','ClipCursor',0).value,1);assert.equal(session.state().clip,null);
assert.equal(call('USER32.dll','GetCursorPos',0).error,87);
assert.equal(call('USER32.dll','ShowCursor',0).value>>>0,0xffffffff);assert.equal(call('USER32.dll','ShowCursor',1).value,0);assert.equal(call('USER32.dll','ShowCursor',1).value,1);
objects.set(0xd0000050,{type:'cursor',css:'default'});assert.equal(call('USER32.dll','SetCursor',0xd0000050).value,0);assert.equal(call('USER32.dll','GetCursor').value,0xd0000050);assert.equal(call('USER32.dll','SetCursor',0).value,0xd0000050);assert.equal(call('USER32.dll','SetCursor',A).error,1402);
assert.equal(call('USER32.dll','GetCapture').value,0);assert.equal(call('USER32.dll','SetCapture',A).value,0);assert.equal(call('USER32.dll','SetCapture',B).value,A);assert.equal(call('USER32.dll','SetCapture',0xd0000099).error,1400);assert.equal(call('USER32.dll','ReleaseCapture').value,1);assert.equal(call('USER32.dll','GetCapture').value,0);
// Real pointer motion must update the same position queried by the guest, including
// the client origin of a decorated/moved window. Posting WM_MOUSEMOVE alone did not.
assert.equal(session.pointerMove(A,100.4,200.4),true);
call('USER32.dll','GetCursorPos',8192);
assert.deepEqual([view.getInt32(8192,true),view.getInt32(8196,true)],[114,247]);
call('USER32.dll','ScreenToClient',A,8192);
assert.deepEqual([view.getInt32(8192,true),view.getInt32(8196,true)],[100,200]);
[100,100,200,150].forEach((v,i)=>view.setInt32(4096+4*i,v,true));
call('USER32.dll','ClipCursor',4096);
assert.equal(session.pointerMove(A,900,900),true);
call('USER32.dll','GetCursorPos',8192);
assert.deepEqual([view.getInt32(8192,true),view.getInt32(8196,true)],[199,149]);
assert.equal(session.pointerMove(0xd0000099,1,1),false);
assert.equal(session.pointerMove(A,NaN,1),false);
assert.equal(session.pointerMove(A,1,Infinity),false);
call('USER32.dll','GetCursorPos',8192);
assert.deepEqual([view.getInt32(8192,true),view.getInt32(8196,true)],[199,149]);
call('USER32.dll','ClipCursor',0);
console.log('PASS cursor/capture: position, clipping, invalid rectangle, show counter, cursor handles and capture ownership');

// Window state queries
assert.equal(call('USER32.dll','IsIconic',A).value,0);assert.equal(call('USER32.dll','IsZoomed',A).value,0);assert.equal(call('USER32.dll','IsIconic',0xd0000099).error,1400);
assert.equal(call('USER32.dll','IsWindowEnabled',A).value,1);assert.equal(call('USER32.dll','EnableWindow',A,0).value,0);assert.equal(call('USER32.dll','IsWindowEnabled',A).value,0);assert.equal(call('USER32.dll','EnableWindow',A,1).value,1);
assert.equal(call('USER32.dll','GetParent',A).value,0);assert.equal(call('USER32.dll','GetWindow',A,4).value,0);assert.throws(()=>call('USER32.dll','GetWindow',A,0),/Unsupported GetWindow relationship/);
assert.equal(call('USER32.dll','GetWindowThreadProcessId',A,4096).value,0x77);assert.equal(view.getUint32(4096,true),5);assert.equal(call('USER32.dll','GetWindowThreadProcessId',A,0).value,0x77);
assert.equal(call('USER32.dll','GetMenu',A).value,0);assert.equal(call('USER32.dll','SetMenu',A,0).value,1);assert.equal(call('USER32.dll','SetMenu',0xd0000099,0).error,1400);assert.throws(()=>call('USER32.dll','SetMenu',A,0xd0000050),/Menu bars unsupported/);
{const w=objects.get(A);session.restyle(A,0x80000000,0);assert.deepEqual(w.insets,{left:0,right:0,top:0,bottom:0});assert.deepEqual(w.clientRect,[0,0,1032,799]);assert.equal(w.style,0x80000000);assert.equal(events.at(-1).operation,'restyle');session.restyle(A,0x10cf0000,0);assert.deepEqual(w.insets,{left:4,right:4,top:27,bottom:4});assert.deepEqual(w.clientRect,[0,0,1024,768]);assert.throws(()=>session.restyle(0xd0000099,0,0),/Restyle requires a window/);}
console.log('PASS state queries: iconic/zoomed, enable toggling, parent/owner and thread identity');

// Message queue
procs.set(1,(h,m,wp,lp)=>m===0x401?wp+lp:0);
assert.equal(call('USER32.dll','PeekMessageW',4096,0,0,0,1).value,0);
assert.equal(call('USER32.dll','PostMessageW',A,0x401,2,3).value,1);assert.equal(call('USER32.dll','PostMessageW',B,0x402,0,0).value,1);assert.equal(call('USER32.dll','PostMessageW',0xd0000099,1,0,0).error,1400);assert.throws(()=>call('USER32.dll','PostMessageW',0xffff,1,0,0),/Broadcast/);
assert.equal(call('USER32.dll','PeekMessageW',4096,B,0,0,0).value,1);assert.deepEqual([0,4,8,12].map(o=>view.getUint32(4096+o,true)),[B,0x402,0,0]);assert.equal(session.queue.length,2);
assert.equal(call('USER32.dll','PeekMessageW',4096,0,0x500,0x600,1).value,0);
assert.equal(call('USER32.dll','PeekMessageW',4096,0,0,0,1).value,1);assert.deepEqual([0,4,8,12].map(o=>view.getUint32(4096+o,true)),[A,0x401,2,3]);assert.equal(view.getUint32(4096+16,true),1000);assert.deepEqual([view.getInt32(4096+20,true),view.getInt32(4096+24,true)],[199,149]);
assert.equal(call('USER32.dll','TranslateMessage',4096).value,0);view.setUint32(4100,0x100,true);view.setUint32(4104,0x57,true);view.setUint32(4108,0x110001,true);const queuedBefore=session.queue.length;assert.equal(call('USER32.dll','TranslateMessage',4096).value,1);assert.equal(session.queue.length,queuedBefore+1);assert.deepEqual([session.queue.at(-1).message,session.queue.at(-1).wparam,session.queue.at(-1).lparam],[0x102,0x77,0x110001]);view.setUint32(4104,0x10,true);assert.equal(call('USER32.dll','TranslateMessage',4096).value,0);assert.equal(session.queue.length,queuedBefore+1);session.queue.pop();view.setUint32(4104,2,true);view.setUint32(4108,3,true);view.setUint32(4100,0x401,true);
calls.length=0;assert.equal(call('USER32.dll','DispatchMessageW',4096).value,5);assert.deepEqual(calls,[[A,0x401,2,3]]);
assert.equal(call('USER32.dll','PeekMessageW',4096,0,0,0,1).value,1);assert.equal(call('USER32.dll','PeekMessageW',4096,0,0,0,1).value,0);
assert.throws(()=>call('USER32.dll','PeekMessageW',4096,0,0,0,2),/Unsupported PeekMessage flags/);
assert.equal(call('USER32.dll','PeekMessageW',65530,0,0,0,1).error,87);
assert.equal(call('USER32.dll','GetMessageTime').value,1002);
console.log('PASS message queue: empty peek, filters, remove/no-remove, message structure, translation boundary, dispatch and bounds');

// Destroy
assert.equal(call('USER32.dll','PostMessageW',A,0x403,0,0).value,1);call('USER32.dll','SetCapture',A);call('USER32.dll','SetFocus',A);call('USER32.dll','SetActiveWindow',A);
calls.length=0;assert.equal(call('USER32.dll','DestroyWindow',A).value,1);assert.equal(objects.has(A),false);assert.equal(session.queue.length,0);assert.equal(session.state().active,0);assert.equal(session.state().capture,0);
assert.deepEqual(messagesFor(A).slice(-2),[2,0x82]);assert.ok(messagesFor(A).includes(0x18));assert.ok(messagesFor(A).includes(8));
assert.equal(call('USER32.dll','DestroyWindow',A).error,1400);assert.deepEqual(lifecycle.at(-1),[A,'destroyed']);
assert.throws(()=>call('USER32.dll','MessageBoxW',0,0,0,0),/message box/);
assert.equal(call('USER32.dll','UnknownSymbol').handled,false);assert.equal(call('gdi32.dll','SetFocus').handled,false);
assert.equal(session.defaultMessage(objects.get(B),0x86,0,0),1);assert.equal(session.defaultMessage(objects.get(B),0x14,0,0),1);assert.equal(session.defaultMessage(objects.get(B),5,0,0),0);assert.equal(session.defaultMessage(objects.get(B),0x999,0,0),undefined);assert.equal(session.defaultMessage(objects.get(B),0x0b,0,0),0);assert.equal(session.defaultMessage(objects.get(B),0x281,1,0),0);
console.log('PASS destroy/defaults: lifecycle messages, queue purge, state reset, explicit message-box boundary and default message results');
// Exit/Quit from the game (appRequestExit -> PostQuitMessage): kept as a request, nothing is thrown.
assert.equal(session.quitRequested,false);{const r=call('USER32.dll','PostQuitMessage',0);assert.equal(r.handled,true);assert.equal(r.bytes,4);}assert.equal(session.quitRequested,true);
console.log('PASS quit: PostQuitMessage is kept as an exit request for the live session');
