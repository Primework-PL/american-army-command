# CheckDeviceFormat stage — 2026-10-30

The IDirect3D9 slot 10 adapter now returns D3DERR_NOTAVAILABLE (0x8876086a) for resource formats that the guest API cannot create. Unsupported adapter/device arguments return D3DERR_INVALIDCALL (0x8876086c). Seven stdcall arguments including this consume 28 bytes. Context loss and stale object handling remain enforced.

This is a conservative negative-capability implementation, not texture support. Host WebGL format availability does not establish support for guest D3D texture creation, locking, uploading, rendering or sampling.

Original renderer requests observed: DXT1, DXT3 and DXT5 textures with usage 0, then A8R8G8B8 and R5G6B5 render-target textures with usage 1. All five return NOTAVAILABLE. The original code continues beyond these checks.

Unit checks cover these formats, ordinary color formats, unknown formats, resource/usage combinations, invalid adapter/device, 28-byte return ABI, unchanged guest memory and context loss.

Official contract: https://learn.microsoft.com/en-us/windows/win32/api/d3d9/nf-d3d9-idirect3d9-checkdeviceformat

Original-code translation was extended with Engine addresses 0x30d33f0, 0x30d34b0, 0x30d3450, 0x3321c40 and Core FString append overloads 0x100ef40, 0x100ef80. Generated translation units remain local. Node fixed/live/tick-wrap runs and the live browser pass the bounded stage. New boundary: untranslated Core FString::GetCharArray at 0x1003cc0. This boundary is recorded explicitly; renderer initialization has not returned and no map is drawn.
