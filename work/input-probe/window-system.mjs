import {cappedLog} from './capped-log.mjs';
import {adjustWindowRect,windowInsets} from './window-geometry.mjs';
import {createWindowSession} from './window-session.mjs';
import {createGdi} from './gdi.mjs';
// Session-local window metadata and original custom-window creation callbacks.
// Builtin controls and render surfaces require separate adapters.
export function createWindowSystem({view,wide,writeWide,ansi,registerProc,resources,modules,invokeProc,arenaStart=0x2600000,arenaEnd=0x2800000,display,now,threadId,processId,onWindow,allocate=()=>{throw new Error('GDI surface memory unavailable');},free}){
 const classes=new Map(),objects=new Map(),messages=new Map(),events=cappedLog();
 const session=createWindowSession({view,objects,events,invokeProc,display,now,threadId,processId,onWindow});
 const gdi=createGdi({view,objects,events,allocate,free,wide,newObject:(type,properties)=>object(type,properties)});let arena=arenaStart,nextHandle=0xd0000000,nextClass=0xc000;
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true);
 const keep=s=>{const p=arena;arena+=(s.length+1)*2;if(arena>arenaEnd)throw new Error('UI string arena exhausted');writeWide(p,s);return p;};
 const key=(name,instance)=>instance+':'+name.toLowerCase();
 const object=(type,properties)=>{const h=nextHandle++;objects.set(h,{type,...properties});return h;};
 const desktop=object('desktop',{scope:'virtual browser display',bitsPerPixel:32});
 const stock=new Map(),shared=new Map();const virtualModules=new Map([['shell32.dll',{handle:0xe1000001,refs:1}],['riched32.dll',{handle:0xe1000002,refs:0}]]);
 function install(names,group){for(const name of names){const k=key(name,0);if(classes.has(k))continue;classes.set(k,{name,atom:nextClass++,fields:[48,0,registerProc(name),0,0,0,0,0,0,0,keep(name),0],builtin:true,group});}}
 install(['BUTTON','COMBOBOX','EDIT','LISTBOX','SCROLLBAR','STATIC'],'system');
 const out=(value,bytes,error=0)=>({handled:true,value:value>>>0,bytes,error});
 const moduleKey=s=>s.replaceAll('\\','/').split('/').pop().toLowerCase();
 function resource(type,instance,id){
  const k=type+':'+instance+':'+id;if(shared.has(k))return shared.get(k);
  let data;
  const systemCursors={32512:'default',32513:'text',32514:'wait',32515:'crosshair',32516:'n-resize',32642:'nwse-resize',32643:'nesw-resize',32644:'ew-resize',32645:'ns-resize',32646:'move',32648:'not-allowed',32649:'pointer',32650:'progress',32651:'help'};
  if(type==='cursor'&&instance===0&&typeof id==='number'&&systemCursors[id])data={css:systemCursors[id],id,scope:'standard system cursor mapped to a CSS cursor name'};
  else if(type==='cursor'&&instance===0)return 0;
  else{
   const m=modules.find(m=>m.base===instance),entry=resources.find(r=>r.module===m?.name&&r.type===(type==='icon'?14:12)&&r.id===id);
   if(!entry)return 0;
   const offset=m.base+entry.rva;
   if(offset+entry.size>view.byteLength||entry.size<6)throw new Error('Invalid PE image resource');
   data={module:m.name,id,rva:entry.rva,size:entry.size,entries:view.getUint16(offset+4,true)};
  }
  const h=object(type,data);shared.set(k,h);return h;
 }
 function call(dll,symbol,a){
  dll=dll.toLowerCase();
  if(dll==='comctl32.dll'&&symbol==='#17'){
   install(['SysTabControl32','SysListView32','tooltips_class32','SysTreeView32','msctls_trackbar32','msctls_progress32'],'common');events.push({operation:'InitCommonControls',scope:'class metadata only'});return out(0,0);
  }
  if(dll==='kernel32.dll'){
   if(symbol==='GetModuleHandleW'||symbol==='GetModuleHandleA'){
    if(!a(0))return out(0x10900000,4);
    const name=moduleKey(symbol.endsWith('W')?wide(a(0)):ansi(a(0)));if(name==='armyops.exe'||name==='armyops')return out(0x10900000,4);
    const m=modules.find(m=>(m.name.toLowerCase()+'.dll'===name||m.name.toLowerCase()===name)&&(['Core','Engine'].includes(m.name)||m.attached||m.attaching));
    const virtual=virtualModules.get(name);const value=m?.base||(virtual?.refs?virtual.handle:0);return out(value,4,value?0:126);
   }
   if(symbol==='LoadLibraryW'||symbol==='LoadLibraryA'){
    const name=moduleKey(symbol.endsWith('W')?wide(a(0)):ansi(a(0))),m=virtualModules.get(name);
    if(m){m.refs++;if(name==='riched32.dll')install(['RICHEDIT'],'rich-edit');events.push({operation:'LoadLibrary',name,scope:'metadata adapter; no native system DLL executed'});return out(m.handle,4);}
   }
   if(symbol==='GetProcAddress'&&[...virtualModules.values()].some(m=>m.handle===a(0))){events.push({operation:'GetProcAddress',name:ansi(a(1)),available:false});return out(0,8,127);}
  }
  if(dll==='user32.dll'){
   if(symbol==='SendMessageW'){if(a(0)===0xffff)throw Error('Broadcast window messages unsupported');const w=objects.get(a(0));if(!w||w.type!=='window')return out(0,16,1400);if(!invokeProc)throw Error('Window procedure execution unavailable');const result=invokeProc(w.procedure,a(0),a(1),a(2),a(3));events.push({operation:symbol,handle:a(0),message:a(1),result});return out(result,16);}
   if(symbol==='IsWindow')return out(['window','desktop'].includes(objects.get(a(0))?.type)?1:0,4);
   if(symbol==='SetWindowTextW'){const w=objects.get(a(0));if(!w||w.type!=='window')return out(0,8,1400);if(!invokeProc)throw Error('Window procedure execution unavailable');return out(invokeProc(w.procedure,a(0),0x0c,0,a(1)),8);}
   if(symbol==='DefWindowProcW'){
    const w=objects.get(a(0)),message=a(1);if(!w||w.type!=='window')return out(0,16,1400);
    if(message===0x81)return out(1,16);
    if(message===0x0c){w.title=a(3)?wide(a(3)):'';return out(1,16);}
    if(message===0x0e)return out((w.title||'').length,16);
    if(message===0x0d){const max=a(2)|0,p=a(3);if(max<=0||!p||p+max*2>view.byteLength)return out(0,16);const text=(w.title||'').slice(0,max-1);writeWide(p,text);return out(text.length,16);}
    if(message===0x83){if(a(2)!==0)throw Error('Extended nonclient calculation unsupported');const p=a(3);if(!p||p+16>view.byteLength)return out(0,16,87);const b=w.insets,r=Array.from({length:4},(_,i)=>view.getInt32(p+4*i,true));const client=[r[0]+b.left,r[1]+b.top,r[2]-b.right,r[3]-b.bottom];if(client[2]<client[0]||client[3]<client[1]||client.some(v=>v< -2147483648||v>2147483647))throw Error('Invalid client rectangle');client.forEach((v,i)=>view.setInt32(p+4*i,v,true));w.clientRect=client;return out(0,16);}
    if([1,2,0x82].includes(message))return out(0,16);
    // Mouse messages: DefWindowProc does nothing for client-area mouse input and returns 0; WM_MOUSEACTIVATE activates (MA_ACTIVATE),
    // WM_NCHITTEST reports the client area (the game window has no visible frame in the browser).
    if((message>=0x200&&message<=0x20e)||message===0x215||message===0x2a3||message===0x20)return out(0,16);
    if(message===0x21)return out(1,16);
    if(message===0x84)return out(1,16);
    const handled=session.defaultMessage(w,message,a(2),a(3));if(handled!==undefined)return out(handled,16);
    throw Error('Unsupported default window message '+message);
   }

   if(symbol==='GetWindowLongW'||symbol==='SetWindowLongW'){
    const w=objects.get(a(0)),setting=symbol==='SetWindowLongW',bytes=setting?12:8,index=a(1)|0;
    if(!w||w.type!=='window')return out(0,bytes,1400);
    if(index>=0){if(index+4>w.extra.length)return out(0,bytes,1413);const data=new DataView(w.extra.buffer,w.extra.byteOffset,w.extra.byteLength),old=data.getUint32(index,true);if(setting)data.setUint32(index,a(2)>>>0,true);return out(old,bytes);}
    const field=({'-4':'procedure','-6':'instance','-8':'parent','-12':'id','-16':'style','-20':'exStyle','-21':'userData'})[index];
    if(!field)return out(0,bytes,1413);const old=w[field]||0;
    if(setting){if(field==='parent')throw Error('Window relationship mutation requires lifecycle support');if(field==='style'||field==='exStyle'){if(field==='style'&&((a(2)>>>0)&0x40000000))throw Error('Child window styles unsupported');session.restyle(a(0),field==='style'?a(2):w.style,field==='exStyle'?a(2):w.exStyle);}else w[field]=a(2)>>>0;}
    return out(old,bytes);
   }

   if(symbol==='CreateWindowExW'){
    const name=a(1)<=65535?a(1):wide(a(1)),cls=typeof name==='number'?[...classes.values()].find(c=>c.atom===name):classes.get(key(name,a(10)))||classes.get(key(name,0));
    if(!cls)return out(0,48,1407);
    if(cls.builtin||!invokeProc)throw Error('Window procedure execution unavailable');
    if(a(8)||a(9)||(a(0)&~0x40000))throw Error('Unsupported parent/menu/extended window style');
    const width=a(6)|0,height=a(7)|0;if(width<=0||height<=0)return out(0,48,87);
    const x=(a(4)>>>0)===0x80000000?0:a(4)|0,y=(a(5)>>>0)===0x80000000?0:a(5)|0,style=a(3)>>>0,insets=windowInsets(style,false);
    if(width<insets.left+insets.right||height<insets.top+insets.bottom)return out(0,48,87);
    const handle=object('window',{className:cls.name,procedure:cls.fields[2],instance:a(10),style,exStyle:a(0),title:a(2)?wide(a(2)):'',x,y,width,height,insets,focused:false,visible:false,invalid:false,enabled:true,phase:'creating',extra:new Uint8Array(cls.fields[4])});
    const send=(message,wparam=0,lparam=0)=>{const result=invokeProc(objects.get(handle).procedure,handle,message,wparam,lparam);events.push({operation:'window-message',handle,message,result});return result|0;};
    arena=(arena+3)&~3;const create=arena;arena+=48;if(arena>arenaEnd)throw Error('UI creation arena exhausted');
    [a(11),a(10),a(9),a(8),height,width,y,x,style,a(2),a(1),a(0)].forEach((v,i)=>put(create+i*4,v));
    if(!send(0x81,0,create)){send(0x82);objects.delete(handle);return out(0,48);}
    const rect=arena;arena+=16;if(arena>arenaEnd)throw Error('UI rectangle arena exhausted');[x,y,x+width,y+height].forEach((v,i)=>put(rect+i*4,v));send(0x83,0,rect);
    if(send(1,0,create)===-1){send(2);send(0x82);objects.delete(handle);return out(0,48);}
    objects.get(handle).phase='created';events.push({operation:symbol,handle,className:cls.name,width,height,scope:'guest window; no render surface yet'});session.created(handle);if(style&0x10000000)session.show(handle,true);return out(handle,48);
   }
   if(symbol==='AdjustWindowRect'){const ok=adjustWindowRect(view,a(0),a(1),!!a(2));events.push({operation:symbol,style:a(1)>>>0,menu:!!a(2),success:ok,scope:'virtual decoration metrics'});return out(ok?1:0,12,ok?0:87);}
   if(symbol==='GetFocus'){const focused=[...objects].filter(([h,o])=>o.type==='window'&&o.focused);if(focused.length>1)throw Error('Multiple focused guest windows');const handle=focused[0]?.[0]||0;events.push({operation:symbol,handle});return out(handle,0);}
   if(symbol==='GetClassInfoExW'){
    if(get(a(2))!==48)return out(0,12,87);const name=a(1)<=0xffff?a(1):wide(a(1));
    const c=typeof name==='number'?[...classes.values()].find(c=>c.atom===name):classes.get(key(name,a(0)))||classes.get(key(name,0));
    if(!c)return out(0,12,1411);c.fields.forEach((v,i)=>put(a(2)+i*4,v));return out(1,12);
   }
   if(symbol==='RegisterClassExW'){
    const f=Array.from({length:12},(_,i)=>get(a(0)+i*4));
    if(f[0]!==48||!f[2]||f[3]>4096||f[4]>4096||!f[10])return out(0,4,87);
    const name=wide(f[10]);if(!name||name.length>255)return out(0,4,87);
    const k=key(name,f[5]);if(classes.has(k))return out(0,4,1410);
    if(f[9]>65535)throw new Error('String menu resource not implemented');
    if(nextClass>65535)return out(0,4,8);
    f[10]=keep(name);const atom=nextClass++;classes.set(k,{name,atom,fields:f,builtin:false});events.push({operation:symbol,name,instance:f[5],procedure:f[2]});return out(atom,4);
   }
   if(symbol==='LoadIconW'||symbol==='LoadCursorW'||symbol==='LoadIconA'||symbol==='LoadCursorA'){
    const id=a(1)<=65535?a(1):symbol.endsWith('W')?wide(a(1)):ansi(a(1)),type=symbol.startsWith('LoadIcon')?'icon':'cursor',handle=resource(type,a(0),id);
    events.push({operation:symbol,instance:a(0),id,handle});return out(handle,8,handle?0:1814);
   }
   if(symbol==='GetSysColor'){if(a(0)!==15)throw new Error('Unsupported virtual system color '+a(0));return out(0xf0f0f0,4);}
   if(symbol==='GetDesktopWindow'){events.push({operation:symbol,handle:desktop});return out(desktop,0);}
   if(symbol==='GetDC'){if(a(0)!==0&&a(0)!==desktop)throw new Error('Window DC requires created window');const handle=object('dc',{window:a(0),bitsPerPixel:32});events.push({operation:symbol,window:a(0),handle});return out(handle,4);}
   if(symbol==='ReleaseDC'){const d=objects.get(a(1));if(!d||d.type!=='dc'||d.window!==a(0))return out(0,8);objects.delete(a(1));return out(1,8);}
   if(symbol==='RegisterWindowMessageW'||symbol==='RegisterWindowMessageA'){
    const name=symbol.endsWith('W')?wide(a(0)):ansi(a(0));if(!name)return out(0,4,87);
    if(!messages.has(name)){const id=0xc000+messages.size;if(id>65535)return out(0,4,8);messages.set(name,id);}return out(messages.get(name),4);
   }
  }
  const sessionResult=session.call(dll,symbol,a);if(sessionResult.handled)return sessionResult;
  if(dll==='imm32.dll'){
   // Input Method Editor association: the virtual display has no IME, so a window never carries a context.
   if(symbol==='ImmAssociateContext'){const w=objects.get(a(0));if(!w||w.type!=='window')return out(0,8,1400);if(a(1)&&objects.get(a(1))?.type!=='ime')return out(0,8,87);const previous=w.imeContext||0;w.imeContext=a(1);events.push({operation:symbol,handle:a(0),context:a(1),previous,scope:'IME context bookkeeping only; no input method available'});return out(previous,8);}
   if(symbol==='ImmGetContext'){const w=objects.get(a(0));if(!w||w.type!=='window')return out(0,4,1400);return out(w.imeContext||0,4);}
   if(symbol==='ImmReleaseContext'){const w=objects.get(a(0));if(!w||w.type!=='window')return out(0,8,1400);return out(a(1)===(w.imeContext||0)?1:0,8);}
   if(symbol==='ImmCreateContext'){const h=object('ime',{composition:''});events.push({operation:symbol,handle:h,scope:'empty IME context; never composes text'});return out(h,0);}
   if(symbol==='ImmDestroyContext'){const c=objects.get(a(0));if(!c||c.type!=='ime')return out(0,4,87);if([...objects.values()].some(o=>o.type==='window'&&o.imeContext===a(0)))return out(0,4,5);objects.delete(a(0));return out(1,4);}
   if(symbol==='ImmGetCompositionStringW'){const c=objects.get(a(0));if(!c||c.type!=='ime')return out(0xfffffffe,16);return out(0,16);}
  }
  if(dll==='gdi32.dll'){
   if(symbol==='GetDeviceCaps'){
    const d=objects.get(a(0));if(!d||d.type!=='dc')return out(0,8,6);
    if(a(1)!==12)throw new Error('Unsupported display capability '+a(1));
    events.push({operation:symbol,handle:a(0),index:a(1),value:d.bitsPerPixel,scope:'virtual 32-bit pixel format; not host GPU capabilities'});return out(d.bitsPerPixel,8);
   }
   if(symbol==='CreateSolidBrush')return out(object('brush',{colorRef:a(0)}),4);
   if(symbol==='GetStockObject'){
    if(a(0)!==17)throw new Error('Unsupported stock object '+a(0));
    if(!stock.has(17))stock.set(17,object('font',{css:'13px system-ui',stockId:17}));return out(stock.get(17),4);
   }
  }
  const gdiResult=gdi.call(dll,symbol,a);if(gdiResult.handled)return gdiResult;
  return {handled:false};
 }
 return {call,classes,objects,messages,events,session,gdi};
}
