import assert from 'node:assert/strict';import {createWindowSystem} from './window-system.mjs';
function run(reject=0){
 const view=new DataView(new ArrayBuffer(131072));const writeWide=(p,s)=>{for(let i=0;i<=s.length;i++)view.setUint16(p+2*i,i<s.length?s.charCodeAt(i):0,true)};const wide=p=>{let s='';for(;view.getUint16(p,true);p+=2)s+=String.fromCharCode(view.getUint16(p,true));return s};const calls=[];
 const ui=createWindowSystem({view,wide,writeWide,ansi:wide,registerProc:()=>123,resources:[],modules:[],arenaStart:4096,arenaEnd:60000,invokeProc:(proc,hwnd,msg,w,l)=>{calls.push(msg);assert.equal(proc,789);assert.equal(ui.objects.get(hwnd).phase,'creating');if(msg===0x81){assert.equal(view.getUint32(l,true),567);assert.equal(view.getUint32(l+4,true),1234);assert.equal(view.getUint32(l+16,true),799);assert.equal(view.getUint32(l+20,true),1032);return reject===1?0:1}return msg===1&&reject===2?-1:0}});
 writeWide(70000,'Game');writeWide(71000,'Title');ui.classes.set('1234:game',{name:'Game',fields:[48,0,789,0,4],builtin:false});
 const args=[0x40000,70000,71000,0x10cf0000,0x80000000,0x80000000,1032,799,0,0,1234,567];const result=ui.call('user32.dll','CreateWindowExW',i=>args[i]);
 if(reject){assert.equal(result.value,0);assert.equal([...ui.objects.values()].filter(o=>o.type==='window').length,0);assert.deepEqual(calls,reject===1?[0x81,0x82]:[0x81,0x83,1,2,0x82]);}
 else{assert.deepEqual(calls,[0x81,0x83,1]);const o=ui.objects.get(result.value);assert.equal(o.phase,'created');assert.equal(o.x,0);assert.equal(o.width-o.insets.left-o.insets.right,1024);assert.equal(o.height-o.insets.top-o.insets.bottom,768);assert.equal(result.bytes,48);}
}
run();run(1);run(2);console.log('PASS custom window creation: CREATESTRUCT, callback sequence, client geometry, nonclient rejection and create rejection cleanup');
