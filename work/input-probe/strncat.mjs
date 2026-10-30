// count limits appended source bytes, not total destination capacity.
export function strncat(view,dst,src,count){
 if(![dst,src,count].every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)||!dst||!src)throw new Error('STRNCAT_INVALID_ARGUMENT');
 let end=dst;while(end<view.byteLength&&view.getUint8(end)!==0)end++;
 if(end>=view.byteLength)throw new Error('STRNCAT_DESTINATION_BOUNDS');
 const bytes=[];for(let i=0;i<count;i++){if(src+i>=view.byteLength)throw new Error('STRNCAT_SOURCE_BOUNDS');const c=view.getUint8(src+i);if(!c)break;bytes.push(c);}
 if(end+bytes.length>=view.byteLength)throw new Error('STRNCAT_DESTINATION_BOUNDS');
 for(let i=0;i<bytes.length;i++)view.setUint8(end+i,bytes[i]);view.setUint8(end+bytes.length,0);return dst;
}
