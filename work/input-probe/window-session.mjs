// Session-local window activation, geometry, cursor and message-queue adapter for guest top-level windows.
// Values describe a virtual display; nothing here measures or drives the host desktop.
export const messageNames=Object.freeze({3:'WM_MOVE',5:'WM_SIZE',6:'WM_ACTIVATE',7:'WM_SETFOCUS',8:'WM_KILLFOCUS',0x0f:'WM_PAINT',0x14:'WM_ERASEBKGND',0x18:'WM_SHOWWINDOW',0x1c:'WM_ACTIVATEAPP',0x46:'WM_WINDOWPOSCHANGING',0x47:'WM_WINDOWPOSCHANGED',0x85:'WM_NCPAINT',0x86:'WM_NCACTIVATE'});
import {windowInsets} from './window-geometry.mjs';
export function createWindowSession({view,objects,events,invokeProc,display={width:1920,height:1080},now=()=>0,threadId=0x1000,processId=0x800,onWindow=()=>{}}){
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true),putInt=(p,v)=>view.setInt32(p,v|0,true),getInt=p=>view.getInt32(p,true);
 const out=(value,bytes,error=0)=>({handled:true,value:value>>>0,bytes,error});
 const queue=[];let quitCode=null;let active=0,capture=0,cursorShown=0,cursor=0,clip=null,position={x:display.width>>1,y:display.height>>1},nextPaint=0xdc000000;
 const window=h=>{const w=objects.get(h);return w&&w.type==='window'?w:null;};
 const clientSize=w=>({width:w.width-w.insets.left-w.insets.right,height:w.height-w.insets.top-w.insets.bottom});
 const rectIn=p=>{if(!p||p+16>view.byteLength)throw Error('Rectangle pointer out of bounds');return Array.from({length:4},(_,i)=>getInt(p+4*i));};
 const rectOut=(p,r)=>{if(!p||p+16>view.byteLength)return false;r.forEach((v,i)=>putInt(p+4*i,v));return true;};
 const send=(h,message,wparam=0,lparam=0)=>{const w=window(h);if(!w)throw Error('Message to destroyed window');if(!invokeProc)throw Error('Window procedure execution unavailable');const result=invokeProc(w.procedure,h,message,wparam,lparam)|0;events.push({operation:'window-message',handle:h,message,name:messageNames[message]||message,result});return result;};
 const sizeMessage=(h,w)=>{const c=clientSize(w);send(h,5,0,(c.width&0xffff)|((c.height&0xffff)<<16));};
 const moveMessage=(h,w)=>send(h,3,0,((w.x+w.insets.left)&0xffff)|(((w.y+w.insets.top)&0xffff)<<16));
 function focus(h){
  const previous=[...objects].find(([,o])=>o.type==='window'&&o.focused)?.[0]||0;
  if(h&&!window(h))return {previous:0,error:1400};
  if(previous===h)return {previous};
  if(previous&&window(previous)){objects.get(previous).focused=false;onWindow(previous,'unfocused');send(previous,8,h,0);}
  if(h){objects.get(h).focused=true;onWindow(h,'focused');send(h,7,previous,0);}
  return {previous};
 }
 function activate(h){
  if(active===h)return active;
  const previous=active;active=h;
  if(previous&&window(previous)){send(previous,0x86,0,0);send(previous,6,0,h);}
  if(h){send(h,0x86,1,0);send(h,6,1,previous);focus(h);}
  return previous;
 }
 function show(h,w,visible,activateWindow=true){
  if(w.visible===visible){if(visible&&activateWindow)activate(h);return;}
  w.visible=visible;send(h,0x18,visible?1:0,0);
  if(visible){w.invalid=true;if(activateWindow)activate(h);sizeMessage(h,w);moveMessage(h,w);}
  else if(active===h)activate(0);
 }
 function restyle(h,w,style,exStyle){
  w.style=style>>>0;w.exStyle=exStyle>>>0;w.insets=windowInsets(w.style,!!w.menu);const c=clientSize(w);
  if(c.width<0||c.height<0)throw Error('Window decorations exceed window size');
  w.clientRect=[0,0,c.width,c.height];w.invalid=true;events.push({operation:'restyle',handle:h,style:w.style,exStyle:w.exStyle,client:[c.width,c.height]});
 }
 function reposition(h,w,x,y,width,height){
  const moved=x!==w.x||y!==w.y,resized=width!==w.width||height!==w.height;
  if(width<w.insets.left+w.insets.right||height<w.insets.top+w.insets.bottom)return false;
  w.x=x;w.y=y;w.width=width;w.height=height;const c=clientSize(w);w.clientRect=[0,0,c.width,c.height];
  if(resized){w.invalid=true;sizeMessage(h,w);}
  if(moved)moveMessage(h,w);
  return true;
 }
 // Browser input supplies client coordinates; Win32 GetCursorPos returns screen coordinates.
 function setPointerPosition(x,y){
  if(clip){x=Math.min(Math.max(x,clip[0]),clip[2]-1);y=Math.min(Math.max(y,clip[1]),clip[3]-1);}
  position={x,y};
 }
 function pointerMove(h,x,y){
  const w=window(h);if(!w||!Number.isFinite(x)||!Number.isFinite(y))return false;
  setPointerPosition(Math.round(x)+w.x+w.insets.left,Math.round(y)+w.y+w.insets.top);
  return true;
 }
 function call(dll,symbol,a){
  if(dll==='user32.dll'){
   if(symbol==='SetFocus'){const r=focus(a(0));return out(r.previous,4,r.error||0);}
   if(symbol==='SetActiveWindow'){if(!window(a(0)))return out(0,4,1400);return out(activate(a(0)),4);}
   if(symbol==='SetForegroundWindow'||symbol==='BringWindowToTop'){if(!window(a(0)))return out(0,4,1400);activate(a(0));return out(1,4);}
   if(symbol==='GetActiveWindow'||symbol==='GetForegroundWindow')return out(active,0);
   if(symbol==='ShowWindow'){const h=a(0),w=window(h);if(!w)return out(0,8,1400);const command=a(1),wasVisible=w.visible?1:0;if(command===0)show(h,w,false);else if([1,5,10].includes(command))show(h,w,true);else if([4,8].includes(command))show(h,w,true,false);else throw Error('Unsupported ShowWindow command '+command);return out(wasVisible,8);}
   if(symbol==='UpdateWindow'){const h=a(0),w=window(h);if(!w)return out(0,4,1400);if(w.visible&&w.invalid)send(h,0x0f,0,0);return out(1,4);}
   if(symbol==='InvalidateRect'){const w=window(a(0));if(!w)return out(0,12,1400);if(a(1))rectIn(a(1));w.invalid=true;return out(1,12);}
   if(symbol==='ValidateRect'){const w=window(a(0));if(!w)return out(0,8,1400);w.invalid=false;return out(1,8);}
   if(symbol==='GetUpdateRect'){const w=window(a(0));if(!w)return out(0,12,1400);if(a(1)&&!rectOut(a(1),w.invalid?w.clientRect:[0,0,0,0]))return out(0,12,87);return out(w.invalid?1:0,12);}
   if(symbol==='BeginPaint'){const h=a(0),w=window(h),p=a(1);if(!w)return out(0,8,1400);if(!p||p+64>view.byteLength)return out(0,8,87);const dc=nextPaint++;objects.set(dc,{type:'dc',window:h,bitsPerPixel:32,paint:true});put(p,dc);put(p+4,w.invalid?1:0);rectOut(p+8,w.invalid?w.clientRect:[0,0,0,0]);for(let i=24;i<64;i+=4)put(p+i,0);w.invalid=false;return out(dc,8);}
   if(symbol==='EndPaint'){const p=a(1);const dc=p&&p+4<=view.byteLength?get(p):0;const paint=objects.get(dc);if(!paint||paint.type!=='dc'||!paint.paint||paint.window!==a(0))return out(0,8);objects.delete(dc);return out(1,8);}
   if(symbol==='GetClientRect'){const w=window(a(0));if(!w)return out(0,8,1400);const c=clientSize(w);return out(rectOut(a(1),[0,0,c.width,c.height])?1:0,8,87);}
   if(symbol==='GetWindowRect'){const w=window(a(0));if(!w)return out(0,8,1400);return out(rectOut(a(1),[w.x,w.y,w.x+w.width,w.y+w.height])?1:0,8,87);}
   if(symbol==='ClientToScreen'||symbol==='ScreenToClient'){const w=window(a(0)),p=a(1);if(!w)return out(0,8,1400);if(!p||p+8>view.byteLength)return out(0,8,87);const sign=symbol==='ClientToScreen'?1:-1;putInt(p,getInt(p)+sign*(w.x+w.insets.left));putInt(p+4,getInt(p+4)+sign*(w.y+w.insets.top));return out(1,8);}
   if(symbol==='MapWindowPoints'){
    const origin=h=>{if(!h)return [0,0];const w=window(h);if(!w)throw Error('MapWindowPoints requires existing windows');return [w.x+w.insets.left,w.y+w.insets.top];};
    const from=origin(a(0)),to=origin(a(1)),p=a(2),count=a(3)|0,dx=from[0]-to[0],dy=from[1]-to[1];
    if(count<0||!p||p+count*8>view.byteLength)return out(0,16,87);
    for(let i=0;i<count;i++){putInt(p+i*8,getInt(p+i*8)+dx);putInt(p+i*8+4,getInt(p+i*8+4)+dy);}
    return out((dx&0xffff)|((dy&0xffff)<<16),16);
   }
   if(symbol==='AttachThreadInput'){if(a(0)===a(1))return out(0,12,87);events.push({operation:symbol,attach:a(0),to:a(1),attached:!!a(2),scope:'single virtual input queue; no thread separation'});return out(1,12);}
   if(symbol==='SetMenu'){const h=a(0),w=window(h);if(!w)return out(0,8,1400);if(a(1))throw Error('Menu bars unsupported on guest windows');const had=!!w.menu;w.menu=0;if(had)restyle(h,w,w.style,w.exStyle);return out(1,8);}
   if(symbol==='GetMenu'){const w=window(a(0));return out(w?w.menu||0:0,4,w?0:1400);}
   if(symbol==='SetWindowPos'){const h=a(0),w=window(h);if(!w)return out(0,28,1400);const flags=a(6);if(flags&~0x3f7)throw Error('Unsupported SetWindowPos flags 0x'+flags.toString(16));const x=flags&2?w.x:a(2)|0,y=flags&2?w.y:a(3)|0,width=flags&1?w.width:a(4)|0,height=flags&1?w.height:a(5)|0;if(!reposition(h,w,x,y,width,height))return out(0,28,87);if(flags&0x40)show(h,w,true);if(flags&0x80)show(h,w,false);if(flags&0x20)w.invalid=true;return out(1,28);}
   if(symbol==='MoveWindow'){const h=a(0),w=window(h);if(!w)return out(0,24,1400);if(!reposition(h,w,a(1)|0,a(2)|0,a(3)|0,a(4)|0))return out(0,24,87);if(a(5))w.invalid=true;return out(1,24);}
   if(symbol==='GetSystemMetrics'){const i=a(0)|0,values={0:display.width,1:display.height,4:23,5:1,6:1,7:3,8:3,15:19,16:display.width,17:display.height-23,19:1,32:4,33:4,43:3,76:0,77:0,78:display.width,79:display.height,80:1};if(!(i in values))throw Error('Unsupported system metric '+i);return out(values[i],4);}
   if(symbol==='ClipCursor'){if(a(0)){const r=rectIn(a(0));if(r[2]<r[0]||r[3]<r[1])return out(0,4,87);clip=r;}else clip=null;events.push({operation:symbol,rect:clip});return out(1,4);}
   if(symbol==='GetCursorPos'){const p=a(0);if(!p||p+8>view.byteLength)return out(0,4,87);putInt(p,position.x);putInt(p+4,position.y);return out(1,4);}
   if(symbol==='SetCursorPos'){setPointerPosition(a(0)|0,a(1)|0);return out(1,8);}
   if(symbol==='ShowCursor'){cursorShown+=a(0)?1:-1;return out(cursorShown,4);}
   if(symbol==='SetCursor'){const previous=cursor;if(a(0)&&!['cursor'].includes(objects.get(a(0))?.type))return out(previous,4,1402);cursor=a(0);return out(previous,4);}
   if(symbol==='GetCursor')return out(cursor,0);
   if(symbol==='GetCapture')return out(capture,0);
   if(symbol==='SetCapture'){if(!window(a(0)))return out(capture,4,1400);const previous=capture;capture=a(0);return out(previous,4);}
   if(symbol==='ReleaseCapture'){capture=0;return out(1,0);}
   if(symbol==='IsIconic'||symbol==='IsZoomed')return out(0,4,window(a(0))?0:1400);
   if(symbol==='IsWindowEnabled'){const w=window(a(0));return out(w&&w.enabled!==false?1:0,4,w?0:1400);}
   if(symbol==='EnableWindow'){const w=window(a(0));if(!w)return out(0,8,1400);const wasDisabled=w.enabled===false?1:0;w.enabled=!!a(1);return out(wasDisabled,8);}
   if(symbol==='GetParent'){const w=window(a(0));return out(w?w.parent||0:0,4,w?0:1400);}
   if(symbol==='GetWindow'){const w=window(a(0));if(!w)return out(0,8,1400);if(a(1)!==4)throw Error('Unsupported GetWindow relationship '+a(1));return out(0,8);}
   if(symbol==='GetWindowThreadProcessId'){const w=window(a(0));if(!w)return out(0,8,1400);if(a(1)){if(a(1)+4>view.byteLength)return out(0,8,87);put(a(1),processId);}return out(threadId,8);}
   // Exit/Quit (menu button or console): appRequestExit(0) posts WM_QUIT to end the WinMain loop. There is no process
   // to end in a browser; the request is kept (quitRequested) and the live session reports it to the launcher.
   if(symbol==='PostQuitMessage'){quitCode=a(0)|0;events.push({operation:symbol,code:quitCode});return out(0,4);}
   if(symbol==='PostMessageW'||symbol==='PostMessageA'){if(a(0)===0xffff)throw Error('Broadcast window messages unsupported');if(a(0)&&!window(a(0)))return out(0,16,1400);if(queue.length>=10000)return out(0,16,1816);queue.push({handle:a(0),message:a(1),wparam:a(2),lparam:a(3),time:now()>>>0,x:position.x,y:position.y});return out(1,16);}
   if(symbol==='PeekMessageW'||symbol==='PeekMessageA'){
    const p=a(0),filter=a(1),low=a(2),high=a(3),flags=a(4);peekStats.calls++;if(queue.length)peekStats.withQueue.push({filter,low,high,flags,first:queue[0].message});if(peekStats.withQueue.length>20)peekStats.withQueue.shift();if(!p||p+28>view.byteLength)return out(0,20,87);if(flags&~1)throw Error('Unsupported PeekMessage flags 0x'+flags.toString(16));
    const index=queue.findIndex(m=>(!filter||m.handle===filter)&&(!(low||high)||(m.message>=low&&m.message<=high)));if(index<0)return out(0,20);
    const m=flags&1?queue.splice(index,1)[0]:queue[index];[m.handle,m.message,m.wparam,m.lparam,m.time,m.x,m.y].forEach((v,i)=>put(p+i*4,v));if(m.message>=0x100&&m.message<=0x10f)events.push({operation:'peek-key',message:m.message,handle:m.handle,removed:!!(flags&1)});return out(1,20);
   }
   if(symbol==='TranslateMessage'){const p=a(0);if(!p||p+28>view.byteLength)return out(0,4,87);const message=get(p+4),vk=get(p+8),lparam=get(p+12);
    // WM_KEYDOWN of a printable key posts WM_CHAR (US layout, no shift state tracking); other keys translate to nothing.
    if(message===0x100||message===0x104){const ch=vk>=0x30&&vk<=0x39?vk:vk>=0x41&&vk<=0x5a?vk+32:vk===0x20?0x20:vk===0x0d?0x0d:vk===0x1b?0x1b:vk===0x08?0x08:vk===0x09?0x09:0;if(!ch)return out(0,4);queue.push({handle:get(p),message:message===0x104?0x106:0x102,wparam:ch,lparam,time:get(p+16),x:position.x,y:position.y});return out(1,4);}
    return out(0,4);}
   if(symbol==='DispatchMessageW'||symbol==='DispatchMessageA'){const p=a(0);if(!p||p+28>view.byteLength)return out(0,4,87);const h=get(p);if(get(p+4)>=0x100&&get(p+4)<=0x10f)events.push({operation:'dispatch-key',message:get(p+4),handle:h,known:!!window(h)});if(!window(h))return out(0,4,1400);return out(send(h,get(p+4),get(p+8),get(p+12)),4);}
   if(symbol==='GetMessageTime')return out(now()>>>0,0);
   if(symbol==='DestroyWindow'){const h=a(0),w=window(h);if(!w)return out(0,4,1400);if(w.visible)show(h,w,false);if(active===h)activate(0);if(w.focused)focus(0);if(capture===h)capture=0;send(h,2,0,0);send(h,0x82,0,0);objects.delete(h);onWindow(h,'destroyed');for(let i=queue.length-1;i>=0;i--)if(queue[i].handle===h)queue.splice(i,1);events.push({operation:symbol,handle:h});return out(1,4);}
   if(symbol==='MessageBoxW'||symbol==='MessageBoxA')throw Error('Guest requested a message box; original error path reached');
  }
  return {handled:false};
 }
 function defaultMessage(w,message,wparam,lparam){
  if([3,5,6,7,8,0x0b,0x18,0x1a,0x1c,0x2b,0x46,0x47,0x7f,0x85,0x20,0x24,0x112,0x210,0x281,0x282,0x31f].includes(message))return 0;
  if(message===0x86)return 1;
  if(message===0x14)return 1;
  if(message===0x0f){w.invalid=false;return 0;}
  return undefined;
 }
  // Message pump as in the original WinMain loop: PeekMessage(PM_REMOVE) / TranslateMessage / DispatchMessage until the queue is empty.
 const peekStats={calls:0,withQueue:[]};
 function pump(limit=256){let n=0;while(queue.length&&n<limit){const m=queue.shift();n++;
  if((m.message===0x100||m.message===0x104)){const vk=m.wparam;const ch=vk>=0x30&&vk<=0x39?vk:vk>=0x41&&vk<=0x5a?vk+32:vk===0x20?0x20:vk===0x0d?0x0d:vk===0x1b?0x1b:vk===0x08?0x08:vk===0x09?0x09:0;if(ch)queue.unshift({...m,message:m.message===0x104?0x106:0x102,wparam:ch});}
  if(m.handle&&window(m.handle))send(m.handle,m.message,m.wparam,m.lparam);}
  return n;}
 return {call,defaultMessage,queue,pump,pointerMove,peekStats,get quitRequested(){return quitCode!==null;},created:h=>onWindow(h,'created'),restyle:(h,style,exStyle)=>{const w=window(h);if(!w)throw Error('Restyle requires a window');restyle(h,w,style,exStyle);},show:(h,visible)=>{const w=window(h);if(!w)throw Error('Show requires a window');show(h,w,visible);},state:()=>({active,capture,cursorShown,cursor,clip,position})};
}
