// Bounded wide-character classification for the original CRT imports. Unicode White_Space property per Unicode 4.1 (the XP-era table).
const SPACES=new Set([0x09,0x0a,0x0b,0x0c,0x0d,0x20,0x85,0xa0,0x1680,0x180e,0x2028,0x2029,0x202f,0x205f,0x3000]);
export function iswspace(code){code&=0xffff;return SPACES.has(code)||(code>=0x2000&&code<=0x200a)?8:0;}
export function wcsupr(view,pointer){
 if(!Number.isInteger(pointer)||pointer<=0||pointer+2>view.byteLength)throw new Error('wcsupr pointer out of bounds');
 for(let p=pointer;;p+=2){
  if(p+2>view.byteLength)throw new Error('wcsupr string unterminated');
  const code=view.getUint16(p,true);if(!code)return pointer;
  const upper=String.fromCharCode(code).toUpperCase();
  if(upper.length===1&&upper.charCodeAt(0)<=0xffff)view.setUint16(p,upper.charCodeAt(0),true);
 }
}
