// MapVirtualKey on the guest key-state adapter (US layout).
import assert from 'node:assert';import {createKeyState} from './key-state.mjs';
const source={generation:0,keys:new Uint8Array(256),buttons:[0,0,0,0,0],subscribe:()=>()=>{}};
const k=createKeyState(source);
assert.equal(k.mapVirtualKey(0x41,0),30);assert.equal(k.mapVirtualKey(30,1),0x41);assert.equal(k.mapVirtualKey(0x41,2),0x41);
assert.equal(k.mapVirtualKey(0x20,0),57);assert.equal(k.mapVirtualKey(0x31,2),0x31);assert.equal(k.mapVirtualKey(0xbd,2),'-'.charCodeAt(0));
assert.equal(k.mapVirtualKey(12,1),0xbd);assert.equal(k.mapVirtualKey(54,3),0xa1);assert.equal(k.mapVirtualKey(42,3),0xa0);assert.equal(k.mapVirtualKey(0xff,0),0);
const lp=(scan,ext=0)=>((scan<<16)|(ext<<24))>>>0;
assert.equal(k.keyName(lp(30)),'A');assert.equal(k.keyName(lp(1)),'Esc');assert.equal(k.keyName(lp(57)),'Space');assert.equal(k.keyName(lp(59)),'F1');
assert.equal(k.keyName(lp(72)),'Num 8');assert.equal(k.keyName(lp(72,1)),'Up');assert.equal(k.keyName(lp(29,1)),'Right Ctrl');assert.equal(k.keyName(lp(2)),'1');
console.log('PASS GetKeyNameText: letters, Esc, Space, F keys, numpad vs extended arrows, right Ctrl');
console.log('PASS MapVirtualKey: VK<->scan, VK->char, left/right shift, OEM punctuation, unknown keys');
