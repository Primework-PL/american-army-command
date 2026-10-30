// Bounded MSVCR71 narrow printf subset; unsupported conversions fail explicitly.
export function vsprintfBytes(view, destination, formatPointer, argumentsPointer) {
  const limit=65536;
  const check=(p,n)=>{if(!Number.isInteger(p)||p<=0||p+n>view.byteLength)throw new RangeError('vsprintf memory bounds');};
  const string=(p,max=limit)=>{
    if(!p)return '(null)'.slice(0,max);
    let s='';for(let i=0;i<max;i++){check(p+i,1);const c=view.getUint8(p+i);if(!c)return s;s+=String.fromCharCode(c);}
    if(max===limit)throw new RangeError('vsprintf unterminated string');return s;
  };
  check(formatPointer,1);const format=string(formatPointer);
  let va=argumentsPointer, output='';
  const u32=()=>{check(va,4);const n=view.getUint32(va,true);va+=4;return n;};
  for(let i=0;i<format.length;){
    if(format[i]!=='%'){output+=format[i++];continue;}
    if(format[i+1]==='%'){output+='%';i+=2;continue;}
    const match=/^%([-+ #0]*)(\d+)?(?:\.(\d*))?(h|l)?([scdiuxXopgG])/.exec(format.slice(i));
    if(!match)throw new Error('Unsupported vsprintf conversion: '+format.slice(i,i+24));
    const [,flags,width,precision,length,type]=match;i+=match[0].length;
    const w=Number(width||0),p=precision===undefined?undefined:Number(precision||0);
    if(w>8192||p>8192)throw new RangeError('vsprintf width/precision limit');
    let value='',sign='',prefix='';
    if(type==='g'||type==='G'){
      if(length&&length!=='l')throw new Error('Unsupported general-float length');
      const digits=p===undefined?6:Math.max(1,p);
      if(digits>17)throw new RangeError('General-float precision limit');
      check(va,8);const n=view.getFloat64(va,true);va+=8;
      if(!Number.isFinite(n))throw new Error('Unsupported legacy non-finite float');
      if(n<0||Object.is(n,-0))sign='-';else if(flags.includes('+'))sign='+';else if(flags.includes(' '))sign=' ';
      const [mantissa,exponentText]=Math.abs(n).toExponential(digits-1).split('e');
      const exponent=Number(exponentText),raw=mantissa.replace('.','');
      if(exponent < -4 || exponent >= digits){
        let fraction=raw.slice(1);if(!flags.includes('#'))fraction=fraction.replace(/0+$/,'');
        value=raw[0]+(fraction||flags.includes('#')?'.'+fraction:'')+(type==='G'?'E':'e')+(exponent<0?'-':'+')+String(Math.abs(exponent)).padStart(3,'0');
      }else{
        const point=exponent+1;
        value=point<=0?'0.'+'0'.repeat(-point)+raw:point>=raw.length?raw+'0'.repeat(point-raw.length):raw.slice(0,point)+'.'+raw.slice(point);
        if(!flags.includes('#')&&value.includes('.'))value=value.replace(/0+$/,'').replace(/\.$/,'');
        if(flags.includes('#')&&!value.includes('.'))value+='.';
      }
    }else if(type==='s'){
      if(length==='l')throw new Error('Unsupported vsprintf wide string');
      value=string(u32(),p??limit);
    }else if(type==='c'){
      if(length==='l')throw new Error('Unsupported vsprintf wide character');
      value=String.fromCharCode(u32()&255);
    }else{
      let n=u32();const signed=type==='d'||type==='i';
      if(length==='h')n=signed?(n<<16)>>16:n&65535;else if(signed)n|=0;
      if(signed){if(n<0){sign='-';n=-n;}else if(flags.includes('+'))sign='+';else if(flags.includes(' '))sign=' ';}
      const radix=type==='o'?8:'xXp'.includes(type)?16:10;
      value=p===0&&n===0?'':n.toString(radix);
      if(type==='X'||type==='p')value=value.toUpperCase();
      if(type==='p')value=value.padStart(8,'0');else if(p!==undefined)value=value.padStart(p,'0');
      if(flags.includes('#')){if(type==='o'&&!value.startsWith('0'))prefix='0';if(n!==0&&'xX'.includes(type))prefix=type==='x'?'0x':'0X';}
    }
    const head=sign+prefix;
    if(flags.includes('0')&&!flags.includes('-')&&(p===undefined&&'diuxXop'.includes(type)||'gG'.includes(type)))value=head+value.padStart(Math.max(0,w-head.length),'0');else value=head+value;
    value=flags.includes('-')?value.padEnd(w,' '):value.padStart(w,' ');output+=value;
    if(output.length>=limit)throw new RangeError('vsprintf output limit');
  }
  check(destination,output.length+1);
  for(let i=0;i<output.length;i++)view.setUint8(destination+i,output.charCodeAt(i));
  view.setUint8(destination+output.length,0);
  return output.length;
}
