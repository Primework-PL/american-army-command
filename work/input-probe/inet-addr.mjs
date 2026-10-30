// Winsock inet_addr, XP semantics, returned as an x86 little-endian DWORD.
// https://learn.microsoft.com/en-us/windows/win32/api/winsock/nf-winsock-inet_addr
export function inetAddrXP(view,pointer){
 if(!pointer)return 0xffffffff;
 let text='';
 for(let i=0;;i++){
  if(pointer+i>=view.byteLength||i>=65536)throw Error('INET_ADDR_STRING_BOUNDS');
  const c=view.getUint8(pointer+i);if(!c)break;text+=String.fromCharCode(c);
 }
 if(text===''||text===' ')return 0;
 const parts=text.split('.');if(parts.length>4)return 0xffffffff;
 const values=[];
 for(const part of parts){
  let base=10,digits=part;
  if(/^0[xX]/.test(part)){base=16;digits=part.slice(2);}
  else if(part.startsWith('0'))base=8;
  if(!digits||!(base===16?/^[0-9a-fA-F]+$/:base===8?/^[0-7]+$/:/^[0-9]+$/).test(digits))return 0xffffffff;
  let n=0;for(const c of digits){n=n*base+parseInt(c,base);if(n>0xffffffff)return 0xffffffff;}
  values.push(n);
 }
 const last=values.pop(),limit=2**(8*(4-values.length));
 if(last>=limit||values.some(v=>v>255))return 0xffffffff;
 let address=last;for(let i=0;i<values.length;i++)address+=values[i]*2**(24-8*i);
 return ((address>>>24)|((address>>>8)&0xff00)|((address<<8)&0xff0000)|(address<<24))>>>0;
}
