import assert from 'node:assert/strict';
import {vsprintfBytes} from './vsprintf.mjs';
const bytes=new Uint8Array(2048).fill(0xa5),view=new DataView(bytes.buffer);
const string=(p,s)=>bytes.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),p);
function run(format,args,expected){
  string(16,format);args.forEach((n,i)=>view.setUint32(256+i*4,n,true));
  bytes.fill(0xa5,1023);assert.equal(vsprintfBytes(view,1024,16,256),expected.length);
  assert.deepEqual([...bytes.slice(1024,1025+expected.length)],[...expected].map(c=>c.charCodeAt(0)).concat(0));
  assert.equal(bytes[1023],0xa5);assert.equal(bytes[1025+expected.length],0xa5);
}
run('Autodetecting CPU for SSE',[],'Autodetecting CPU for SSE');
string(512,'hello');run('%s %d %u %#08x %%',[512,-17,0xffffffff,42],'hello -17 4294967295 0x00002a %');
run('%+06d|%-5.3s|%hd|%p',[17,512,65535,42],'+00017|hel  |-1|0000002A');
run('%.0u|%#.0o|%c',[0,0,65],'|0|A');
run('%.3s',[0],'(nu');
for(const format of ['%n','%f','%ls','%9000d','%']){string(16,format);const before=bytes.slice(1024);assert.throws(()=>vsprintfBytes(view,1024,16,256));assert.deepEqual(bytes.slice(1024),before);}
string(16,'text');assert.throws(()=>vsprintfBytes(view,2045,16,256),RangeError);
console.log('vsprintf literal/integer/string formatting, guards and unsupported formats PASS');
function general(format,n,expected){
 const b=new ArrayBuffer(8),v=new DataView(b);v.setFloat64(0,n,true);
 run(format+'|%d',[v.getUint32(0,true),v.getUint32(4,true),37],expected+'|37');
}
general('%2.2g',1.25,'1.3');
general('%2.2g',-1.25,'-1.3');
general('%.2g',99.9,'1e+002');
general('%.3g',0.0001,'0.0001');
general('%.3g',0.00001,'1e-005');
general('%#.3g',12,'12.0');
general('%#.3G',1000,'1.00E+003');
general('%+08.2g',1.25,'+00001.3');
general('%g',-0,'-0');
general('%.0g',12,'1e+001');
general('%.3g',12000,'1.2e+004');
general('%.6g',12000,'12000');
general('%.2g',Number.MIN_VALUE,'4.9e-324');
general('%.2g',Number.MAX_VALUE,'1.8e+308');
for(const value of [Infinity,NaN]){string(16,'%g');view.setFloat64(256,value,true);assert.throws(()=>vsprintfBytes(view,1024,16,256),/non-finite/);}
console.log('general floats: double varargs, legacy exponent width, precision, rounding, signs and guards PASS');
