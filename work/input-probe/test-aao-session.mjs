// launcher/aao-session.mjs: one session ID per launcher start, sent as X-AAO-Session to our own /api/ only.
import assert from 'node:assert/strict';
import {validId} from './aaolog.mjs';

const store=new Map();const calls=[];
globalThis.location={href:'https://play.aao285.gg/launcher.html',origin:'https://play.aao285.gg'};
globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
globalThis.fetch=function(input,init){calls.push([typeof input==='string'?input:input.url,init]);return Promise.resolve('answer');};
const {sessionId}=await import('./launcher/aao-session.mjs');
assert.ok(validId(sessionId)&&sessionId.length===22);assert.equal(store.get('aaoSession'),sessionId);assert.equal(globalThis.aaoSessionId,sessionId);
const sent=()=>{const [url,init]=calls.pop();return [url,init?.headers instanceof Headers?init.headers.get('X-AAO-Session'):null,init];};

assert.equal(await fetch('/api/me',{credentials:'same-origin'}),'answer');
let [url,header,init]=sent();assert.equal(url,'/api/me');assert.equal(header,sessionId);assert.equal(init.credentials,'same-origin');
// existing headers and the body are kept
await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
[url,header,init]=sent();assert.equal(header,sessionId);assert.equal(init.headers.get('Content-Type'),'application/json');assert.equal(init.method,'POST');assert.equal(init.body,'{}');
await fetch('https://play.aao285.gg/api/chat?since=0');assert.equal(sent()[1],sessionId);
await fetch(new Request('https://play.aao285.gg/api/servers',{headers:{'X-Test':'1'}}));
[url,header,init]=sent();assert.equal(header,sessionId);assert.equal(init.headers.get('X-Test'),'1');
// nothing else gets the header
for(const other of ['/raw-files/System/Core.u','/launcher/strings.json','https://voice.aao285.gg/api/x','https://tenor.googleapis.com/v2/search','data:text/plain,hi','/apix/y']){
 await fetch(other,{cache:'no-store'});[url,header,init]=sent();assert.equal(header,null,other);assert.deepEqual(init,{cache:'no-store'});}
await fetch('/raw-files/x');assert.equal(sent()[2],undefined);
console.log('test-aao-session.mjs: PASS');
