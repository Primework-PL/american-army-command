import assert from 'node:assert/strict';
import {sleepGuest} from './guest-sleep.mjs';
const start=performance.now();sleepGuest(25);assert.ok(performance.now()-start>=24);
sleepGuest(0);
for(const value of [-1,0xffffffff,30001,NaN,0.5])assert.throws(()=>sleepGuest(value),/DURATION_UNSUPPORTED/);
const original=Atomics.wait;
try{Atomics.wait=()=>{throw new TypeError('not allowed on this thread');};assert.throws(()=>sleepGuest(1),/REQUIRES_WORKER/);}finally{Atomics.wait=original;}
console.log('PASS guest Sleep: actual elapsed time, zero duration, bounds and unavailable-worker failure');
