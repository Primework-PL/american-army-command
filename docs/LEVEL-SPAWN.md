# Level initialization and SpawnActor checkpoint

Node fixed, live and tick-wrap startup checks pass to the next untranslated original function `0x3074f80`. Browser verification remains pending. No rendered Bridge, working gameplay or measured FPS.

Original initialization advanced through collision setup and ULevel::UpdateTime into ULevel::SpawnActor and an AGP native function. This proves execution reached those paths, not completed actor spawning or a playable map. Dispatch coverage: 20931 targets. Engine-extra: 7217 functions; Paths: 657; AGP: 1853.

Added GetLocalTime with the host local timezone, eight little-endian WORDs, bounds validation before writing and stdcall argument cleanup. Independent tests cover leap day, New York daylight-saving transition, Unix epoch crossing into the previous local day, guard bytes and invalid input without partial writes. Integration evidence includes actual SYSTEMTIME outputs. Specification: https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-systemtime

Evidence: `evidence/level-spawn-node.json`. Original game binaries and generated binary-derived artifacts remain local. Continue original engine initialization, implement required graphics/input paths and verify Bridge gameplay in-browser before claiming completion.
