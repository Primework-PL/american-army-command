// Request handling for the app session.
// * raw-files/<path> of the launcher's origin is answered from the installed game files when the file is on disk
//   (GET and HEAD, byte ranges, the server's ETag, so the page sees the same thing it would get from the server).
// * Everything else goes to the network unchanged (ses.fetch with bypassCustomProtocolHandlers); responses from
//   the launcher's origin get the cross-origin isolation headers (COOP/COEP/CORP) when the server did not send them,
//   so SharedArrayBuffer works also against a plain local server.
const fs=require('fs');const {Readable}=require('stream');const {net}=require('electron');

const MIME={'.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.ogg':'audio/ogg','.ini':'text/plain; charset=utf-8','.int':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json'};
const mime=f=>MIME[(f.match(/\.[^./\\]+$/)||[''])[0].toLowerCase()]||'application/octet-stream';

function isolation(headers,isDocument){
 const h=new Headers(headers);
 if(isDocument){if(!h.has('cross-origin-opener-policy'))h.set('Cross-Origin-Opener-Policy','same-origin');
  if(!h.has('cross-origin-embedder-policy'))h.set('Cross-Origin-Embedder-Policy','require-corp');}
 if(!h.has('cross-origin-resource-policy'))h.set('Cross-Origin-Resource-Policy','same-origin');
 return h;
}
function serveLocal(req,hit){
 const base={'Content-Type':mime(hit.file),'Accept-Ranges':'bytes','Cache-Control':'no-cache','X-AAO285-Source':'disk',
  'Cross-Origin-Resource-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'};
 if(hit.etag)base.ETag=hit.etag;
 const range=req.headers.get('range');let start=0,end=hit.size-1,status=200;
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if(m){if(m[1]){start=+m[1];if(m[2])end=Math.min(+m[2],hit.size-1);}else if(m[2]){start=Math.max(0,hit.size-+m[2]);}
   if(start>end||start>=hit.size)return new Response(null,{status:416,headers:{...base,'Content-Range':`bytes */${hit.size}`}});
   status=206;base['Content-Range']=`bytes ${start}-${end}/${hit.size}`;}}
 base['Content-Length']=String(hit.size?end-start+1:0);
 if(req.method==='HEAD'||!hit.size)return new Response(null,{status,headers:base});
 const stream=Readable.toWeb(fs.createReadStream(hit.file,{start,end}));
 return new Response(stream,{status,headers:base});
}
// Navigations must see redirects themselves (the address bar, cookies set on the 302 of the sign-in flow, relative
// links after /dir -> /dir/), and ses.fetch cannot hand a redirect back (redirect:'manual' fails there), so they go
// through net.request with manual redirects: the 3xx comes back to Chromium as it is and Chromium follows it.
function navigate(ses,req){
 return new Promise(async(resolve,reject)=>{
  const body=['GET','HEAD'].includes(req.method)?null:Buffer.from(await req.arrayBuffer());
  const cr=net.request({method:req.method,url:req.url,session:ses,redirect:'manual',useSessionCookies:true,credentials:'include',bypassCustomProtocolHandlers:true});
  for(const [k,v] of req.headers){try{cr.setHeader(k,v);}catch{}}
  cr.on('redirect',(status,method,url,headers)=>{cr.abort();const h=toHeaders(headers);h.set('Location',url);resolve(new Response(null,{status,headers:h}));});
  cr.on('response',res=>{const nobody=req.method==='HEAD'||[204,205,304].includes(res.statusCode);
   resolve(new Response(nobody?null:Readable.toWeb(res),{status:res.statusCode,statusText:res.statusMessage,headers:toHeaders(res.headers)}));});
  cr.on('error',reject);
  if(body)cr.write(body);cr.end();
 });
}
function toHeaders(obj){const h=new Headers();for(const [k,v] of Object.entries(obj||{})){for(const x of [].concat(v))try{h.append(k,String(x));}catch{}}return h;}
// overrides (dev only, --dev-override): {"/launcher/launcher.js": "C:\\...\\launcher.js"}, files of the launcher's
// origin answered from local copies, to try a page change against the live server before it is deployed.
function install(ses,{appOrigin,gameFiles,log,overrides={}}){
 const scheme=new URL(appOrigin).protocol.slice(0,-1);
 const stats={disk:0,net:0};
 ses.protocol.handle(scheme,async req=>{
  let u;try{u=new URL(req.url);}catch{return ses.fetch(req,{bypassCustomProtocolHandlers:true});}
  const own=u.origin===appOrigin;
  // a key ending in "/" maps a whole folder ("/launcher/" -> work/input-probe/launcher)
  const ov=own&&(overrides[u.pathname]||(()=>{const k=Object.keys(overrides).filter(k=>k.endsWith('/')&&k.length>1&&u.pathname.startsWith(k)).sort((a,b)=>b.length-a.length)[0];
   if(!k)return null;const rel=decodeURIComponent(u.pathname.slice(k.length));if(!rel||rel.split('/').includes('..'))return null;return require('path').join(overrides[k],...rel.split('/'));})());
  if(ov){try{const st=fs.statSync(ov);if(st.isFile())return serveLocal(req,{file:ov,size:st.size,etag:''});}catch(e){log('override failed',u.pathname,String(e));}}
  if(own&&(req.method==='GET'||req.method==='HEAD')&&u.pathname.startsWith('/raw-files/')){
   let rel;try{rel=decodeURIComponent(u.pathname.slice('/raw-files/'.length));}catch{rel=null;}
   const hit=rel&&gameFiles().lookup(rel);
   if(hit){stats.disk++;try{return serveLocal(req,hit);}catch(e){log('local serve failed',rel,e);}}
  }
  stats.net++;
  // The Request Electron hands over has no mode/destination; a navigation is recognised by its headers.
  const nav=req.headers.get('upgrade-insecure-requests')==='1'||/^text\/html/.test(req.headers.get('accept')||'');
  const res=nav?await navigate(ses,req):await ses.fetch(req,{bypassCustomProtocolHandlers:true});
  if(!own)return res;
  const doc=nav||/text\/html/.test(res.headers.get('content-type')||'');
  const h=isolation(res.headers,doc);
  // Responses without a body must not be given one (Response() refuses a body for 204/304, redirects keep Location).
  const nobody=req.method==='HEAD'||[101,204,205,304].includes(res.status);
  return new Response(nobody?null:res.body,{status:res.status,statusText:res.statusText,headers:h});
 });
 return stats;
}
module.exports={install,serveLocal};
