#!/bin/sh
# Fails unless the exe holds exactly one RT_MANIFEST resource (Windows XP refuses an exe with two: "The parameter is
# incorrect") and that manifest has no asm.v3 trustInfo (XP's loader wants asm.v2 there).
node -e '
const b=require("fs").readFileSync(process.argv[1]);const pe=b.readUInt32LE(0x3c),nsec=b.readUInt16LE(pe+6),osz=b.readUInt16LE(pe+20),opt=pe+24;
let rs;for(let i=0;i<nsec;i++){const o=opt+osz+40*i;if(b.slice(o,o+8).toString().replace(/\0.*$/,"")===".rsrc")rs={va:b.readUInt32LE(o+12),raw:b.readUInt32LE(o+20)};}
const rva=b.readUInt32LE(opt+96+16),off=r=>r-rs.va+rs.raw;
const dir=o=>{const n=b.readUInt16LE(o+12)+b.readUInt16LE(o+14);return [...Array(n)].map((_,i)=>({id:b.readUInt32LE(o+16+i*8),to:b.readUInt32LE(o+20+i*8)}));};
const found=[];for(const t of dir(off(rva)))if((t.id&0x7fffffff)===24)for(const n of dir(off(rva+(t.to&0x7fffffff))))for(const l of dir(off(rva+(n.to&0x7fffffff)))){const de=off(rva+l.to);found.push(b.slice(off(b.readUInt32LE(de)),off(b.readUInt32LE(de))+b.readUInt32LE(de+4)).toString());}
if(found.length!==1){console.log("NOT XP-SAFE: "+found.length+" manifests");process.exit(1);}
if(/<trustInfo[^>]*asm\.v3/.test(found[0])){console.log("NOT XP-SAFE: trustInfo in asm.v3");process.exit(1);}
console.log("XP manifest check OK (one manifest, trustInfo asm.v2)");' "$1"
