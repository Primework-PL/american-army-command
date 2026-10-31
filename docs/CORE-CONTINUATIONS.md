# Core continuation checkpoint

Original Bridge startup previously exhausted the default Node host call stack while traversing UObject references during garbage collection. A diagnostic run with a larger host stack reached missing Engine function 0x0313fc00, but that was not a browser solution. Removing dispatch frames and using tail calls did not resolve the default-stack failure.

Core now executes 1,844 translated functions through 7,751 explicit entry/resume routes. Guest calls push their original return address, then yield to a loop; returns still pop the guest stack. Calls into unconverted modules continue through the existing dispatcher. No original game success result is synthesized. Duplicate resume addresses are accepted only when the normalized original instruction blocks match; empty translations trap explicitly.

The transformation test runs 100,000 mutually nested guest frames on the default Node stack, exercising direct and indirect calls, post-call arithmetic, EBX preservation and stack balance. Shared-block checks distinguish equivalent unconditional transfers from changed operations.

The original engine reached 0x0313fc00 with fixed, live and wraparound clocks on the default Node stack. This is an explicitly incomplete initialization checkpoint. Entry is the sole verified completed Level. Bridge has 6,101 read calls totaling 24,916,988 bytes including repeated reads, from an 8,194,731-byte source package; this does not prove complete deserialization.

Build partitions preserve all original dispatch targets. Core continuation routing does not require WebAssembly tail-call instructions; the experimental tail-call option was removed. Local generated C, WASM and game assets are excluded from this repository.

No Bridge rendering, playable controls, multiplayer or FPS result is verified. The Node graphics backend remains a control-flow fixture, not a live GPU.

## Lifecycle translation follow-up

All 63 exported Core destructors, seven Core Destroy callbacks and 51 Engine Destroy callbacks now have translation coverage. Runtime-discovered internal functions were added as well. The current build contains 1,910 Core continuation functions and 7,996 entry/resume routes, with 8,708 Engine-extra functions. Compilation and dispatch coverage checks pass. Further startup tests are in progress; these counts do not establish Bridge completion.

## Bridge scripting and physics initialization

An actual return marker now confirms original UObject::CollectGarbage completed once. Original logs identify Bridge.myLevel being brought up for play, followed by touching-actor, scripting and Karma initialization. LoadMap has not yet returned a Bridge Level, so these messages are not proof of a playable map.

Original MSVCR71 _setjmp3 is translated as a leaf from the local DLL by build-setjmp3.py. Its generated C remains local. A dedicated WASM test checks saved nonvolatile registers, ESP/EIP, cdecl return, SEH/no-SEH fields, optional data, six-word clamp and buffer guards. One actual game call completed with ABI assertions. longjmp and exception unwinding remain unsupported.

sprintf reuses the bounded vsprintf adapter with arguments read from the guest cdecl stack. General finite floating-point formatting (%g/%G, precision 1–17) is supported, including legacy three-digit exponents. Nonfinite values and other unsupported formats fail explicitly. Tests cover rounding, sign, width, precision, exponent thresholds and a following integer argument after the double. Historical behavior reference: https://devblogs.microsoft.com/cppblog/c-runtime-crt-features-fixes-and-breaking-changes-in-visual-studio-14-ctp1/ .

All 50 selected Core vector, matrix and coordinate methods have translation coverage. Further native calls are still being discovered. No rendering, player controls, multiplayer or FPS claim follows from this checkpoint.


## Actor callback coverage checkpoint

The local Engine rebuild covers all 772 unique executable targets in 40 relocated pointer-table runs containing the original AActor GetAPawn slot. Runs may span adjacent tables; this is not a claim of exact class boundaries. The builder now checks those targets and ten original copy jump-table destinations explicitly. Engine-extra contains 10,075 translated functions at this checkpoint.

A fresh Node run reached Bridge GameInfo::InitGame and stopped at the untranslated original address 0x3198a01. Original context saves executed 431 times, garbage collection returned once, and Entry remains the only verified LoadMap return. An earlier run hit the 45-second guard during loading; rerunning without changing that guard progressed further. No browser rendering, controls, gameplay or FPS is verified by this checkpoint.


## Collision branch checkpoint

The eight original destinations at Engine table 0x3198b4c are now translated, with a build assertion against the relocated original image and explicit coverage checks. Native dispatch at 0x31988d9 is bounded by the original comparison against seven at 0x31988d0. A subsequent startup run passed these branches and reached the untranslated Core FMatrix multiplication export at 0x100adf0. Engine-extra had 10,084 functions at that run. This remains a Node control-flow test, not rendering or gameplay evidence.


## First verified Bridge LoadMap return

