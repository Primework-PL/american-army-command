# Original Editor package and subsequent dependencies

Default Node fixed/live/tick-wrap checks pass at `File content not loaded: Animations/A_AA2_ModsUS.ukx`. System/Editor.u and eight further original packages were staged only after observed requests, with matching SHA-256 checks. The harness verifies positive reads for these packages as well as all previously tracked files. Individual source sizes, hashes and actual partial read counts are in [evidence](../evidence/editor-packages-node.json).

All twelve native modules and 191 class registrations remain verified, including all 40 Editor classes. Existing dependency, Karma and LipSinc checks remain active. All 15 independent adapter suites pass. No new translation, compatibility stub or runtime bound changes were required in this checkpoint.

Next stage the requested original animation package and follow the actual dependency path. Partial reads are not decoded assets, animation playback, audio or rendering. Latest browser verification is pending; there is no rendered Bridge map, multiplayer or FPS result. Reproduction uses the listed original package paths with stage-requested-file.py and the existing staged test.mjs experiment. Original game assets and generated binary-derived outputs remain excluded from GitHub.
