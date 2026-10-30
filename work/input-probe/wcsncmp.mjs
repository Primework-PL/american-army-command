// Windows wchar_t is an unsigned 16-bit code unit, not a Unicode code point.
export function wcsncmp16(view,left,right,count){
 if(!Number.isInteger(count)||count<0||count>0xffffffff)throw Error('WCSNCMP_COUNT');
 for(let i=0;i<count;i++){
  const a=left+i*2,b=right+i*2;
  if(!left||!right||a<0||b<0||a+2>view.byteLength||b+2>view.byteLength)throw Error('WCSNCMP_BOUNDS');
  const x=view.getUint16(a,true),y=view.getUint16(b,true);
  if(x!==y)return x-y;
  if(x===0)return 0;
 }
 return 0;
}
