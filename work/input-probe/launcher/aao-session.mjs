// One session ID per launcher / browser start (docs/LOGGING.md). It is sent as X-AAO-Session on every call to our own
// /api/, so the backend's request log, the game server's join line and (later) this client's own log can be joined
// for one play session. It is a random value kept in sessionStorage: a reload keeps it, a new tab or a new app start
// gets a new one. It identifies nothing by itself and is not a sign-in secret.
// Loaded before launcher.js (launcher.html), so every module's fetch goes through it.
const KEY='aaoSession';const VALID=/^[A-Za-z0-9_-]{8,64}$/;
const make=()=>{const b=new Uint8Array(16);globalThis.crypto.getRandomValues(b);let s='';for(const x of b)s+=String.fromCharCode(x);
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
let id='';
try{id=globalThis.sessionStorage?.getItem(KEY)||'';}catch{}
if(!VALID.test(id)){try{id=make();}catch{id='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);}
 try{globalThis.sessionStorage?.setItem(KEY,id);}catch{}}
export const sessionId=id;
globalThis.aaoSessionId=id;
// only our own API: never a header on game files, other origins (LiveKit, GIFs, Discord) or data: URLs
const ours=input=>{try{const u=new URL(typeof input==='string'?input:input?.url??String(input),globalThis.location.href);
 return u.origin===globalThis.location.origin&&u.pathname.startsWith('/api/');}catch{return false;}};
const real=globalThis.fetch;
if(typeof real==='function'&&!real.aaoSession){
 const wrapped=function(input,init){
  if(!ours(input))return real.call(this,input,init);
  try{
   const isRequest=typeof Request!=='undefined'&&input instanceof Request;
   const headers=new Headers(init?.headers??(isRequest?input.headers:undefined));headers.set('X-AAO-Session',id);
   return real.call(this,input,{...(init||{}),headers});
  }catch{return real.call(this,input,init);}
 };
 wrapped.aaoSession=true;globalThis.fetch=wrapped;
}
