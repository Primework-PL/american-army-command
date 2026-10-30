// Bounded subset of MSVCR71 wide printf used by startup diagnostics.
export function formatWide(format, va, view, wide, ansi){
 const u32=()=>{const x=view.getUint32(va,true);va+=4;return x;};
 return format.replace(/%([-+ #0]*)(\d+)?(?:\.(\d+))?(h|l|I64)?([%diuxXpscfgeE])/g,(token,flags,width,precision,length,type)=>{
  if(type==='%')return '%';let value='',negative=false;
  if('diuxXp'.includes(type)){
   if(length==='I64')throw new Error('Unsupported printf I64');const n=u32();let x='di'.includes(type)?n|0:n;
   if('di'.includes(type)&&x<0){negative=true;x=-x;}
   value=x.toString('xXp'.includes(type)?16:10);if(type==='X')value=value.toUpperCase();
   if(precision!==undefined)value=value.padStart(Number(precision),'0');
   if(negative)value='-'+value;else if('di'.includes(type)&&flags.includes('+'))value='+'+value;
  }else if(type==='s'){const p=u32();value=p?(length==='h'?ansi(p):wide(p)):'(null)';if(precision!==undefined)value=value.slice(0,Number(precision));}
  else if(type==='c')value=String.fromCharCode(u32()&65535);
  else{const n=view.getFloat64(va,true);va+=8;const digits=precision===undefined?6:Number(precision);if(digits>20)throw new Error('Printf precision limit');value=type==='f'?n.toFixed(digits):type==='g'?n.toPrecision(Math.max(1,digits)):n.toExponential(digits);}
  const w=Number(width||0);if(w>8192)throw new Error('Printf width limit');
  if(flags.includes('-'))value=value.padEnd(w,' ');else if(flags.includes('0')&&precision===undefined&&'diuxX'.includes(type)){const sign=/^[+-]/.test(value)?value[0]:'';value=sign+value.slice(sign.length).padStart(w-sign.length,'0');}else value=value.padStart(w,' ');
  return value;
 });
}
