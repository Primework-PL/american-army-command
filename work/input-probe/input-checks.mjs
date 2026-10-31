import {GUID,HR} from './direct-input.mjs';
export function checkInput(e,view,di,onSession){
 const checks=[];let cursor=0x2900000;
 const alloc=n=>{const p=cursor;cursor=(cursor+n+3)&~3;new Uint8Array(view.buffer,p,n).fill(0);return p;};
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v,true);
 const id=name=>{const p=alloc(16);new Uint8Array(view.buffer,p,16).set(GUID[name].match(/../g).map(x=>parseInt(x,16)));return p;};
 const equal=(name,a,b)=>{if(a!==b)throw new Error(name+': '+a+' != '+b);checks.push(name);};
 const argsBuffer=alloc(64);
 const call=(p,slot,...args)=>{[p,...args].forEach((v,i)=>put(argsBuffer+i*4,v));return e.method_args(get(get(p)+slot*4),0,args.length+1,argsBuffer)>>>0;};
 const root=get(0x11163770),out=alloc(4);equal('original game created root',di.objects.get(root)?.kind,'root');
 equal('QueryInterface',call(root,0,id('root'),out),0);equal('same COM identity',get(out),root);equal('Release reference',call(root,2),1);
 const devices={},formats={};
 for(const kind of ['keyboard','mouse']){
  equal(kind+' CreateDevice',call(root,3,id(kind),out,0),0);const p=devices[kind]=get(out),size=kind==='keyboard'?256:20,n=kind==='keyboard'?256:11;
  equal(kind+' unacquired',call(p,9,size,out),HR.NOTACQUIRED);
  const fmt=alloc(24),list=alloc(n*16);[24,16,2,size,n,list].forEach((v,i)=>put(fmt+i*4,v));
  for(let i=0;i<n;i++){const axis=kind==='mouse'&&i<3;put(list+i*16,id(axis?['x','y','z'][i]:kind==='mouse'?'button':'key'));put(list+i*16+4,axis?i*4:kind==='mouse'?i+9:i);put(list+i*16+8,(axis?1:12)|((kind==='mouse'&&!axis?i-3:i)<<8));}
  formats[kind]=fmt;put(fmt,23);equal(kind+' rejects bad format',call(p,11,fmt),HR.INVALID);put(fmt,24);
  equal(kind+' format',call(p,11,fmt),0);
  di.source.surfaces.add(0x70000001);
  equal(kind+' exclusive foreground',call(p,13,0x70000001,5),0);equal(kind+' background unsupported',call(p,13,0x70000001,9),HR.NOTIMPL);equal(kind+' unknown surface',call(p,13,0x70000009,6),HR.INVALID);
  equal(kind+' foreground shared',call(p,13,0x70000001,6),0);
  di.source.focus(true);equal(kind+' acquired',call(p,7),0);equal(kind+' already acquired',call(p,7),1);
  equal(kind+' acquired format protected',call(p,11,fmt),HR.ACQUIRED);
 }
 const kb=alloc(256),mouse=alloc(20),source=di.source;
 source.key('KeyW',true);equal('keyboard read',call(devices.keyboard,9,256,kb),0);equal('W scan code',view.getUint8(kb+17),128);
 source.key('KeyW',false);call(devices.keyboard,9,256,kb);equal('W release',view.getUint8(kb+17),0);
 source.move(13,-9,120);source.button(2,true);equal('mouse read',call(devices.mouse,9,20,mouse),0);
 equal('relative X',view.getInt32(mouse,true),13);equal('relative Y',view.getInt32(mouse+4,true),-9);equal('wheel',view.getInt32(mouse+8,true),120);equal('right button mapping',view.getUint8(mouse+13),128);
 call(devices.mouse,9,20,mouse);equal('motion consumed once',view.getInt32(mouse,true),0);
 equal('wrong state size',call(devices.mouse,9,16,mouse),HR.INVALID);
 source.key('KeyW',true);source.focus(false);equal('focus loss',call(devices.keyboard,9,256,kb),HR.INPUTLOST);equal('lost focus clears keys',source.keys[17],0);equal('lost focus clears buttons',source.buttons[1],0);
 equal('background acquire rejected',call(devices.keyboard,7),HR.ACCESS);source.focus(true);equal('reacquire',call(devices.keyboard,7),0);call(devices.keyboard,9,256,kb);equal('no stuck W',view.getUint8(kb+17),0);
 equal('buffered input rejects a null count pointer',call(devices.keyboard,10,16,0,0,0),HR.INVALID);
 for(const p of Object.values(devices)){equal('unacquire '+p,call(p,8),0);equal('release '+p,call(p,2),0);}
 source.focus(false);
 if(onSession){
  for(const kind of ['keyboard','mouse']){call(root,3,id(kind),out,0);devices[kind]=get(out);call(devices[kind],11,formats[kind]);call(devices[kind],13,0x70000001,6);}
  let disposed=false;
  onSession({source,
   focus(active){if(disposed)return;source.focus(active);if(active)for(const p of Object.values(devices))call(p,7);},
   read(){if(disposed)throw new Error('Input session disposed');const keyboardResult=call(devices.keyboard,9,256,kb),mouseResult=call(devices.mouse,9,20,mouse);return {keyboardResult,mouseResult,keys:keyboardResult?[]:Array.from(new Uint8Array(view.buffer,kb,256)).flatMap((v,i)=>v?[i]:[]),motion:mouseResult?[]:[0,4,8].map(i=>view.getInt32(mouse+i,true)),buttons:mouseResult?[]:Array.from(new Uint8Array(view.buffer,mouse+12,8)).flatMap((v,i)=>v?[i]:[])};},
   dispose(){if(disposed)return;source.focus(false);for(const p of Object.values(devices)){call(p,8);call(p,2);}disposed=true;}
  });
 }
 return {status:'PASS',checks,abi:'Each COM call traversed the WASM dispatcher; stack, callee-saved registers, SEH and x87 balance checked by harness.',rootCreatedByOriginalGame:true,events:di.events,scope:'Synthetic state source and harness-owned surface; DOM events and game polling are not connected or verified. Immediate keyboard and relative mouse state only. No exclusive capture, buffered events or joystick support.'};
}
