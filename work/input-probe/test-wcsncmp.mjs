import assert from 'node:assert/strict';
import {wcsncmp16} from './wcsncmp.mjs';
const v=new DataView(new ArrayBuffer(96));
function put(p,units){for(let i=0;i<units.length;i++)v.setUint16(p+2*i,units[i],true);}
put(8,[65,66,0]);put(32,[65,67,0]);assert.equal(wcsncmp16(v,8,32,1),0);assert.ok(wcsncmp16(v,8,32,2)<0);assert.ok(wcsncmp16(v,32,8,2)>0);
assert.equal(wcsncmp16(v,8,8,0xffffffff),0);assert.equal(wcsncmp16(v,0,0,0),0);
put(8,[0,90]);put(32,[65,0]);assert.ok(wcsncmp16(v,8,32,2)<0);
put(8,[0xd800,0]);put(32,[0xe000,0]);assert.ok(wcsncmp16(v,8,32,1)<0);
put(8,[0xffff]);put(32,[0x7fff]);assert.ok(wcsncmp16(v,8,32,1)>0);
put(94,[65]);assert.equal(wcsncmp16(v,94,94,1),0);assert.throws(()=>wcsncmp16(v,94,94,2),/BOUNDS/);assert.throws(()=>wcsncmp16(v,0,8,1),/BOUNDS/);assert.throws(()=>wcsncmp16(v,8,32,-1),/COUNT/);
console.log('PASS wcsncmp: count, NUL, unsigned UTF-16 order, no read at zero count, memory bounds');
