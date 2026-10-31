import assert from 'node:assert/strict';
import {createInputSource} from './direct-input.mjs';
import {createKeyState} from './key-state.mjs';
const s=createInputSource(),k=createKeyState(s);
assert.equal(k.get(87),0);assert.equal(s.key('KeyW',true),false);s.focus(true);s.key('KeyW',true);assert.equal(k.get(87),-32768);assert.equal(k.get(87),-32768);s.key('KeyW',false);assert.equal(k.get(87),0);
s.key('ShiftLeft',true);s.key('ShiftRight',true);s.key('ShiftLeft',false);assert.equal(k.get(16),-32768);assert.equal(k.get(160),0);assert.equal(k.get(161),-32768);
s.key('CapsLock',true);s.key('CapsLock',true);assert.equal(k.get(20),-32767);s.key('CapsLock',false);assert.equal(k.get(20),1);s.key('CapsLock',true);s.key('CapsLock',false);assert.equal(k.get(20),0);
s.button(2,true);assert.equal(k.get(2),-32768);assert.equal(k.get(4),0);s.button(1,true);assert.equal(k.get(4),-32768);
s.focus(false);assert.equal(k.get(16),0);assert.equal(k.get(2),0);assert.equal(k.get(-1),0);assert.equal(k.get(256),0);assert.equal(k.get(0),0);k.dispose();console.log('PASS key state: press/release, repeat, modifiers, toggles, mouse mapping, focus loss and invalid keys');

const t=createInputSource();t.focus(true);const v=createKeyState(t);const bytes=new Uint8Array(256);bytes[87]=128;bytes[20]=1;v.set(bytes);bytes[87]=0;assert.equal(v.get(87),-32768);assert.equal(v.get(20),1);assert.equal(t.keys[17],0);t.key('KeyW',true);t.key('KeyW',false);assert.equal(v.get(87),0);t.key('CapsLock',true);assert.equal(v.get(20),-32768);t.key('CapsLock',false);assert.equal(v.get(20),0);bytes[87]=128;v.set(bytes);t.focus(false);assert.equal(v.get(87),0);assert.equal(v.get(20),1);assert.throws(()=>v.set(new Uint8Array(255)));v.dispose();console.log('PASS setting virtual keyboard state: copied bytes, DirectInput isolation, subsequent events, toggles, focus loss and bounds');
