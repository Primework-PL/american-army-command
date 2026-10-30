// Conservative capability description of the implemented compatibility subset.
// This is not a claim of full D3D9 compliance or native hardware capability.
export const CAPS_SIZE=304;
export const CAPS_PROFILE=Object.freeze({DeviceType:1,AdapterOrdinal:0,ZCmpCaps:0x0a,SrcBlendCaps:0x33,DestBlendCaps:0x33,MaxPrimitiveCount:4096,NumberOfAdaptersInGroup:1,NumSimultaneousRTs:1});
const offsets={DeviceType:0,AdapterOrdinal:4,ZCmpCaps:40,SrcBlendCaps:44,DestBlendCaps:48,MaxPrimitiveCount:180,NumberOfAdaptersInGroup:232,NumSimultaneousRTs:240};
export function writeDeviceCaps(view,dst,adapter,type){
 if(!Number.isInteger(dst)||dst<=0||dst+CAPS_SIZE>view.byteLength||adapter!==0||type!==1)return 0x8876086c;
 new Uint8Array(view.buffer,dst,CAPS_SIZE).fill(0);
 for(const [name,value] of Object.entries(CAPS_PROFILE))view.setUint32(dst+offsets[name],value,true);
 return 0;
}