A local Node run returned from the original UGameEngine::LoadMap for both Entry and Bridge. Bridge returned a nonzero Level pointer (233795776), its outer name resolved to Bridge, and the object matched the original registry. The run then stopped at the unimplemented WinDrv native address 0x1110cd80. It recorded 431 original context saves and one garbage collection return. Evidence: `evidence/bridge-loadmap-return.json`. This is a single control-flow run, not yet a three-clock regression checkpoint and not live rendering, controls, gameplay or FPS evidence.

The next build includes all 36 original Core StaticClass exports, discovered from the original DLL export table, to cover script reflection accessors. Coverage is asserted by the builder.


## Localization and viewport checkpoint

Fixed a missing launcher lifecycle step: the harness now mirrors the original GIsStarted=1 write before appInit, checking the loaded original instruction bytes at 0x1090d877 and the linked Core export first. Previously Localize returned the key directly, causing Canvas to try loading TinyFontName. The original 20 System/*.int localization files (190,328 bytes) are staged locally using stage-localization.py; only provenance, never resource contents, is included here.

Fixed, live and tick-wrap Node runs passed the reviewed boundary at 0x3160f00. Each run validates registered Entry and Bridge LoadMap returns. The fixed run records font requests T_AA2_Fonts.Arial10, Arial14, Arial18 and Arial14. All 44 original UViewport exports are translated. Canvas expansion is queued in the builder but not yet fully compiled at this checkpoint. Engine-extra has 10,122 functions and Core paths 1,270. Exception diagnostics now capture the requested object and localization lookups instead of hiding original throws.

PASS describes this bounded control-flow checkpoint only; no live Bridge renderer, controls, gameplay or FPS measurement is verified.


## Buffered mouse and interface modules

The source snapshot adds AGP_Interface (73 initializer entries, 31 native classes), AGP_Script and AGP_Armory (four initializers and one class each). Original startup progressed through these modules to a missing T_AAO_Armory.utx resource, which was subsequently staged locally. Module registration regression checks remain required at the next bounded full checkpoint.

DirectInput now implements bounded event buffers, buffer-size get/set, relative mouse axis properties and empty game-controller enumeration for this mouse/keyboard-only backend. GetDeviceData supports 16/20-byte records, peek, partial reads, flush, overflow signaling, timestamps and sequence numbers. Focus loss and acquisition boundaries discard stale events; invalid writes are rejected before mutation. Unsupported absolute axes and other enumeration classes remain explicit. Default application data is unset (0xffffffff).

All 24 JS adapter suites passed. Original startup accepted mouse buffer size 1024 and relative mode, and enumerated zero game controllers; see evidence/buffered-input-startup.json. This verifies startup configuration and synthetic event delivery, not actual player movement or browser gameplay. References: https://learn.microsoft.com/en-us/previous-versions/windows/desktop/ee416239(v=vs.85), https://learn.microsoft.com/en-us/previous-versions/windows/desktop/ee416611(v=vs.85).


## Vehicle dependency and incremental generation

Original startup requested AGP_Vehicles after loading the armory interface. Its original initializer range is 0x3c000..0x3c0d4 (52 nonzero entries), with 20 native classes; relocated base is 0x12600000. Translation reached 706 functions including the observed indirect target 0x12621300. Startup then requested its original animation and collision assets, which were staged locally with SHA-256 verification. This is dependency-loading progress, not evidence of simulated vehicles or gameplay.

Module generation preserves identical C and declaration/dispatch include files instead of rewriting them. Contents and modification times were verified unchanged for existing AGP_Interface inputs; adding Vehicles compiled only its unit plus the harness. advance.py now recognizes exact missing-resource failures and invokes the existing guarded staging helper for the original local installation, then retries within its six-iteration bound. Other errors still stop the helper.


## Expanded startup diagnostic budget

Replaced an array allocation and linear function-address search on every traced native entry with one shared Set. After adding vehicle resources, the old 45-second guard still stopped an actively progressing startup at 581,728,256 entries. The last five samples increased file reads from 209,675 to 215,020 and live memory from 280,271,021 to 298,296,501 bytes, with new Armory texture reads. The bounded diagnostic budget is now 60 seconds and 900 million entries; see evidence/expanded-startup-budget.json. A subsequent run advanced to requesting A_AA2_Packbot.ukx. These figures describe instrumentation and loading work, not frame rate or finished gameplay.


## Original UI constructor expansion

AGP_Interface now includes all exported executable methods, reaching 1,062 functions and covering all 76 exported constructors. XInterface can selectively include original exported constructors through includeConstructors; all 136 constructors are covered, with 1,525 functions at this checkpoint. The observed XInterface constructor UGUITabControl (0x11e1d590) is included. The rebuild completed successfully. Translation coverage does not prove that the UI is displayed or that Bridge gameplay is running.


## Window session checkpoint (2026-10-31)

Original window startup was blocked on missing host imports rather than untranslated code. The session adapter (`window-session.mjs`) now implements focus and activation (SetFocus, SetActiveWindow, SetForegroundWindow, AttachThreadInput), visibility (ShowWindow including no-activate variants, UpdateWindow, Begin/EndPaint, Invalidate/ValidateRect), geometry (GetClientRect, GetWindowRect, SetWindowPos, MoveWindow, ClientToScreen, MapWindowPoints, GetSystemMetrics against a virtual 1920x1080 display), cursor state (ClipCursor, Get/SetCursorPos, ShowCursor, SetCursor, capture) and a bounded message queue (PostMessage, PeekMessage, TranslateMessage, DispatchMessage, GetMessageTime). IMM32 ImmAssociateContext reports no IME context. Standard system cursors map to CSS cursor names; a missing cursor previously triggered the original `check(hCursor)` at WinViewport.cpp:1484.

With these adapters a Node run creates the original `ArmyOpsUnrealWWindowsViewportWindow`, delivers the activation, focus, show, size, move and paint messages to the original window procedure, clips the cursor to the 1024x768 client area and logs "Opened viewport" followed by "Enter SetRes: 1024x768 Fullscreen 1". Startup then stops at the unimplemented IDirect3D9::GetAdapterModeCount call inside the original SetRes. Evidence: `evidence/window-session-checkpoint.json`.

Advance iterations added 12 WinDrv and 6 D3D9Drv seed addresses plus three Engine functions (edcamMouseControl, edcamMode, UMaterial::ClearFallbacks); the local build now holds 629 WinDrv, 535 D3D9Drv and 10735 Engine-extra functions. The `npm test` list now runs 32 suites. This is RUNTIME VERIFIED window creation in Node only; no render device exists yet, and Bridge rendering, controls, multiplayer and FPS remain unverified.


## Device creation and first original Tick (2026-10-31)

The IDirect3D9 adapter now answers the original SetRes: GetAdapterModeCount/EnumAdapterModes list eleven X8R8G8B8 modes bounded by a virtual 1920x1080 display, GetAdapterDisplayMode, CheckDeviceType, CheckDeviceMultiSampleType and CheckDepthStencilMatch validate against the backend formats, and CheckDeviceFormat accepts render-target and depth/stencil surfaces (texture formats stay unavailable until texture objects exist). CreateDevice validates the presentation parameters, asks the graphics backend for a device (Node: `d3d-fixture.mjs` records calls; browser worker: `createDeviceBackend` on the canvas) and returns an IDirect3DDevice9 adapter (`d3d-device.mjs`, resources in `d3d-resources.mjs`) with backbuffer/depth surfaces, vertex and index buffers in guest memory, viewport, transforms, material, lights, clip planes, gamma ramp, cursor state and recorded render/stage/sampler states. Untranslated render states are stored and returned by GetRenderState; invalid values for translated states still fail.

The original renderer logged "Using back-buffer format 22(32-bit)", "Using depth-buffer format 77(32-bit)", "Creating device" and "xD3D9Helper::Init (QuadEmulation)", then initialised the device state. The window adapter gained SetMenu, style mutation with decoration recomputation, WM_GETTEXT/WM_SETREDRAW defaults and the remaining IMM32 context functions; guest windows are registered as DirectInput surfaces and guest focus drives the Node input source, so SetCooperativeLevel succeeds on the real viewport window. A session-local virtual registry (`registry.mjs`) serves the DirectX version and accepts in-memory writes; wide-character ctype, x87 intrinsic imports (`ci_math`, `ftol` in harness.c) and a batch of CRT string/number helpers were added.

With these pieces the original UGameEngine::Init returned for the first time. The harness no longer asserts a fixed init boundary: when Init returns it runs bounded original UGameEngine::Tick calls (vtable slot discovered from the Engine export) and reports an "Engine tick boundary" instead. The first Tick currently stops at untranslated Core/Engine functions on the particle and rotation math path. Evidence: `evidence/device-tick-checkpoint.json`. No frame has been drawn; Bridge rendering, controls, multiplayer and FPS remain unverified.


## First original Draw and the Bridge precache (2026-10-31, night)

Setting Core `GIsRunning=1` before the bounded Tick calls (ArmyOps.exe does this in WinMain) let the original UGameEngine::Draw proceed past its early return. The device adapter then recorded SetViewport, BeginScene, GetRenderTarget, GetDepthStencilSurface, Clear, a CreateVertexDeclaration with a position/normal static-mesh layout and a 2.3 MB CreateVertexBuffer, while the engine logged "Precaching: Bridge.LevelInfo0" and "Static mesh batches: 15399576 vertex bytes, 1778124 index bytes".

Two translation problems surfaced on this path. Untranslated boundaries were almost always indirect call targets (vtable methods), one per iteration; `advance.py` now seeds the whole virtual-function table containing the boundary (`vtable-siblings.py`) and falls back to the single address when the lifter rejects a sibling. The per-pixel switch in UTexture::Clear dispatched its jump table dynamically, which grew the host stack once per pixel and overflowed; the Engine and Core builders now set `JTSWITCH=1` so MSVC jump tables are resolved statically into local branches.

The adapter grew texture objects with mip chains in guest heap memory (lock/unlock with pitch and rects, DXT block layouts), vertex declarations, vertex/pixel shader objects with constant registers, and DrawPrimitive/DrawIndexedPrimitive payloads (streams, indices, transforms, textures, sampler/stage/render states). A WebGL2 fixed-function geometry renderer (`d3d-geometry.mjs`) consumes those payloads in the browser backend; unsupported inputs (programmable shaders, generated texture coordinates, unknown stage ops) skip the draw and are listed in the draw record. In Node the fixture only records draws.

The first original Tick exceeded the previous 60 s CPU budget while reading Maps/Bridge.aao with steadily growing allocations; the budget is now configurable (default 240 s). Nothing in this section claims a rendered frame: RUNTIME VERIFIED covers the device calls listed above, IMPLEMENTED covers the renderer and tests (38 suites), and Bridge rendering remains unverified.


## Original main loop returns; Bridge drawn through the adapter (2026-10-31, late night)

Three things blocked the first complete Tick. The adapter's D3DCAPS9 was almost all zero, so the original material handler found no texture stage and logged "Texture Engine.DefaultTexture was not renderable" for every material (180 s per tick); the caps now describe the implemented subset exactly (`d3d-caps.mjs`). Switch jump tables in D3D9Drv and WinDrv were still dispatched dynamically (`JTSWITCH=1` is now set in every builder, and `cpuid_shim` is declared for the renderer unit). The D3D9Drv render-state handler array in `.data` was mistaken for a switch table by the sibling finder; it now classifies pointer runs by address span. `IsProcessorFeaturePresent` answers "absent" so the original uses its portable code paths.

With these in place `node work/input-probe/test.mjs` exits 0: `mainLoop.ticksCompleted=3`, 4004 frame calls (Clear 7, BeginScene/EndScene 4, Present 2, DrawIndexedPrimitive 3891, DrawPrimitive 96), 257 textures, 247 vertex buffers, 109 index buffers, 6 declarations, and the engine logs "Finished precaching geometry in 52.503 seconds" / "Finished precaching textures in 45.259 seconds". The original also locks the backbuffer after EndScene; `LockRect` on the backbuffer now returns a guest copy filled by the backend readback (fixture: zero pixels, reported as such). The harness gained `AA_TICKS`, per-tick CPU timings, `AA_STOP_ON_LOG` and CPU-time samples.

Scope: RUNTIME VERIFIED covers the recorded device calls in Node. No pixel has been verified yet; the browser run through the WebGL2 geometry renderer is the next evidence item.


## First Bridge frame in Chrome (2026-10-31, 22:28)

Both browser runs of the day stalled silently after loading `startup.wasm`; the headless Chrome log showed the cause: `V8 process OOM (Too many phi inputs)`. The guest address lookups (`lookup_core/engine/platform/editor` and `lookup_continuation`) were switch statements with up to 13 000 cases each, which TurboFan turns into one merge with as many phi inputs; Node's V8 tolerated it, Chrome's did not. `hash_lookup.py` now emits open-addressing hash tables (keys/values arrays, multiplicative hash, linear probing) for every lookup, and `verify_dispatch.py` checks coverage against that layout.

With that change headless Chrome (ANGLE Metal, `--headless=new`, DevTools port) completed the same run as Node: `ticksCompleted=3`, 4004 frame calls, and the WebGL2 geometry renderer rasterised 3919 of the 3987 original draws. The 68 skipped draws are reported by cause: 24 use vertex streams 1-3 (terrain layers) and 44 request camera-space texture-coordinate generation (0x20000). `Page.captureScreenshot` produced `evidence/bridge-first-frame-chrome.png`: Bridge trees and the bridge structure, the HUD compass, the objective text "A: Cross bridge and escape", the match timer and weapon icons. Browser per-tick CPU after the precache tick: 58 and 57 ms.

Not verified: lighting (ignored, so surfaces look flat), fog, sky and terrain streams, player movement (StudentController.bFrozen stays True until AGP_GameSinglePlayer's delayed round start; a warm-up experiment is running), audio, multiplayer, frame rate.

