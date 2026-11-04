// ArmyOps.ini compatibility for the browser engine (owner report 4 Nov 2026), the JavaScript twin of
// settings_policy.compat_files: the engine has only D3D9Drv translated, so a saved ini that names another renderer
// (RenderDevice=D3DDrv.D3DRenderDevice, written by the original game) stopped the next start with
// "Module not loaded: C:\AA285\System\D3DDrv". Applied to the ini the engine starts with (test-core.mjs) and by the
// launcher, so it holds for every account, also before the server fixed the stored files.
// compatIni(text) -> {text, changes:[{section,key,value,fixed}]}; viewportSizes(text) -> {fullscreen,windowed,startupFullscreen}.
export const DRIVERS=[['Engine.Engine','RenderDevice','D3D9Drv.D3D9RenderDevice'],['Engine.Engine','ViewportManager','WinDrv.WindowsClient']];
export const VIEWPORT_KEYS={WindowedViewportX:'1024',WindowedViewportY:'768',FullscreenViewportX:'1024',FullscreenViewportY:'768',MenuViewportX:'1024',MenuViewportY:'768'};
const VIEWPORT_MIN=320,VIEWPORT_MAX=8192;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// [{name, start, end}] of the section bodies, file order.
function sections(text){const out=[],re=/^\[([^\]\r\n]+)\][ \t]*\r?$/mg;let m,prev=null;
 while((m=re.exec(text))){if(prev)prev.end=m.index;prev={name:m[1].trim(),start:m.index+m[0].length,end:text.length};out.push(prev);}return out;}
// Every value of key in every [section] block: [{value, start, end}] (absolute positions of the value).
function values(text,section,key){const out=[];
 for(const s of sections(text)){if(s.name.toLowerCase()!==section.toLowerCase())continue;const body=text.slice(s.start,s.end),re=new RegExp('^('+esc(key)+'[ \\t]*=[ \\t]*)([^\\r\\n]*?)[ \\t]*\\r?$','mgi');let m;
  while((m=re.exec(body))){const at=s.start+m.index+m[1].length;out.push({value:m[2],start:at,end:at+m[2].length});}}
 return out;}
export function compatIni(text){if(typeof text!=='string')return {text,changes:[]};
 const nl=text.includes('\r\n')?'\r\n':'\n',changes=[],edits=[];
 for(const [section,key,want] of DRIVERS){const vals=values(text,section,key);
  for(const v of vals)if(v.value!==want){changes.push({section,key,value:v.value.slice(0,60),fixed:want});edits.push([v.start,v.end,want]);}
  if(!vals.length){const head=sections(text).find(s=>s.name.toLowerCase()===section.toLowerCase());if(head){edits.push([head.start,head.start,nl+key+'='+want]);changes.push({section,key,value:null,fixed:want});}}}
 for(const [key,def] of Object.entries(VIEWPORT_KEYS))for(const v of values(text,'WinDrv.WindowsClient',key)){const n=Number(v.value);
  if(!v.value.trim()||!Number.isInteger(n)||n<VIEWPORT_MIN||n>VIEWPORT_MAX){changes.push({section:'WinDrv.WindowsClient',key,value:v.value.slice(0,60),fixed:def});edits.push([v.start,v.end,def]);}
  else if(v.value!==String(n))edits.push([v.start,v.end,String(n)]);}
 edits.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);for(const [a,b,v] of edits)text=text.slice(0,a)+v+text.slice(b);
 if(!sections(text).some(s=>s.name.toLowerCase()==='engine.engine')){text=text.replace(/\s*$/,'')+nl+nl+'[Engine.Engine]'+nl+DRIVERS.map(([,k,v])=>k+'='+v+nl).join('');
  for(const [section,key,fixed] of DRIVERS)changes.push({section,key,value:null,fixed});}
 return {text,changes};}
// The sizes the engine will ask the display for ([WinDrv.WindowsClient]; null where missing or not a number).
export function viewportSizes(text){const get=k=>{const v=values(String(text||''),'WinDrv.WindowsClient',k).pop();const n=v?Number(v.value):NaN;return Number.isInteger(n)&&n>0?n:null;};
 const pair=(x,y)=>get(x)&&get(y)?[get(x),get(y)]:null;const fs=values(String(text||''),'WinDrv.WindowsClient','StartupFullscreen').pop();
 return {fullscreen:pair('FullscreenViewportX','FullscreenViewportY'),windowed:pair('WindowedViewportX','WindowedViewportY'),startupFullscreen:fs?/^true$/i.test(fs.value.trim()):null};}
