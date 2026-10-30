// C strncmp compares unsigned bytes, stopping at count, a mismatch or NUL.
export function strncmp(view,left,right,count){
 if(![left,right,count].every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))throw new Error('STRNCMP_INVALID_ARGUMENT');
 for(let i=0;i<count;i++){
  if(left===0||right===0||left+i>=view.byteLength||right+i>=view.byteLength)throw new Error('STRNCMP_BOUNDS');
  const a=view.getUint8(left+i),b=view.getUint8(right+i);
  if(a!==b)return a-b;
  if(a===0)return 0;
 }
 return 0;
}
