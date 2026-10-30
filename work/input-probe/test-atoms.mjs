import assert from 'node:assert/strict';import {createAtomTable} from './atoms.mjs';
const a=createAtomTable(),b=createAtomTable();let x=a.add('UnrealViewport');assert.equal(x.atom,0xc000);assert.equal(a.add('UNREALVIEWPORT').atom,x.atom);assert.equal(a.entries.get(x.atom).references,2);assert.equal(a.entries.get(x.atom).name,'UnrealViewport');assert.equal(a.add('OtherWindow').atom,0xc001);assert.equal(b.add('OtherWindow').atom,0xc000);
assert.equal(a.add('#1234').atom,1234);assert.equal(a.add(1234).atom,1234);assert.equal(a.entries.size,2);
for(const v of [0,0xc000,'#0','#49152','', 'a'.repeat(256)])assert.equal(a.add(v).error,87);
assert.throws(()=>a.add('żółć'),/not implemented/);
console.log('PASS: case-insensitive reference counts, preserved name, integer atoms, invalid values, isolated sessions and rejected unsupported casing');
