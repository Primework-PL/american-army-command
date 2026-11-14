// Game key bindings in the launcher (keybinds.mjs, owner 15 Nov 2026)
import assert from 'node:assert/strict';
import {rebind,effective,keysFor,pruneToIni,parseInput,KB_DEFAULTS,KB_ACTIONS,kbLabel} from './launcher/keybinds.mjs';
const ini='[Engine.Input]\r\nW=MoveForward\r\nE=LeanRight\r\nQ=LeanLeft\r\nR=Reload\r\n\r\n[Engine.Console]\r\nX=1\r\n';
assert.deepEqual(parseInput(ini),{W:'MoveForward',E:'LeanRight',Q:'LeanLeft',R:'Reload'});assert.equal(parseInput('[Other]\nA=1'),null);
// one key per action: the old key is cleared, the new key's old command loses it
let o=rebind(ini,{},'LeanRight','R');assert.deepEqual(o,{E:'',R:'LeanRight'});
assert.deepEqual(keysFor(effective(ini,o),'LeanRight'),['R']);assert.deepEqual(keysFor(effective(ini,o),'Reload'),[]);
// no file: the 2.8.5 defaults count
assert.deepEqual(keysFor(effective('',{}),'Fire'),['LeftMouse']);assert.equal(KB_DEFAULTS.P,'ESSObjectiveReport');
// a binding changed in the game since wins (the launcher's override for that key is dropped)
assert.deepEqual(pruneToIni('[Engine.Input]\nE=\nR=Reload\n',o),{E:''});assert.deepEqual(pruneToIni('',o),o);
// every action is a plain command, labels for engine names
assert.ok(KB_ACTIONS.every(a=>/^\w+$/.test(a[0])&&a[1]&&a[2]));assert.equal(kbLabel('UnknownC1'),'Mouse 4');assert.equal(kbLabel('LeftMouse'),'Mouse 1');
console.log('PASS key bindings: parse, one key per action, defaults, game changes win, labels');
