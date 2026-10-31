// D3DCAPS9 for the implemented compatibility subset. Every non-zero field below is backed by adapter code:
// the fixed-function geometry renderer (d3d-geometry.mjs), the render-state translator and the resource objects.
// Fields for features the adapter does not implement (shaders, stencil, fog, lighting, clip planes, anisotropy) stay zero.
export const CAPS_SIZE=304;
export const CAPS_PROFILE=Object.freeze({
 DeviceType:1,AdapterOrdinal:0,
 Caps2:0x20000000,                       // DYNAMICTEXTURES: dynamic usage accepted on textures and buffers
 PresentationIntervals:0x80000001,       // IMMEDIATE | ONE
 DevCaps:0x0009a780,                     // DRAWPRIMITIVES2(0x2000) | DRAWPRIMITIVES2EX(0x8000) | HWTRANSFORMANDLIGHT(0x10000: transforms applied in the vertex program) | HWRASTERIZATION(0x80000) | TEXTUREVIDEOMEMORY(0x200) | TLVERTEXVIDEOMEMORY(0x80) | CANRENDERAFTERFLIP(0x100) | DRAWPRIMTLVERTEX(0x400)
 PrimitiveMiscCaps:0x000008f2,           // MASKZ | CULLNONE | CULLCW | CULLCCW | COLORWRITEENABLE | BLENDOP
 RasterCaps:0x01000010,                  // ZTEST | SCISSORTEST
 ZCmpCaps:0xff,SrcBlendCaps:0x33,DestBlendCaps:0x33,AlphaCmpCaps:0xff,
 ShadeCaps:0x00004008,                   // COLORGOURAUDRGB | ALPHAGOURAUDBLEND
 TextureCaps:0x00004005,                 // PERSPECTIVE | ALPHA | MIPMAP (no POW2 restriction)
 TextureFilterCaps:0x03030300,           // MIN/MIP/MAG point and linear
 TextureAddressCaps:0x17,                // WRAP | MIRROR | CLAMP | INDEPENDENTUV
 MaxTextureWidth:4096,MaxTextureHeight:4096,MaxTextureRepeat:8192,MaxTextureAspectRatio:4096,MaxAnisotropy:1,
 FVFCaps:4,                              // four texture coordinate sets
 TextureOpCaps:0x00809fff,               // DISABLE..ADDSMOOTH, BLENDDIFFUSE/TEXTURE/FACTOR/CURRENTALPHA, DOTPRODUCT3
 MaxTextureBlendStages:4,MaxSimultaneousTextures:4,
 MaxPrimitiveCount:65535,MaxVertexIndex:0x00ffffff,MaxStreams:16,MaxStreamStride:255,
 VertexShaderVersion:0xfffe0000,PixelShaderVersion:0xffff0000,   // version 0.0: shader objects are stored, never executed
 NumberOfAdaptersInGroup:1,DeclTypes:0x0f,NumSimultaneousRTs:1
});
const FLOATS={MaxVertexW:1e10,MaxPointSize:1};
const offsets={DeviceType:0,AdapterOrdinal:4,Caps:8,Caps2:12,Caps3:16,PresentationIntervals:20,CursorCaps:24,DevCaps:28,PrimitiveMiscCaps:32,RasterCaps:36,ZCmpCaps:40,SrcBlendCaps:44,DestBlendCaps:48,AlphaCmpCaps:52,ShadeCaps:56,TextureCaps:60,TextureFilterCaps:64,CubeTextureFilterCaps:68,VolumeTextureFilterCaps:72,TextureAddressCaps:76,VolumeTextureAddressCaps:80,LineCaps:84,MaxTextureWidth:88,MaxTextureHeight:92,MaxVolumeExtent:96,MaxTextureRepeat:100,MaxTextureAspectRatio:104,MaxAnisotropy:108,MaxVertexW:112,GuardBandLeft:116,GuardBandTop:120,GuardBandRight:124,GuardBandBottom:128,ExtentsAdjust:132,StencilCaps:136,FVFCaps:140,TextureOpCaps:144,MaxTextureBlendStages:148,MaxSimultaneousTextures:152,VertexProcessingCaps:156,MaxActiveLights:160,MaxUserClipPlanes:164,MaxVertexBlendMatrices:168,MaxVertexBlendMatrixIndex:172,MaxPointSize:176,MaxPrimitiveCount:180,MaxVertexIndex:184,MaxStreams:188,MaxStreamStride:192,VertexShaderVersion:196,MaxVertexShaderConst:200,PixelShaderVersion:204,PixelShader1xMaxValue:208,DevCaps2:212,MaxNpatchTessellationLevel:216,Reserved5:220,MasterAdapterOrdinal:224,AdapterOrdinalInGroup:228,NumberOfAdaptersInGroup:232,DeclTypes:236,NumSimultaneousRTs:240,StretchRectFilterCaps:244,VS20Caps:248,PS20Caps:264,VertexTextureFilterCaps:284,MaxVShaderInstructionsExecuted:288,MaxPShaderInstructionsExecuted:292,MaxVertexShader30InstructionSlots:296,MaxPixelShader30InstructionSlots:300};
export const CAPS_OFFSETS=offsets;
export function writeDeviceCaps(view,dst,adapter,type){
 if(!Number.isInteger(dst)||dst<=0||dst+CAPS_SIZE>view.byteLength||adapter!==0||type!==1)return 0x8876086c;
 new Uint8Array(view.buffer,dst,CAPS_SIZE).fill(0);
 for(const [name,value] of Object.entries(CAPS_PROFILE))view.setUint32(dst+offsets[name],value>>>0,true);
 for(const [name,value] of Object.entries(FLOATS))view.setFloat32(dst+offsets[name],value,true);
 return 0;
}
