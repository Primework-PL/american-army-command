// AAO285 shared log format for everything written in JavaScript: Node game servers, the Discord bot, the browser
// client and the Electron launcher (docs/LOGGING-PLAN.md, docs/LOGGING.md). The Python backend has the same format and
// the same masking rules in aaolog.py; aaolog-vectors.json holds the cases both must pass.
// This file imports nothing, so the browser can load it; where lines go is the caller's `write` (aaolog-node.mjs
// writes files under AAC_LOG_DIR, the browser will use its IndexedDB ring buffer).
//
// One event = one JSON line: timestamp (UTC, ISO 8601, ms), level (DEBUG INFO WARN ERROR FATAL), platform, service,
// client_version, session_id, request_id, account_id, event, message, data. Empty optional fields are left out.
// Privacy: passwords, tokens, cookies, keys and codes become ***, e-mail addresses keep the first letter and the
// domain (k***@example.com). Logging never throws.
export const LEVELS={DEBUG:10,INFO:20,WARN:30,ERROR:40,FATAL:50};
export const MAX_STRING=2000,MAX_ITEMS=100,MAX_DEPTH=6,MAX_LINE=16384;
export const SECRET_KEY=/passw(or)?d|passwd|(^|[-_.])pass$|^pwd$|secret|token|cookie|authorization|^auth$|signature|(api|server|tracker|private|host|admin)[-_]?key|^key$|(login|auth|reset|verify|confirm|invite|step[-_]?up)[-_]?code|^otp$/i;
const EMAIL=/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
const BEARER=/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const PAIR=/\b((?:[A-Za-z]+_)*(?:password|passwd|pwd|token|secret|key|code|sig|signature))=([^&\s"';]+)/gi;
const COOKIE=/\b((?:Set-)?Cookie)\s*:\s*[^\r\n]+/gi;
// A session or request ID that came from outside (X-AAO-Session): letters, digits, - and _, 8 to 64 characters.
export const validId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(value);
// 128 random bits as 22 URL-safe characters; crypto.getRandomValues exists in browsers, Node 19+ and Electron.
export function newId(){
 const b=new Uint8Array(16);globalThis.crypto.getRandomValues(b);let s='';for(const x of b)s+=String.fromCharCode(x);
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
// Secrets and e-mail addresses inside free text (messages, URLs, stack traces).
export function scrub(text){
 return String(text).replace(COOKIE,'$1: ***').replace(BEARER,'$1 ***').replace(PAIR,'$1=***').replace(EMAIL,'$1***@$2');
}
const cut=value=>{const s=scrub(value);return s.length<=MAX_STRING?s:s.slice(0,MAX_STRING)+`...(+${s.length-MAX_STRING})`;};
export function errorData(error){
 return {type:String(error?.name||'Error'),message:cut(String(error?.message??error)),stack:cut(String(error?.stack||''))};
}
// A copy of value that is safe to write: secret keys blanked, strings scrubbed and cut, containers bounded.
export function mask(value,depth=0){
 if(value===null||value===undefined)return null;
 const type=typeof value;
 if(type==='boolean')return value;
 if(type==='number')return Number.isFinite(value)?value:String(value);
 if(type==='string')return cut(value);
 if(type==='bigint')return String(value);
 if(type==='function'||type==='symbol')return null;
 if(value instanceof Error)return errorData(value);
 if(ArrayBuffer.isView(value)||value instanceof ArrayBuffer)return `<${value.byteLength} bytes>`;
 if(depth>=MAX_DEPTH)return '<depth>';
 if(Array.isArray(value)||value instanceof Set){
  const items=[...value];const out=items.slice(0,MAX_ITEMS).map(v=>mask(v,depth+1));
  if(items.length>MAX_ITEMS)out.push(`...+${items.length-MAX_ITEMS}`);
  return out;
 }
 const entries=value instanceof Map?[...value.entries()]:Object.entries(value);const out={};
 for(let i=0;i<entries.length;i++){
  if(i>=MAX_ITEMS){out['...']=`+${entries.length-MAX_ITEMS}`;break;}
  const key=String(entries[i][0]),v=entries[i][1];
  if(v===undefined||typeof v==='function')continue;
  out[key]=SECRET_KEY.test(key)&&v!==null&&v!==''&&v!==false?'***':mask(v,depth+1);
 }
 return out;
}
export const timestamp=(now=Date.now())=>new Date(now).toISOString();
const empty=data=>data===null||data===undefined||(typeof data==='object'&&!(data instanceof Error)&&(Array.isArray(data)?data.length===0:Object.keys(data).length===0));
// The event as an object in the shared format (already masked).
export function record(level,event,message='',data=null,fields={}){
 const r={timestamp:timestamp(fields.now),level:level in LEVELS?level:'INFO',platform:String(fields.platform??'server'),service:String(fields.service??'')};
 for(const [key,name] of [['client_version','client_version'],['session_id','session_id'],['request_id','request_id'],['account_id','account_id']]){
  const v=fields[name];if(v!==null&&v!==undefined&&v!=='')r[key]=cut(String(v)).slice(0,128);
 }
 r.event=String(event).slice(0,128);r.message=cut(String(message??''));
 if(!empty(data))r.data=mask(data);
 return r;
}
// One line, never longer than MAX_LINE: oversized data is replaced by a note about its size.
export function encode(r){
 let line=JSON.stringify(r);
 if(line.length>MAX_LINE)line=JSON.stringify({...r,data:{truncated:true,size:line.length}});
 return line+'\n';
}
// createLogger({service, stream, platform, version, level, write, context}):
//  write(line, record, stream) receives every line that passes the level; context() returns extra fields
//  (session_id, account_id ...) read at each call; bind({...}) sets fields for every later line of this logger.
export function createLogger({service,stream='app',platform='server',version=null,level='INFO',write,context=null}={}){
 const bound={};let min=LEVELS[String(level).toUpperCase()]??20;
 const log=(lvl,event,message='',data=null,fields={})=>{
  try{
   if((LEVELS[lvl]??20)<min)return null;
   const r=record(lvl,event,message,data,{platform,client_version:version,...bound,...(context?.()||{}),...fields,service});
   write?.(encode(r),r,stream);return r;
  }catch(error){
   // a full disk or a strange value must never break the game or the page
   try{globalThis.console?.error?.(`aaolog: ${lvl} ${String(event).slice(0,128)} (${error?.message||error})`);}catch{}
   return null;
  }
 };
 const logger={
  service,stream,
  log,
  debug:(e,m,d,f)=>log('DEBUG',e,m,d,f),info:(e,m,d,f)=>log('INFO',e,m,d,f),warn:(e,m,d,f)=>log('WARN',e,m,d,f),
  error:(e,m,d,f)=>log('ERROR',e,m,d,f),fatal:(e,m,d,f)=>log('FATAL',e,m,d,f),
  // An error with its stack trace.
  exception:(e,m,error,d,f,lvl='ERROR')=>log(lvl,e,m||String(error?.message??error??''),{...(d||{}),error:errorData(error)},f),
  bind(fields){for(const [k,v] of Object.entries(fields||{})){if(v===null||v===undefined||v==='')delete bound[k];else bound[k]=v;}return logger;},
  setLevel(name){min=LEVELS[String(name).toUpperCase()]??min;return logger;},
  // The same service writing to another stream (file): logger.to('security').
  to:name=>createLogger({service,stream:name,platform,version,level:Object.keys(LEVELS).find(k=>LEVELS[k]===min),write,context:()=>({...bound,...(context?.()||{})})}),
 };
 return logger;
}
