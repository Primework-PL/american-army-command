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
