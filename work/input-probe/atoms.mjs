// Isolated per game session; never touches the host OS global atom table.
export function createAtomTable(){
 const entries=new Map(),byName=new Map();
 return {entries,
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
