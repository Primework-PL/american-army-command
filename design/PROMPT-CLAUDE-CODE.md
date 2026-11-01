# Prompt for Claude Code (paste this into Claude Code, in the repo)

The final design is now in `~/Documents/Codex/aa/design/`. You do not need to export anything from Claude
Design: the handoff is complete and is the source of truth. Do not use /design-sync.

1. Read `design/README.md` from start to end. It holds the product context, the decisions I already made,
   the reasons behind the ranking, profile and settings, and the stats model.
2. Look at `design/png/*.png` for every screen, then open the matching `design/*.html` for exact sizes,
   colours and copy. Use `design/tokens.css` for all colours, fonts, spacing, radii and glass,
   `design/strings.json` for all UI text (English is the default, Polish second), and `design/assets/`
   for fonts, images, flags, map thumbnails, rank insignia and icons. Copy the assets into the launcher.
3. Things I decided, keep them:
   - The official America's Army logo stays in the top bar (`assets/img/aa-logo.png`). Ignore the old
     "no logos" line in KONTEKST-claude-design-ekran-startowy.md.
   - Glass panels with background blur and lightly rounded corners, as in tokens.css.
   - English by default, PL as the second language.
   - Keep the element IDs launcher.js already uses (listed in README section 3).
4. Settings: follow README section 6. Keep only what the game and the browser can really do. The sound card
   picker stays (Chrome/Edge via `AudioContext.setSinkId`, hidden in other browsers), because I want players
   with non-standard sound cards to use them. Speaker layout only offers channels the device reports.
   Everything else can be simplified, but tell me before you remove anything.
5. Stats, ranking, clan profile and stats model: build the screens and the API now as described in README
   section 7, with empty states. No invented numbers in the app. Real numbers come when the test server runs.
6. Website: `website-hero.html` is the home page at the main domain; PLAY opens the launcher (web./app. subdomain).
7. Before you write code, give me a short plan: what you build, in what order, what you simplify or
   skip and why. Wait for my OK. Then build it screen by screen and after each screen compare your result
   with the PNG.
8. Add a line to the repo's CLAUDE.md: "Design source of truth: design/README.md (exported from the Claude
   design canvas on 2026-11-01)." so every future session reads it.
