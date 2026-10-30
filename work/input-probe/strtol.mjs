// Signed 32-bit long, ASCII C locale. Overflow is explicit until errno exists.
export function strtol32(view,src,endptr,base){
 if(!Number.isInteger(src)||src<=0||src>=view.byteLength||!Number.isInteger(endptr)||endptr<0||endptr&&endptr+4>view.byteLength||!Number.isInteger(base)||base!==0&&(base<2||base>36))throw Error('STRTOL_INVALID_ARGUMENT');
 let s='',p=src;for(;p<view.byteLength;p++){const c=view.getUint8(p);if(!c)break;if(c>127)throw Error('STRTOL_NON_ASCII');s+=String.fromCharCode(c);if(s.length>65536)throw Error('STRTOL_SCAN_LIMIT');}if(p===view.byteLength)throw Error('STRTOL_UNTERMINATED');
 let i=s.match(/^[\t\n\v\f\r ]*/)[0].length,sign=1n;if(s[i]==='-'||s[i]==='+'){if(s[i]==='-')sign=-1n;i++;}
 const digit=c=>c?parseInt(c,36):NaN;
 if((base===0||base===16)&&s.slice(i,i+2).toLowerCase()==='0x'&&digit(s[i+2])<16){base=16;i+=2;}else if(base===0)base=s[i]==='0'?8:10;
 const start=i;let n=0n;while(i<s.length){const d=digit(s[i]);if(!Number.isFinite(d)||d>=base)break;n=n*BigInt(base)+BigInt(d);i++;}
 n*=sign;if(n< -2147483648n||n>2147483647n)throw Error('STRTOL_RANGE_UNSUPPORTED');const end=src+(i>start?i:0);if(endptr)view.setUint32(endptr,end,true);return {value:Number(n),end,consumed:end-src};
}
