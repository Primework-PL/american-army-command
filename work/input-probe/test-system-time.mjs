import assert from 'node:assert/strict';
import {writeLocalSystemTime} from './system-time.mjs';
const oldTZ=process.env.TZ;
try {
  const b=new Uint8Array(32).fill(0xa5), v=new DataView(b.buffer);
  const read=()=>Array.from({length:8},(_,i)=>v.getUint16(8+i*2,true));
  process.env.TZ='UTC';
  writeLocalSystemTime(v,8,Date.parse('2024-02-29T23:59:58.123Z'));
  assert.deepEqual(read(),[2024,2,4,29,23,59,58,123]);
  assert.deepEqual([...b.slice(0,8)],Array(8).fill(0xa5));
  assert.deepEqual([...b.slice(24)],Array(8).fill(0xa5));
  process.env.TZ='America/New_York';
  writeLocalSystemTime(v,8,Date.parse('2024-03-10T06:59:59.999Z'));
  assert.deepEqual(read(),[2024,3,0,10,1,59,59,999]);
  writeLocalSystemTime(v,8,Date.parse('2024-03-10T07:00:00.000Z'));
  assert.deepEqual(read(),[2024,3,0,10,3,0,0,0]);
  writeLocalSystemTime(v,8,0);
  assert.deepEqual(read(),[1969,12,3,31,19,0,0,0]);
  const before=b.slice();
  for (const [p,t] of [[0,0],[-1,0],[17,0],[8,NaN],[8,Infinity],[8,1e20]])
    assert.throws(()=>writeLocalSystemTime(v,p,t),RangeError);
  assert.deepEqual(b,before);
  console.log('SYSTEMTIME local timezone, DST, leap day, guards and invalid clocks PASS');
} finally { if(oldTZ===undefined)delete process.env.TZ;else process.env.TZ=oldTZ; }
