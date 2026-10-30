// Legacy MSVCR71 swprintf(dst, format, ...): no size argument.
// Observed Engine log bridge uses %hs. Other conversions stay explicit errors.
export function swprintfStrings(view,destination,formatPointer,va) {
  const check=(p,n)=>{if(!Number.isInteger(p)||p<=0||p+n>view.byteLength)throw new RangeError('swprintf bounds');};
  const read=(p,step)=>{
    if(!p)return '(null)';let s='';
    for(let i=0;i<65536;i++){
      check(p+i*step,step);const c=step===2?view.getUint16(p+i*2,true):view.getUint8(p+i);
      if(!c)return s;
      if(step===1&&c>127)throw new Error('swprintf narrow codepage unsupported');
      s+=String.fromCharCode(c);
    }
    throw new RangeError('swprintf unterminated string');
  };
  check(formatPointer,2);const format=read(formatPointer,2);let text='';
  for(let i=0;i<format.length;){
    if(format[i]!=='%'){text+=format[i++];continue;}
    if(format[i+1]==='%'){text+='%';i+=2;continue;}
    const match=/^%([hl])?s/.exec(format.slice(i));
    if(!match)throw new Error('Unsupported swprintf conversion: '+format.slice(i,i+24));
    check(va,4);const p=view.getUint32(va,true);va+=4;
    text+=read(p,match[1]==='h'?1:2);i+=match[0].length;
    if(text.length>=65536)throw new RangeError('swprintf output limit');
  }
  check(destination,(text.length+1)*2);
  for(let i=0;i<text.length;i++)view.setUint16(destination+i*2,text.charCodeAt(i),true);
  view.setUint16(destination+text.length*2,0,true);
  return text.length;
}
