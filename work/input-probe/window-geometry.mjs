// Deterministic guest decoration metrics; not measurements of host OS chrome.
export const windowMetrics=Object.freeze({resizeBorder:4,dialogBorder:3,border:1,caption:23,menu:19});
export function windowInsets(style,menu=false){
 style>>>=0;
 const border=style&0x40000?windowMetrics.resizeBorder:style&0x400000?windowMetrics.dialogBorder:style&0x800000?windowMetrics.border:0;
 return {left:border,right:border,top:border+((style&0xc00000)===0xc00000?windowMetrics.caption:0)+(menu?windowMetrics.menu:0),bottom:border};
}
export function adjustWindowRect(view,p,style,menu){
 if(!Number.isInteger(p)||p<=0||p+16>view.byteLength)return false;
 const r=Array.from({length:4},(_,i)=>view.getInt32(p+i*4,true));if(r[2]<r[0]||r[3]<r[1])return false;
 const b=windowInsets(style,menu),out=[r[0]-b.left,r[1]-b.top,r[2]+b.right,r[3]+b.bottom];
 if(out.some(x=>x< -2147483648||x>2147483647))return false;
 out.forEach((x,i)=>view.setInt32(p+i*4,x,true));return true;
}
