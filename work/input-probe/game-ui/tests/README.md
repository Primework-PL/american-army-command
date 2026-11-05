# Native scoreboard layout fixture

Build with the font-enabled Python environment:

    python game-ui/build.py --layout-fixture

Output is `game-ui/build/layout-fixture/AAO285UI.u`, separate from the normal package.
Normal builds delete the scratch source directory before copying production classes, so the fixture class is excluded.

Use only in an isolated local game root, with matching client/server package and manifest size.
Start the local server with `AAC_GAME_UI=1` and `--options '?Mutator=AAO285UI.AAOLayoutFixture'`.
The fixture creates 32 synthetic replicated PRI actors, labeled `TEST_`, evenly divided between teams.
It exercises scrolling, signed point values, honor, ping, dead flags and a long final-player name.
It does not create real network players, simulate a match, prove kill counts or validate live rank authorization.
Do not deploy this package or mutator to public servers. Restart the isolated server without it and restore
its normal package/manifest to remove the fixture. Real round-transition tests remain separate.

Check in the running native menu at 1440x900 and 1024x768:

- Both first and last TEST rows can be reached using wheel, arrows, page keys and scrollbar.
- Team hover selects the intended scroll target; Home/End respect its limits.
- Row click opens the correct player after scrolling; the card flips above lower rows.
- Names/point columns remain readable without overlap; panel bounds contain every visible row.
- Scrolling closes an offscreen selection and never redirects a click to an invisible row.

Local input diagnosis: build with `--layout-fixture --trace-input`. The separate
`build/layout-input/AAO285UI.u` logs native mouse coordinates, scoreboard bounds,
and Settings button bounds/state whenever the scoreboard receives a click.
This flag requires the synthetic fixture and does not instrument normal builds.
Use the trace to distinguish stale hit bounds from a button delegate failure;
a successful compile alone does not verify input in the running game.
