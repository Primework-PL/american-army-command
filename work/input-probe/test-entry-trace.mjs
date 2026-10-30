import assert from 'node:assert/strict';
import {createEntryTrace} from './entry-trace.mjs';
const trace=createEntryTrace(), reference=[];
assert.deepEqual(trace.snapshot(),[]);
for(let i=0;i<10000;i++) {
  const address=(0xf0000000+i)>>>0;
  trace.record(address);reference.push(address);if(reference.length>32)reference.shift();
  assert.deepEqual(trace.snapshot(),reference);
}
const copy=trace.snapshot();copy.fill(0);
assert.deepEqual(trace.snapshot(),reference);
console.log('Entry trace ordering, wrapping and snapshot isolation PASS');
