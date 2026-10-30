// Isolated per game session; never touches the host OS global atom table.
export function createAtomTable(){
 const entries=new Map(),byName=new Map();
 return {entries,
  find(value){
   if(typeof value==='number'||/^#\d+$/.test(value)){
    const atom=typeof value==='number'?value:Number(value.slice(1));
    return Number.isInteger(atom)&&atom>0&&atom<0xc000?{atom,error:0}:{atom:0,error:87};
   }
   if(!value||value.length>255)return {atom:0,error:87};
   if(/[^\x00-\x7f]/.test(value))throw new Error('Non-ASCII atom casing not implemented');
   const atom=byName.get(value.toLowerCase())||0;return {atom,error:atom?0:2};
  },
  name(atom){if(!Number.isInteger(atom)||atom<=0||atom>0xffff)return null;return atom<0xc000?'#'+atom:entries.get(atom)?.name??null;},
  add(value){
   if(typeof value==='number'||/^#\d+$/.test(value)){
    const atom=typeof value==='number'?value:Number(value.slice(1));
    return Number.isInteger(atom)&&atom>0&&atom<0xc000?{atom,error:0}:{atom:0,error:87};
   }
   if(!value||value.length>255)return {atom:0,error:87};
   if(/[^\x00-\x7f]/.test(value))throw new Error('Non-ASCII atom casing not implemented');
   const key=value.toLowerCase(),existing=byName.get(key);
   if(existing){entries.get(existing).references++;return {atom:existing,error:0};}
   let atom=0xc000;while(entries.has(atom)&&atom<=0xffff)atom++;
   if(atom>0xffff)return {atom:0,error:8};
   entries.set(atom,{name:value,references:1});byName.set(key,atom);return {atom,error:0};
  }
 };
}

// Bounded ASCII GetAtomNameA; truncation is explicitly unsupported.
export function getAtomNameAscii(table,view,atom,destination,capacity){
 if(!Number.isInteger(capacity)||capacity<=0||!Number.isInteger(destination)||destination<0||destination+capacity>view.byteLength)throw Error('Atom name buffer bounds');
 const name=table.name(atom);if(name===null)return {value:0,error:6};
 if(capacity<=name.length)throw Error('Atom name truncation unsupported');
 for(let n=0;n<=name.length;n++)view.setUint8(destination+n,n===name.length?0:name.charCodeAt(n));
 return {value:name.length,error:0};
}
