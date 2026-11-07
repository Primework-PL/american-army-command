# Terms of Service acceptance (owner, 7 Nov 2026)

Every account must accept the Terms of Service and the Privacy Policy, with a real agreement screen (like the 25Assist
launcher's "The Terms of Service Agreement", done properly): a scrollable text, the button unlocks at the end, the
decision is recorded on the account. The text names the America's Army trademark, the non-affiliation with the U.S.
Army, and the "your copy of the game" statement (the player confirms personal, non-commercial use of the freely
released game within its original licence; we provide only the technical means). Not legal advice: the owner should
have the terms and the privacy policy checked by a lawyer before a bigger launch.

## Where

| Piece | File |
|---|---|
| Version | `accounts.TERMS_VERSION` (a date). Bump it when the texts change in a way that needs a new acceptance. |
| Record | `user['terms'] = {version, at}` on the account; `GET /api/me` → `terms: {version, required}`; `GET /api/terms` → the current version (public). |
| Register | `POST /api/register` and `POST /api/oauth/complete` refuse without `terms == TERMS_VERSION` (400). |
| Re-consent | `POST /api/terms/accept {version}`; the launcher opens the agreement at sign-in when `terms.required` and keeps it on top (Decline = sign out). |
| Launcher | `launcher.html` `#termsOverlay`, the consent rows in the Register and profile-setup forms (`#authTerms`, `#setupTerms`); `launcher.js` `openTerms()`, `termsBody` (EN/PL in EXTRA, the 6 other languages in `launcher/i18n/*.json`). |
| Site | `site/terms/index.html` (EN + PL): 2.1 "Your copy of the game", 2.2 "Not affiliated, no endorsement", last updated 7 Nov 2026. |
| Tests | `test-discord-roles.py` (accounts part), `test-security.py`, `test-chat-api.py`, `test-login-code.py` register with `terms`. |

## The agreement text (summary shown in the launcher)

1. Who we are: independent, non-commercial, volunteers; not affiliated with / endorsed by the U.S. Army, DoD, U.S.
   Government; "America's Army" and related marks belong to the U.S. Army and their owners, used only to identify the game.
2. Your copy of the game: released free of charge, discontinued 2009; we do not sell or license it; we give the technical
   means only; the player confirms personal, non-commercial use within the original licence.
3. Your account: one per person, 16+, real email, password stays yours, responsible for everything under the name;
   imported AATracker profiles only for their real owners.
4. Fair play and PAC Anticheat: what is forbidden, what PAC checks (files, game memory, attached programs, hardware ids),
   permanent ban of account and hardware.
5. Conduct: the Rules of conduct, staff powers, one polite appeal.
6. Your data: what is stored and why, Privacy Policy, never sold.
7. No warranty: free, "as is", may change or stop, no liability; third-party servers are their operators' responsibility.
8. Changes: new acceptance when it matters.
Closing line: pressing "I accept" confirms reading and agreeing, and that points 2 and 3 are true.

The full documents stay on aao285.gg (terms, privacy, rules); the launcher links them under the text.

## How to change the text

1. Edit `termsBody` (EN and PL) in `launcher.js` EXTRA and the six packs; edit `site/terms/index.html` (both languages,
   "Last updated").
2. Bump `TERMS_VERSION` in `accounts.py` **only** when the change needs a new acceptance from everyone (every player
   sees the screen once at the next sign-in).
3. `python3 test-discord-roles.py` and the three HTTP tests; deploy `work/input-probe` + `site/`.
