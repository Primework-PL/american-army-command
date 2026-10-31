// Read-only virtual directory searches. No host filesystem access or short-name aliases.
export function createFileSearch({manifest,directories,root,resolveDirectory,writeData}){
 const handles=new Map();let nextHandle=0x9000;
 const emit=(handle,state)=>{const item=state.items[state.index++];writeData(item);return {value:handle,error:0,item};};
 return {
  handles,
  first(pattern){
   const parts=pattern.replaceAll('\\','/').split('/'),mask=parts.pop(),directory=resolveDirectory(parts.join('/')||'.');
   if(!mask||! /^(?:\*|\*\.\*|\*\.[A-Za-z0-9_]+|[^*?]+\.\*|[^*?]+)$/.test(mask)||mask.endsWith('.'))throw new Error('Unsupported search mask: '+mask);
   if(!directory)return {value:0xffffffff,error:3,matches:0};
   const normalized=directory.replaceAll('\\','/'),prefix=normalized===root.replaceAll('\\','/')?'':normalized.slice(root.length+1)+'/';
   const escaped=(mask==='*.*'?'*':mask).split('*').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');
   // A literal stem followed by .* also matches the extensionless stem.
   const stemMask=mask.endsWith('.*')&&!mask.slice(0,-2).includes('*');
   const source=stemMask?mask.slice(0,-2).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\..*)?':escaped;
   const rx=new RegExp('^'+source+'$','i');const items=[];
   for(const [path,size] of Object.entries(manifest)){
    if(!path.toLowerCase().startsWith(prefix.toLowerCase()))continue;
    const name=path.slice(prefix.length);if(!name.includes('/')&&rx.test(name))items.push({name,size,directory:false});
   }
   for(const path of directories){const value=path.replaceAll('\\','/');if(!value.toLowerCase().startsWith((normalized+'/').toLowerCase()))continue;const name=value.slice(normalized.length+1);if(!name.includes('/')&&rx.test(name))items.push({name,size:0,directory:true});}
   if(!items.length)return {value:0xffffffff,error:2,matches:0};
   const handle=nextHandle++,state={items,index:0};handles.set(handle,state);return {...emit(handle,state),matches:items.length};
  },
  next(handle){const state=handles.get(handle);if(!state)return {value:0,error:6};if(state.index===state.items.length)return {value:0,error:18};return {...emit(1,state)};},
  close(handle){return handles.delete(handle)?{value:1,error:0}:{value:0,error:6};}
 };
}
export function writeFindData(view,p,item){
 if(item.name.length>=260||!Number.isSafeInteger(item.size)||item.size<0)throw new Error('Find data exceeds supported bounds');
 new Uint8Array(view.buffer,p,592).fill(0);view.setUint32(p,item.directory?0x10:0x20,true);
 view.setUint32(p+28,Math.floor(item.size/4294967296),true);view.setUint32(p+32,item.size>>>0,true);
 for(let i=0;i<item.name.length;i++)view.setUint16(p+44+i*2,item.name.charCodeAt(i),true);
}
