// Finite decimal C-locale subset. Range errors and special/hex forms stop explicitly.
export function strtodDecimal(view,src,endptr){
 if(!Number.isInteger(src)||src<=0||src>=view.byteLength||!Number.isInteger(endptr)||endptr<0||endptr&&endptr+4>view.byteLength)throw Error('STRTOD_BOUNDS');
 let text='',p=src;for(;p<view.byteLength;p++){const c=view.getUint8(p);if(!c)break;if(c>127)throw Error('STRTOD_NON_ASCII');text+=String.fromCharCode(c);if(text.length>65536)throw Error('STRTOD_SCAN_LIMIT');}if(p===view.byteLength)throw Error('STRTOD_UNTERMINATED');
 if(/^[\t\n\v\f\r ]*[+-]?(?:inf|nan|0x)/i.test(text))throw Error('STRTOD_SPECIAL_FORM_UNSUPPORTED');
 const m=text.match(/^[\t\n\v\f\r ]*[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/),value=m?Number(m[0]):0;
 if(!Number.isFinite(value)||m&&Math.abs(value)<2.2250738585072014e-308&&/[1-9]/.test(m[0].split(/[eE]/)[0]))throw Error('STRTOD_RANGE_UNSUPPORTED');
 if(m&&/^[dD][+-]?\d/.test(text.slice(m[0].length)))throw Error('STRTOD_LEGACY_EXPONENT_UNSUPPORTED');
 const end=src+(m?m[0].length:0);if(endptr)view.setUint32(endptr,end,true);return {value,end,consumed:end-src};
}
