# Editor DLL attach; partial class registration

Default Node fixed/live/tick-wrap checks pass at the bounded stop `UNTRANSLATED_GUEST_FUNCTION at 0x3029a40` (ULevel::StaticClass). This is not full Editor startup.

Original Editor.dll is relocated to 0x13000000, size 1433600. The original CRT call confirms RVA 0x106000 through 0x106358: all 213 callbacks complete, original DLL entry returns 1 with balanced ABI. Only 2 of 40 exported native classes are registered at this stop; the test explicitly checks that partial count. Previous eleven modules retain their 151 registered classes.

2972 Editor functions are translated. Core UExporter::StaticClass, UFactory::StaticClass and TArray<unsigned short> constructor plus Engine UPolys::StaticClass were added from observed original calls. Paths has 575 functions; Engine-extra 6342. Dispatch coverage verifies 19663 targets. Editor's translation discovery cap is explicitly 5000 (other modules remain 2500); runtime count/time limits are unchanged.

The combined platform dispatch caused native Node abort (exit 134). A baseline-only diagnostic reached guest execution. Splitting Editor into a noinline dispatcher restored default Node execution; baseline-only mode is not used for final evidence. Coverage checks verify the separate Editor range 0x13000000–0x14000000 and the platform range below it, with no missing or duplicate translated targets.

Next translate the observed ULevel::StaticClass call and continue class registration; do not claim all 40 Editor classes ready. Latest browser verification is pending. No editor UI, rendered menu, Bridge gameplay, multiplayer or FPS is established. Existing module, package, Karma and LipSinc checks remain active. Source snapshot excludes original assets and generated binary-derived outputs. See [evidence](../evidence/editor-startup-node.json).
