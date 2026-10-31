import assert from 'node:assert/strict';import {iswspace,wcsupr} from './wide-ctype.mjs';
for(const c of [0x20,0x09,0x0d,0x85,0xa0,0x2003,0x3000])assert.equal(iswspace(c),8,'space '+c);
for(const c of [0x41,0x30,0x00,0x200b,0xfeff,0x2010,0x10041])assert.equal(iswspace(c),0,'non-space '+c);
assert.equal(iswspace(0x10041&0xffff),0);
const view=new DataView(new ArrayBuffer(64));const write=(p,s)=>{for(let i=0;i<=s.length;i++)view.setUint16(p+2*i,i<s.length?s.charCodeAt(i):0,true);};const read=p=>{let s='';for(;view.getUint16(p,true);p+=2)s+=String.fromCharCode(view.getUint16(p,true));return s;};
write(4,'Bridge ąß1ÿ');assert.equal(wcsupr(view,4),4);assert.equal(read(4),'BRIDGE ĄSS1Ÿ'.replace('SS','ß'));
write(4,'');assert.equal(wcsupr(view,4),4);assert.equal(read(4),'');
assert.throws(()=>wcsupr(view,0),/out of bounds/);view.setUint16(62,65,true);assert.throws(()=>wcsupr(view,62),/unterminated/);
console.log('PASS wide ctype: Unicode white space set, non-spaces, in-place uppercase incl. Latin-1, sharp s unchanged, bounds and termination');
