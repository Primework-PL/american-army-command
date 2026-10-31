import assert from 'node:assert/strict';
import {createRegistry,REG} from './registry.mjs';
const view=new DataView(new ArrayBuffer(65536));
const writeWide=(p,s)=>{for(let i=0;i<=s.length;i++)view.setUint16(p+2*i,i<s.length?s.charCodeAt(i):0,true);};
const writeAnsi=(p,s)=>{for(let i=0;i<=s.length;i++)view.setUint8(p+i,i<s.length?s.charCodeAt(i):0);};
const wide=p=>{let s='';for(;view.getUint16(p,true);p+=2)s+=String.fromCharCode(view.getUint16(p,true));return s;};
const ansi=p=>{let s='';for(;view.getUint8(p);p++)s+=String.fromCharCode(view.getUint8(p));return s;};
const registry=createRegistry({view,wide,ansi,writeWide});
const call=(symbol,...args)=>registry.call('ADVAPI32.dll',symbol,i=>(args[i]??0)>>>0);
const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true);
const HKLM=0x80000002,HKCU=0x80000001,sub=1000,name=1200,out=1400,type=1404,size=1408,data=2000;

writeWide(sub,'Software\\Microsoft\\DirectX\\');
assert.deepEqual(call('RegOpenKeyW',HKLM,sub,out),{handled:true,value:0,bytes:12});const dx=get(out);assert.ok(dx);
assert.equal(call('RegOpenKeyExW',HKLM,sub,0,0x20019,out).value,0);assert.notEqual(get(out),dx);assert.equal(call('RegOpenKeyExW',HKLM,sub,0,0x20019,out).bytes,20);
writeWide(sub,'Software\\Unreal Technology\\Installed Apps\\ArmyOps');assert.equal(call('RegOpenKeyW',HKLM,sub,out).value,2);assert.equal(get(out),0);
assert.equal(call('RegOpenKeyW',0x12345678,sub,out).value,6);assert.equal(call('RegOpenKeyW',HKLM,sub,0).value,87);
writeAnsi(sub,'software\\MICROSOFT\\directx');assert.equal(call('RegOpenKeyA',HKLM,sub,out).value,0);const dxA=get(out);
console.log('PASS registry open: known key, Ex variant, case-insensitive ANSI path, missing key, invalid root and pointer');

writeWide(name,'Version');put(size,0);assert.equal(call('RegQueryValueExW',dx,name,0,type,0,size).value,0);assert.equal(get(type),REG.SZ);assert.equal(get(size),('4.09.00.0904'.length+1)*2);
put(size,4);assert.equal(call('RegQueryValueExW',dx,name,0,type,data,size).value,234);put(size,64);assert.equal(call('RegQueryValueExW',dx,name,0,type,data,size).value,0);assert.equal(wide(data),'4.09.00.0904');assert.equal(get(size),26);
writeAnsi(name,'Version');put(size,64);assert.equal(call('RegQueryValueExA',dxA,name,0,type,data,size).value,0);assert.equal(ansi(data),'4.09.00.0904');assert.equal(get(size),13);
writeWide(name,'InstalledVersion');put(size,4);assert.equal(call('RegQueryValueExW',dx,name,0,type,data,size).value,0);assert.equal(get(type),REG.DWORD);assert.equal(get(data),0x90000);
writeWide(name,'Missing');assert.equal(call('RegQueryValueExW',dx,name,0,type,data,size).value,2);assert.equal(call('RegQueryValueExW',0x77,name,0,type,data,size).value,6);writeWide(name,'Version');assert.equal(call('RegQueryValueExW',dx,name,0,type,data,0).value,87);
assert.equal(call('RegQueryValueExW',dx,name,0,type,data,size).bytes,24);
console.log('PASS registry query: size probe, ERROR_MORE_DATA, wide and ANSI strings, DWORD, missing value, bad handle and pointers');

writeAnsi(sub,'Software\\Unreal Technology\\Installed Apps\\ArmyOps');put(1500,0);assert.equal(call('RegCreateKeyExA',HKCU,sub,0,0,0,0xf003f,0,out,1500).value,0);const created=get(out);assert.ok(created);assert.equal(get(1500),1);
writeAnsi(name,'Folder');writeAnsi(data,'C:\\AA285');assert.equal(call('RegSetValueExA',created,name,0,REG.SZ,data,9).value,0);
put(size,64);assert.equal(call('RegQueryValueExA',created,name,0,type,data+100,size).value,0);assert.equal(ansi(data+100),'C:\\AA285');
assert.equal(registry.events.filter(e=>e.operation==='RegSetValue').length,1);assert.ok(registry.events.at(-2).scope.includes('session-local'));
put(data,42);assert.equal(call('RegSetValueExA',created,name,0,REG.DWORD,data,4).value,0);put(size,4);assert.equal(call('RegQueryValueExA',created,name,0,type,data+100,size).value,0);assert.equal(get(data+100),42);
assert.throws(()=>call('RegSetValueExA',created,name,0,3,data,4),/Unsupported registry value type/);
assert.equal(call('RegFlushKey',created).value,0);assert.equal(call('RegFlushKey',0x77).value,6);
assert.equal(call('RegCloseKey',created).value,0);assert.equal(call('RegCloseKey',created).value,6);assert.equal(call('RegCloseKey',dx).bytes,4);
assert.equal(registry.call('kernel32.dll','RegCloseKey',()=>0).handled,false);assert.equal(call('RegEnumKeyW').handled,false);
console.log('PASS registry write: session-local key creation, string and DWORD values, unsupported types, flush, close and unhandled symbols');
