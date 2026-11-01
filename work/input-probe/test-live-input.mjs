import assert from 'node:assert/strict';import {KEYS,keyLParam,MOUSE} from './live-input.mjs';
assert.deepEqual(KEYS.KeyW,[0x57,0x11]);assert.deepEqual(KEYS.KeyA,[0x41,0x1e]);assert.deepEqual(KEYS.Digit1,[0x31,0x02]);assert.deepEqual(KEYS.Digit0,[0x30,0x0b]);assert.deepEqual(KEYS.Enter,[0x0d,0x1c]);assert.deepEqual(KEYS.Escape,[0x1b,0x01]);assert.deepEqual(KEYS.F1,[0x70,0x3b]);assert.deepEqual(KEYS.F12,[0x7b,0x58]);
assert.equal(keyLParam(0x1c,true),0x001c0001);assert.equal(keyLParam(0x1c,false),0xc01c0001);assert.equal(keyLParam(0x11,true,true),0x40110001);assert.equal(MOUSE[0].down,0x201);assert.equal(MOUSE[2].up,0x205);
console.log('PASS live input: browser key codes to virtual keys and scan codes, key message lParam, mouse button messages');
