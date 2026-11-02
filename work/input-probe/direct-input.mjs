import {cappedLog} from './capped-log.mjs';
export const GUID={root:'318079bf3a48a24daa995d64ed369700',device:'8110d45415dc3348a41b748f73a38179',unknown:'0000000000000000c000000000000046',keyboard:'612b1d6fa0d5cf11bfc7444553540000',mouse:'602b1d6fa0d5cf11bfc7444553540000',key:'208272553cd3cf11bfc7444553540000',button:'f0026da3f3c9cf11bfc7444553540000',x:'e0026da3f3c9cf11bfc7444553540000',y:'e1026da3f3c9cf11bfc7444553540000',z:'e2026da3f3c9cf11bfc7444553540000'};
export const HR={OK:0,FALSE:1,NOTIMPL:0x80004001,NOINTERFACE:0x80004002,POINTER:0x80004003,INVALID:0x80070057,NOTACQUIRED:0x8007000c,INPUTLOST:0x8007001e,ACQUIRED:0x800700aa,NOAGGREGATION:0x80040110,NOTFOUND:0x80070002,ACCESS:0x80070005};
const keyMap={Escape:1,Digit1:2,Digit2:3,Digit3:4,Digit4:5,Digit5:6,Digit6:7,Digit7:8,Digit8:9,Digit9:10,Digit0:11,Minus:12,Equal:13,Backspace:14,Tab:15,KeyQ:16,KeyW:17,KeyE:18,KeyR:19,KeyT:20,KeyY:21,KeyU:22,KeyI:23,KeyO:24,KeyP:25,BracketLeft:26,BracketRight:27,Enter:28,ControlLeft:29,KeyA:30,KeyS:31,KeyD:32,KeyF:33,KeyG:34,KeyH:35,KeyJ:36,KeyK:37,KeyL:38,Semicolon:39,Quote:40,Backquote:41,ShiftLeft:42,Backslash:43,KeyZ:44,KeyX:45,KeyC:46,KeyV:47,KeyB:48,KeyN:49,KeyM:50,Comma:51,Period:52,Slash:53,ShiftRight:54,AltLeft:56,Space:57,CapsLock:58,ControlRight:157,AltRight:184,ArrowUp:200,ArrowLeft:203,ArrowRight:205,ArrowDown:208,Home:199,End:207,PageUp:201,PageDown:209,Insert:210,Delete:211};
for(let n=1;n<=10;n++)keyMap['F'+n]=58+n;keyMap.F11=87;keyMap.F12=88;
export function createInputSource({now=()=>performance.now()}={}){
 const listeners=new Set();let sequence=0;const emit=(kind,offset,data)=>{const event={kind,offset,data:data>>>0,time:Math.floor(now())>>>0,sequence:sequence++>>>0};for(const listener of listeners)listener(event);};
 const state={keys:new Uint8Array(256),buttons:new Uint8Array(8),motion:[0,0,0],focused:false,surfaces:new Set(),generation:0};
 return Object.assign(state,{
  subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
  focus(value){state.focused=!!value;if(!value){state.keys.fill(0);state.buttons.fill(0);state.generation++;}},
  key(code,down){const k=keyMap[code];if(k===undefined||!state.focused)return false;const value=down?128:0;if(state.keys[k]!==value){state.keys[k]=value;emit("keyboard",k,value);}return true;},
  button(button,down){const b=[0,2,1,3,4][button];if(b===undefined||!state.focused)return false;const value=down?128:0;if(state.buttons[b]!==value){state.buttons[b]=value;emit("mouse",12+b,value);}return true;},
  move(x,y,z=0){if(!state.focused||![x,y,z].every(Number.isFinite))return false;[x,y,z].forEach((v,i)=>{const delta=Math.max(-2147483648,Math.min(2147483647,Math.trunc(v)));state.motion[i]+=delta;if(delta)emit("mouse",i*4,delta);});return true;}
 });
}
export function createDirectInput({view,registerMethod,source,arenaStart=0x2800000,arenaEnd=0x2900000}){
 let arena=arenaStart;const objects=new Map(),events=cappedLog();
 source.subscribe(event=>{for(const o of objects.values()){
  if(o.kind!==event.kind||!o.acquired||o.generation!==source.generation||!o.bufferSize||event.offset>=o.format)continue;
  if(o.queue.length>=o.bufferSize-1){o.overflow=true;continue;}
  o.queue.push(event);
 }});
 const valid=(p,n)=>Number.isInteger(p)&&p>0&&n>=0&&p+n<=view.byteLength;
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true);
 const guid=p=>valid(p,16)?Array.from(new Uint8Array(view.buffer,p,16),b=>b.toString(16).padStart(2,'0')).join(''):null;
 const alloc=n=>{const p=arena;arena=(arena+n+3)&~3;if(arena>arenaEnd)throw new Error('DirectInput arena exhausted');new Uint8Array(view.buffer,p,n).fill(0);return p;};
 const rootCounts=[3,1,1,4,5,2,3,3,4,6,5],deviceCounts=[3,1,1,2,4,3,3,1,1,3,5,2,2,3,4,2,3,4,5,4,3,2,2,4,2,1,5,5,5,4,4,2];
 const finish=(value,count)=>({value:value>>>0,bytes:count*4,handled:true});
 function newObject(kind){const p=alloc(4);put(p,kind==='root'?rootVtable:deviceVtable);objects.set(p,{kind,references:1,format:0,bufferSize:0,queue:[],overflow:false,cooperative:0,acquired:false,generation:source.generation,last:[...source.motion]});return p;}
 function method(kind,slot,a){
  const count=(kind==='root'?rootCounts:deviceCounts)[slot],done=v=>finish(v,count),o=objects.get(a(0));
  if(!o||(kind==='root')!==(o.kind==='root'))return done(HR.POINTER);
  const unsupported=()=>{const args=Array.from({length:count},(_,i)=>a(i)>>>0);const property=kind!=='root'&&slot===6&&valid(a(2),20)?Array.from({length:5},(_,i)=>get(a(2)+i*4)):null;events.push({operation:'UnsupportedMethod',interface:kind,device:o.kind,slot,args,property});return done(HR.NOTIMPL);};
  if(slot===0){if(!valid(a(2),4))return done(HR.POINTER);put(a(2),0);if(![GUID.unknown,kind==='root'?GUID.root:GUID.device].includes(guid(a(1))))return done(HR.NOINTERFACE);o.references++;put(a(2),a(0));return done(0);}
  if(slot===1)return done(++o.references);
  if(slot===2){const n=--o.references;if(!n)objects.delete(a(0));return done(n);}
  if(kind==='root'){
   if(slot===3){if(!valid(a(2),4))return done(HR.POINTER);put(a(2),0);if(a(3))return done(HR.NOAGGREGATION);const id=guid(a(1)),k=id===GUID.keyboard?'keyboard':id===GUID.mouse?'mouse':null;if(!k)return done(HR.NOTFOUND);const p=newObject(k);put(a(2),p);events.push({operation:'CreateDevice',kind:k,pointer:p});return done(0);}
   if(slot===4&&a(1)===4){
    // This backend exposes only the system mouse and keyboard, no game controllers.
    if(!a(2))return done(HR.INVALID);
    if(![0,1].includes(a(4)))return unsupported();
    events.push({operation:'EnumDevices',deviceClass:4,devices:0,flags:a(4)});return done(0);
   }
   if(slot===5)return done([GUID.keyboard,GUID.mouse].includes(guid(a(1)))?0:HR.NOTFOUND);
   return unsupported();
  }
  if((slot===5||slot===6)&&a(1)===1){
   const p=a(2);if(!valid(p,20)||get(p)!==20||get(p+4)!==16||get(p+8)||get(p+12))return done(HR.INVALID);
   if(slot===5){put(p+16,o.bufferSize);return done(0);}
   if(o.acquired&&o.generation===source.generation)return done(HR.ACQUIRED);
   const size=get(p+16);if(size>65536)return done(HR.INVALID);
   o.bufferSize=size;o.queue=[];o.overflow=false;events.push({operation:'SetBufferSize',kind:o.kind,size});return done(0);
  }
  if(slot===10){
   if(![16,20].includes(a(1))||!valid(a(3),4)||(a(4)&~1))return done(HR.INVALID);
   if(o.acquired&&o.generation!==source.generation)return done(HR.INPUTLOST);
   if(!o.acquired)return done(HR.NOTACQUIRED);
   if(!o.bufferSize)return done(0x80040207);
   const n=Math.min(get(a(3)),o.queue.length),dst=a(2),stride=a(1);
   if(dst&&!valid(dst,n*stride))return done(HR.INVALID);
   if(dst)for(let i=0;i<n;i++){const item=o.queue[i],p=dst+i*stride;put(p,item.offset);put(p+4,item.data);put(p+8,item.time);put(p+12,item.sequence);if(stride===20)put(p+16,0xffffffff);}
   put(a(3),n);const result=o.overflow?1:0;
   if(!(a(4)&1)){o.queue.splice(0,n);o.overflow=false;}
   return done(result);
  }
  if((slot===5||slot===6)&&a(1)===2){
   const p=a(2);
   if(!valid(p,20)||get(p)!==20||get(p+4)!==16||get(p+8)!==0||get(p+12)!==0)return done(HR.INVALID);
   if(o.kind!=='mouse')return unsupported();
   if(slot===5){put(p+16,1);return done(0);}
   if(o.acquired&&o.generation===source.generation)return done(HR.ACQUIRED);
   if(get(p+16)>1)return done(HR.INVALID);
   if(get(p+16)!==1)return unsupported();
   events.push({operation:'SetRelativeAxisMode',kind:o.kind});return done(0);
  }
  if(slot===11){
   if(o.acquired&&o.generation===source.generation)return done(HR.ACQUIRED);
   const p=a(1);if(!valid(p,24)||get(p)!==24||get(p+4)!==16||get(p+8)!==2)return done(HR.INVALID);
   const size=get(p+12),n=get(p+16),list=get(p+20),mouse=o.kind==='mouse';
   if(mouse?![16,20].includes(size)||n!==size-9:size!==256||n!==256)return done(HR.INVALID);
   if(!valid(list,n*16))return done(HR.INVALID);
   for(let i=0;i<n;i++){
    const q=list+i*16,g=get(q)?guid(get(q)):null,offset=get(q+4),type=get(q+8),instance=(type>>>8)&65535;
    const axis=mouse&&i<3,expectedOffset=axis?i*4:mouse?12+i-3:i,expectedId=axis?[GUID.x,GUID.y,GUID.z][i]:mouse?GUID.button:GUID.key;
    if(offset!==expectedOffset||(g&&g!==expectedId)||(!g&&get(q))||get(q+12)!==0||![axis?1:4,axis?3:12].includes(type&255)||(instance!==65535&&instance!==(axis?i:mouse?i-3:i))||(type&0x7f000000))return done(HR.INVALID);
   }
   o.format=size;return done(0);
  }
  if(slot===13){if(o.acquired&&o.generation===source.generation)return done(HR.ACQUIRED);if(!source.surfaces.has(a(1)))return done(HR.INVALID);if(a(2)!==6&&a(2)!==5)return unsupported();o.cooperative=a(1);o.exclusive=a(2)===5;events.push({operation:'SetCooperativeLevel',kind:o.kind,window:a(1),exclusive:o.exclusive,scope:o.exclusive?'exclusive foreground maps to browser pointer lock; no system-wide capture':'shared foreground'});return done(0);}
  if(slot===7){if(!o.format||!o.cooperative)return done(HR.INVALID);if(!source.focused)return done(HR.ACCESS);if(o.acquired&&o.generation===source.generation)return done(1);o.acquired=true;o.queue=[];o.overflow=false;o.generation=source.generation;o.last=[...source.motion];return done(0);}
  if(slot===8){o.acquired=false;o.queue=[];o.overflow=false;return done(0);}
  if(slot===9||slot===25){
   if(o.acquired&&o.generation!==source.generation)return done(HR.INPUTLOST);
   if(!o.acquired)return done(HR.NOTACQUIRED);
   if(slot===25)return done(0);
   if(a(1)!==o.format||!valid(a(2),a(1)))return done(HR.INVALID);
   const dst=new Uint8Array(view.buffer,a(2),a(1));dst.fill(0);
   if(o.kind==='keyboard')dst.set(source.keys);
   else{for(let i=0;i<3;i++){view.setInt32(a(2)+i*4,Math.max(-2147483648,Math.min(2147483647,source.motion[i]-o.last[i])),true);}dst.set(source.buttons.subarray(0,o.format-12),12);o.last=[...source.motion];}
   return done(0);
  }
  return unsupported();
 }
 const table=(kind,counts)=>{const p=alloc(counts.length*4);counts.forEach((_,i)=>put(p+i*4,registerMethod(kind+'.'+i,a=>method(kind,i,a))));return p;};
 const rootVtable=table('root',rootCounts),deviceVtable=table('device',deviceCounts);
 return {objects,events,source,
  create(a){if(!valid(a(3),4))return finish(HR.POINTER,5);put(a(3),0);if(a(4))return finish(HR.NOAGGREGATION,5);if(!a(0)||a(1)!==0x800)return finish(HR.INVALID,5);if(guid(a(2))!==GUID.root)return finish(HR.NOINTERFACE,5);const p=newObject('root');put(a(3),p);events.push({operation:'DirectInput8Create',interface:'IDirectInput8W',instance:a(0),pointer:p});return finish(0,5);}
 };
}
