// Bounded ASCII subset only. Non-ASCII stops explicitly until the guest locale
// and MSVCR71 code-page behavior are established; never silently encode UTF-8.
export function wcstombsAscii(view,dst,src,count){
 const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
 if(!uint(dst)||!uint(src)||!uint(count)||src===0)throw new Error('WCSTOMBS_INVALID_ARGUMENT');
 const query=dst===0,bytes=[];let n=0;
 while(query||n<count){
  const p=src+n*2;if(p+2>view.byteLength)throw new Error('WCSTOMBS_SOURCE_BOUNDS');
  const ch=view.getUint16(p,true);
  if(ch>127)throw new Error('WCSTOMBS_NON_ASCII_LOCALE_UNSUPPORTED');
  if(ch===0){if(!query)bytes.push(0);break;}
  if(!query)bytes.push(ch);n++;
 }
 if(!query){
  if(dst+bytes.length>view.byteLength)throw new Error('WCSTOMBS_DESTINATION_BOUNDS');
  for(let i=0;i<bytes.length;i++)view.setUint8(dst+i,bytes[i]);
 }
 return {value:n,bytesWritten:bytes.length,terminated:!query&&bytes.at(-1)===0,sizeQuery:query};
}
