export function strchr(view,src,value){
 if(!Number.isInteger(src)||src<=0||src>=view.byteLength)throw Error('STRCHR_BOUNDS');const needle=value&255;
 for(let p=src;p<view.byteLength;p++){const c=view.getUint8(p);if(c===needle)return p;if(c===0)return 0;}throw Error('STRCHR_UNTERMINATED');
}
