// Session-local virtual registry. Reads answer from a fixed tree; writes stay in memory and are reported as events.
// Nothing here touches a host registry; unknown keys return ERROR_FILE_NOT_FOUND exactly like a clean Windows XP install.
import {cappedLog} from './capped-log.mjs';
export const REG={SZ:1,DWORD:4};
const ERROR_SUCCESS=0,ERROR_FILE_NOT_FOUND=2,ERROR_INVALID_HANDLE=6,ERROR_INVALID_PARAMETER=87,ERROR_MORE_DATA=234;
const ROOTS={0x80000000:'HKCR',0x80000001:'HKCU',0x80000002:'HKLM',0x80000003:'HKU'};
export function defaultTree(){
 return {
  'HKLM\\software\\microsoft\\directx':{'version':{type:REG.SZ,value:'4.09.00.0904'},'installedversion':{type:REG.DWORD,value:0x00090000}}
 };
}
export function createRegistry({view,wide,ansi,writeWide,tree=defaultTree(),events=cappedLog()}){
 const put=(p,v)=>view.setUint32(p,v>>>0,true),valid=(p,n=4)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const handles=new Map();let nextHandle=0xe2000000;
 const normalize=(root,subkey)=>{const base=typeof root==='string'?root:ROOTS[root>>>0]||handles.get(root>>>0)?.path;if(!base)return null;const parts=(subkey||'').replace(/^\\+|\\+$/g,'');return parts?base+'\\'+parts.toLowerCase():base;};
 const out=(value,bytes)=>({handled:true,value:value>>>0,bytes});
 const encode=(entry,widechar)=>{
  if(entry.type===REG.DWORD){const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,entry.value>>>0,true);return b;}
  if(widechar){const b=new Uint8Array((entry.value.length+1)*2);for(let i=0;i<entry.value.length;i++){b[i*2]=entry.value.charCodeAt(i)&255;b[i*2+1]=entry.value.charCodeAt(i)>>8;}return b;}
  return new TextEncoder().encode(entry.value+'\0');
 };
 function open(root,subkeyPointer,resultPointer,widechar,bytes,create=false){
  if(!valid(resultPointer))return out(ERROR_INVALID_PARAMETER,bytes);put(resultPointer,0);
  const subkey=subkeyPointer?(widechar?wide(subkeyPointer):ansi(subkeyPointer)):'';
  const path=normalize(root,subkey);
  if(!path)return out(ERROR_INVALID_HANDLE,bytes);
  if(!tree[path]){if(!create){events.push({operation:'RegOpenKey',path,result:'not found'});return out(ERROR_FILE_NOT_FOUND,bytes);}tree[path]={};events.push({operation:'RegCreateKey',path,scope:'session-local key; no host registry change'});}
  const handle=nextHandle++;handles.set(handle,{path});put(resultPointer,handle);return out(ERROR_SUCCESS,bytes);
 }
 function call(dll,symbol,a){
  if(dll.toLowerCase()!=='advapi32.dll')return {handled:false};
  if(symbol==='RegOpenKeyW'||symbol==='RegOpenKeyA')return open(a(0),a(1),a(2),symbol.endsWith('W'),12);
  if(symbol==='RegOpenKeyExW'||symbol==='RegOpenKeyExA')return open(a(0),a(1),a(4),symbol.endsWith('W'),20);
  if(symbol==='RegCreateKeyExA'||symbol==='RegCreateKeyExW'){const r=open(a(0),a(1),a(7),symbol.endsWith('W'),36,true);if(r.value===0&&a(8)&&valid(a(8)))put(a(8),1);return r;}
  if(symbol==='RegCloseKey'){const ok=handles.delete(a(0)>>>0);return out(ok?ERROR_SUCCESS:ERROR_INVALID_HANDLE,4);}
  if(symbol==='RegFlushKey')return out(handles.has(a(0)>>>0)?ERROR_SUCCESS:ERROR_INVALID_HANDLE,4);
  if(symbol==='RegQueryValueExW'||symbol==='RegQueryValueExA'){
   const widechar=symbol.endsWith('W'),key=handles.get(a(0)>>>0);if(!key)return out(ERROR_INVALID_HANDLE,24);
   const name=(a(1)?(widechar?wide(a(1)):ansi(a(1))):'').toLowerCase(),entry=tree[key.path][name];
   if(!entry){events.push({operation:'RegQueryValue',path:key.path,name,result:'not found'});return out(ERROR_FILE_NOT_FOUND,24);}
   const data=encode(entry,widechar);if(a(3)){if(!valid(a(3)))return out(ERROR_INVALID_PARAMETER,24);put(a(3),entry.type);}
   if(!a(5))return out(a(4)?ERROR_INVALID_PARAMETER:ERROR_SUCCESS,24);
   if(!valid(a(5)))return out(ERROR_INVALID_PARAMETER,24);const capacity=view.getUint32(a(5),true);put(a(5),data.length);
   if(!a(4))return out(ERROR_SUCCESS,24);
   if(capacity<data.length||!valid(a(4),data.length))return out(ERROR_MORE_DATA,24);
   new Uint8Array(view.buffer,a(4),data.length).set(data);events.push({operation:'RegQueryValue',path:key.path,name,type:entry.type,value:entry.value});return out(ERROR_SUCCESS,24);
  }
  if(symbol==='RegSetValueExA'||symbol==='RegSetValueExW'){
   const widechar=symbol.endsWith('W'),key=handles.get(a(0)>>>0);if(!key)return out(ERROR_INVALID_HANDLE,24);
   const name=(a(1)?(widechar?wide(a(1)):ansi(a(1))):'').toLowerCase(),type=a(3),size=a(5);
   if(![REG.SZ,REG.DWORD].includes(type)||!valid(a(4),size)||size>65536)throw new Error('Unsupported registry value type '+type);
   const bytes=new Uint8Array(view.buffer,a(4),size);
   const value=type===REG.DWORD?new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true):widechar?String.fromCharCode(...new Uint16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+size))).replace(/\0+$/,''):new TextDecoder().decode(bytes).replace(/\0+$/,'');
   tree[key.path][name]={type,value};events.push({operation:'RegSetValue',path:key.path,name,type,value,scope:'session-local value; no host registry change'});return out(ERROR_SUCCESS,24);
  }
  return {handled:false};
 }
 return {call,handles,tree,events};
}
