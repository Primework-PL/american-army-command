// The game screen's key handlers really send key down / up to the game (4 Nov: a "// comment" placed before the send on
// the same line made every key press disappear in the browser for an hour; mouse kept working).
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('./launcher/launcher.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function bindScreen(c){'),src.indexOf('bindScreen(screen);'));
assert.ok(body.length>100,'bindScreen found');
const code=body.split(/\r?\n/).map(l=>{let out='',q=null;for(let i=0;i<l.length;i++){const ch=l[i];if(q){out+=ch;if(ch==='\\'){out+=l[++i]||'';}else if(ch===q)q=null;continue;}
 if(ch==="'"||ch==='"'||ch==='`'){q=ch;out+=ch;continue;}if(ch==='/'&&l[i+1]==='/')break;out+=ch;}return out;}).join('\n');
assert.match(code,/addEventListener\('keydown'[\s\S]*?send\(\{kind:'key',code:ev\.code,down:true/,'keydown sends key down (not inside a comment)');
assert.match(code,/addEventListener\('keyup'[\s\S]*?send\(\{kind:'key',code:ev\.code,down:false/,'keyup sends key up (not inside a comment)');
console.log('PASS launcher keys: key down and key up reach the game');

// Exercise the real handlers: textual presence alone misses an early F1 return.
const handlers={}, messages=[];
const canvas={addEventListener:(name,fn)=>{handlers[name]=fn;}};
const context=vm.createContext({screen:null,send:m=>messages.push(m),gameRunning:true,
 serverSession:()=>true,enterCount:2,captureMouse:()=>{},toGame:()=>({x:0,y:0}),
 sbUI:{toggle:()=>{throw new Error('HTML scoreboard must not intercept native keys');}}});
vm.runInContext(body+';bindScreen(testCanvas);',Object.assign(context,{testCanvas:canvas}));
for(const key of ['F1','F2','F3','Escape']){
 messages.length=0;
 const event={code:key,repeat:false,metaKey:false,preventDefault(){}};
 handlers.keydown(event);handlers.keyup(event);
 assert.equal(JSON.stringify(messages),JSON.stringify([
  {kind:'key',code:key,down:true,repeat:false},{kind:'key',code:key,down:false}
 ]),key+' preserves native down/up delivery');
}
// Toolbar uses the same native input path; release cannot leak into a later session.
const start=src.indexOf("$('#scoreBtn')?.addEventListener('click'");
const end=src.indexOf('// Kill feed top right',start);
assert.ok(start>=0&&end>start,'native menu toolbar handler found');
let click;const timers=[];const menuMessages=[];
const originalWorker={postMessage:m=>menuMessages.push(m)};
const toolbar=vm.createContext({worker:originalWorker,gameRunning:true,gameLeave:null,
 screen:{focus(){}},$ :()=>({addEventListener:(_name,fn)=>{click=fn;}}),
 setTimeout:fn=>{timers.push(fn);}});
vm.runInContext(src.slice(start,end),toolbar);
click();assert.equal(menuMessages[0]?.code,'Escape');assert.equal(menuMessages[0]?.down,true);
timers.shift()();assert.equal(menuMessages[1]?.down,false);
menuMessages.length=0;click();toolbar.worker={postMessage(){throw new Error('release sent to replacement session');}};
timers.shift()();assert.equal(menuMessages.length,1);
toolbar.gameRunning=false;click();assert.equal(timers.length,0);
console.log('PASS native menu input: F1/F2/F3/Escape forwarding, toolbar key pair, session replacement');
