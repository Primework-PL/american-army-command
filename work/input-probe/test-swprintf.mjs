import assert from 'node:assert/strict';
import {swprintfStrings} from './swprintf.mjs';
const b=new Uint8Array(2048).fill(0xa5),v=new DataView(b.buffer);
const wide=(p,s)=>{[...s+'\0'].forEach((c,i)=>v.setUint16(p+2*i,c.charCodeAt(0),true));};
const narrow=(p,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),p);
narrow(256,'Autodetecting CPU for SSE');wide(384,'Żółć');
wide(16,'%hs|%ls|%%|%s');v.setUint32(512,256,true);v.setUint32(516,384,true);v.setUint32(520,0,true);
const expected='Autodetecting CPU for SSE|Żółć|%|(null)';
assert.equal(swprintfStrings(v,1024,16,512),expected.length);
assert.deepEqual(Array.from({length:expected.length+1},(_,i)=>v.getUint16(1024+i*2,true)),[...expected].map(c=>c.charCodeAt(0)).concat(0));
assert.equal(b[1023],0xa5);assert.equal(b[1024+(expected.length+1)*2],0xa5);
for(const format of ['%n','%d','%f','%']){wide(16,format);const before=b.slice(1024);assert.throws(()=>swprintfStrings(v,1024,16,512));assert.deepEqual(b.slice(1024),before);}
wide(16,'%hs');b[256]=255;assert.throws(()=>swprintfStrings(v,1024,16,512),/codepage/);
wide(16,'abcd');assert.throws(()=>swprintfStrings(v,2042,16,512),RangeError);
assert.throws(()=>swprintfStrings(v,1024,0,512),RangeError);
console.log('Legacy swprintf narrow/wide strings, UTF-16, guards and unsupported conversions PASS');
