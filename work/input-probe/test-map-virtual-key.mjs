// MapVirtualKey on the guest key-state adapter (US layout).
import assert from 'node:assert';import {createKeyState} from './key-state.mjs';
const source={generation:0,keys:new Uint8Array(256),buttons:[0,0,0,0,0],subscribe:()=>()=>{}};
const k=createKeyState(source);
assert.equal(k.mapVirtualKey(0x41,0),30);assert.equal(k.mapVirtualKey(30,1),0x41);assert.equal(k.mapVirtualKey(0x41,2),0x41);
assert.equal(k.mapVirtualKey(0x20,0),57);assert.equal(k.mapVirtualKey(0x31,2),0x31);assert.equal(k.mapVirtualKey(0xbd,2),'-'.charCodeAt(0));
assert.equal(k.mapVirtualKey(12,1),0xbd);assert.equal(k.mapVirtualKey(54,3),0xa1);assert.equal(k.mapVirtualKey(42,3),0xa0);assert.equal(k.mapVirtualKey(0xff,0),0);
console.log('PASS MapVirtualKey: VK<->scan, VK->char, left/right shift, OEM punctuation, unknown keys');
