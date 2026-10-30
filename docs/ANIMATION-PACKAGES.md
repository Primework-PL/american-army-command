# Animation package and subsequent dependency reads

Default Node fixed/live/tick-wrap checks pass at `File content not loaded: Textures/T_AA2_Concrete.utx`. A_AA2_ModsUS.ukx and eight further original mesh/texture packages were staged after actual requests, with matching SHA-256 checks. Actual partial read counts, sizes and hashes are in [evidence](../evidence/animation-packages-node.json). The harness asserts positive reads for each tracked package.

All twelve modules and 191 native class registrations remain verified, including all 40 Editor classes. Existing dependency, Karma and LipSinc checks remain active. All 15 independent adapter suites pass. No new translated functions, compatibility stubs or runtime bound changes were required.

Next stage Textures/T_AA2_Concrete.utx and continue the observed dependency path. Partial reads do not establish decoded textures, animation playback, rendered models or Bridge gameplay. Latest browser verification is pending; no multiplayer or FPS result is available. Reproduction uses the listed original paths with stage-requested-file.py and the existing staged test.mjs experiment. Original assets and generated binary-derived outputs remain excluded from GitHub.
