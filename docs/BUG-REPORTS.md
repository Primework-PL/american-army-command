# Bug reports

Players (and guests) report bugs from the launcher; staff triage them in play (Staff tools > Bug reports) and admins in
admin.aao285.gg. Backend: `work/input-probe/bugs.py` (data `outputs/aa-bugs.json`, screenshots `outputs/bug-shots/`),
routes in `serve-isolated.py` (`_bugs`) and `admin.py`. Launcher UI: `launcher/bugs.mjs` + `launcher/bugs.css`.
Tests: `work/input-probe/test-bugs.py` (in `npm test`).

## How it works (design)

Modelled on GitHub issue forms (category, title, what happened, steps), Sentry user feedback (screenshot and context
attached automatically, shown before sending) and in-game reporters (last frame, build, server/map, log lines):

- Where: Help (Report a bug right above Discord), the menu on the left (right below Discord), the top bar (bug icon, for
  guests), the game bar while playing (takes the game's next frame first), the account menu ("My bug reports").
- Form: category tiles (crash, graphics, sound, controls, network, website, account, other), title 6-120, what happened
  10-4000, steps (optional, 2000), screenshot (optional), "Attach diagnostics" (on by default; "Show what is sent" lists
  every value), guest e-mail (optional).
- Screenshot: game frame read in the worker (`gpu-init-worker.mjs`, `{kind:'snapshot'}` -> `SNAPSHOT` blob) or an
  uploaded PNG/JPEG/WebP; the launcher scales it to 1600x1200 at most and re-encodes JPEG until it is under 680 KB. The
  server accepts PNG/JPEG/WebP only (magic bytes), at most 700 KB.
- Diagnostics (whitelisted by the server, text cut to 200 chars, log to 80 lines): launcher, game, browser, os,
  userAgent, language, gpu, renderer, webgpu, fps, inGame, server, serverAddress, map, display, viewport, memory, cores,
  crossOriginIsolated, storageUsed, ping, audio, url, time, log (last 40 game log lines and page errors).
- Limits: 60 s between reports, 5/hour, 15/day per account; guests 2/hour, 5/day per IP (in memory).
- Status: `new`, `confirmed`, `in_progress`, `fixed`, `wont_fix`, `duplicate` (needs `duplicateOf`, another report id).
  "Open" = new + confirmed + in progress. Assignee: any staff player (role other than player) or none.
- Comments: staff comments are internal unless `public`; the reporter sees public comments (author shown as "AAO285
  team") and can add information while the report is open. Every status change or public staff comment sets `unseen`:
  the launcher shows a gold dot on the account button, a count on "My bug reports" and a toast; opening My bug reports
  clears it (`POST /api/bugs/seen`). (No DM is sent: DMs need a sender account and would look like a personal message.)
- Privacy: play never shows the guest e-mail (only "guest, left an e-mail"); the admin console does.
- Audit: every staff/admin update (`bug.update`, detail = the changes) and comment (`bug.comment`) goes to
  `aa-audit.jsonl` (via `play` for staff in the launcher).

Report object (`bugs.py`, `Bugs.view`): `id, at, updated, category, title, description, steps, reporter (name or null),
guest, status, assignee, duplicateOf, hasScreenshot, diagnostics, comments [{at, by, text, staff, public}], history
[{at, by, status:[from,to]?, assignee:[from,to]?, duplicateOf?}]`, plus `email` (admin only), `hasEmail` (staff),
`unseen` (reporter).

## Play API (session cookie; POSTs need JSON and Origin = Host, like /api/clans)

| Method | Path | Who | Body / query | Returns |
|---|---|---|---|---|
| POST | `/api/bugs` | anyone (guest allowed) | `category, title, description, steps?, diagnostics?\|null, screenshot?` (data URL), `email?` (guest) | `{id, status}` |
| GET | `/api/bugs/mine` | signed in | | `{reports:[view without internal comments]}` |
| POST | `/api/bugs/seen` | signed in | `{}` | `{ok}` |
| POST | `/api/bugs/<id>/comment` | reporter or staff (`bug.manage`) | `text, public?` (staff) | reporter: `{comment}`, staff: full view |
| GET | `/api/bugs` | staff (`bug.view`) | `status` (open/all/one status), `category`, `assignee` (me/none/name), `reporter`, `q` (text or #id), `page` | `{rows, total, page, counts, staff:[names], statuses}` |
| GET | `/api/bugs/<id>` | reporter or staff | | view |
| GET | `/api/bugs/<id>/screenshot` | reporter or staff | | image bytes (nosniff, CSP none) |
| POST | `/api/bugs/<id>/update` | staff (`bug.manage`) | `status?, assignee?` ('' clears), `duplicateOf?` | view |

`/api/me` carries `bugs: {unseen, new?}` (`new` = reports in status new, staff only). `/api/staff/card/<name>` carries
`bugs: {open, total}` for staff with `bug.view`. Permissions (`staff.py`): `bug.view` and `bug.manage` belong to every
staff role (Chat Moderator up).

## Admin API (admin.aao285.gg; admin cookie, `X-AAC-Admin: 1` on POST, same as the rest of /api/admin)

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/admin/bugs` | same filters as `/api/bugs` (`status, category, assignee, reporter, q, page`) | `{rows, total, page, counts, staff}` |
| GET | `/api/admin/bug/<id>` | | full view including `email` |
| GET | `/api/admin/bug/<id>/screenshot` | | `{dataUrl}` |
| POST | `/api/admin/bug/<id>` | any of `status, duplicateOf, assignee` ('' clears; must be a staff player), `comment, public` | full view; audited `bug.update` / `bug.comment`, author `admin:<name>` |

Inbox row: `id, at, updated, category, title, reporter, guest, status, assignee, comments (count), hasScreenshot,
preview (140 chars), map, browser`. `counts`: per status plus `open` and `all`.

## Admin panel screen (done 2026-11-03)

admin.aao285.gg → Bug reports: status tabs with `counts`, category / assignee pickers, search, reporter filter
(`#bugs?reporter=<name>&status=all`), list on the left and the report on the right (description, steps, screenshot from
`/screenshot` with a full-size view, diagnostics table + log and the history in collapsible blocks, comments with an
internal / reply-to-reporter switch, Ctrl+Enter sends), status + assignee + duplicate-of with one Save, the reporter
linked to the player card and to the public profile, the guest e-mail as a mailto link. Deep link: `#bugs?id=<n>`.
`dashboard()` returns `bugs: {new, open, today}` (dashboard tile and the menu badge); the player card has a Bug reports
tab (`player_detail()['bugs']`).
