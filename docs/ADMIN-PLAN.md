# Staff, moderation and super-admin design (play.aao285.gg + admin.aao285.gg)

Status: design by MAC, 2026-11-02, for the owner's approval. Builds on the existing backend (accounts.py: accounts,
sessions, VIP; reports.py: player reports; chat.py: global chat) which has no roles, bans or staff tools yet.

## 1. Two places, two kinds of power

| | **play.aao285.gg** (in the launcher) | **admin.aao285.gg** (super-admin console) |
|---|---|---|
| Who | Staff: players with a staff role (chat moderators, moderators, game admins, head admins, owner) | Super-admins only (the owner; maybe one trusted deputy later) |
| Account | Their normal player account; staff tools appear only for staff | A **separate admin identity** (not a player account): own login, mandatory 2FA, optional IP allowlist |
| Purpose | Day-to-day community work: chat, reports, warnings, mutes, kicks, bans, announcements, live servers | Everything else: oversight of staff, roles at every level, infrastructure, data, money, settings, emergencies |
| If an account is stolen | Damage limited by the role's caps (e.g. a moderator bans 7 days max) and fully visible in the audit log | Requires the super-admin password **and** the 2FA device |

Why separate: the launcher is a public site full of player-supplied content (chat, names, avatars); a staff session
there is the most exposed credential. Keeping infrastructure, role management for senior staff and personal data
behind a second login and 2FA is how game services and community platforms usually do it (the public client has
staff tools; the back office is a separate internal tool).

Owner setup: **zibi** gets the **Owner** role on play (full staff powers in the launcher), and a separate super-admin
login on admin.aao285.gg. Day-to-day play stays on zibi; the super-admin login is for oversight and dangerous actions.

## 2. Roles

Roles are bundles of permissions with limits. Staff can act only on players with a lower role ("you can't ban your
boss"), and can assign only roles below their own.

| Role | Shown in game/launcher | Typical powers (play) | Limits |
|---|---|---|---|
| Player | - | report players and messages | - |
| VIP | VIP badge | cosmetic only (no powers, no gameplay advantage) | - |
| **Chat Moderator** | green "MOD" tag in chat | delete chat messages, mute in chat, slow mode, see chat reports | mute up to 24 h |
| **Moderator** | "MOD" | + warnings, kick from servers, temporary bans, handle the report queue, see player history | ban up to 7 days |
| **Game Admin** | "ADMIN" | + in-game admin on our servers (change map, restart round, server message, switch team, kick/ban in game), announcements | ban up to 30 days |
| **Head Admin** | "ADMIN" | + permanent bans, appeals, assign Chat Moderator / Moderator / Game Admin, edit staff notes | cannot touch Owner |
| **Owner** (zibi) | "OWNER" | everything on play, including assigning Head Admins | - |
| **Super-admin** | not shown | admin.aao285.gg only (section 4) | 2FA required |

Permissions are stored as strings so roles can be tuned without code changes, e.g. `chat.delete`, `chat.mute`,
`chat.slowmode`, `player.warn`, `player.kick`, `player.ban.temp`, `player.ban.perm`, `report.view`, `report.handle`,
`announce.create`, `server.ingame_admin`, `server.control`, `role.assign:<role>`, `player.history`, `appeal.decide`.
Each role carries caps (max mute/ban length, how many bans per day) checked on the server, never only in the UI.

## 3. Staff tools on play.aao285.gg

Visible only to staff; ordinary players see nothing new.

- **Staff tab** in the launcher sidebar (badge with open reports): Reports queue, Sanctions, Announcements, Live servers,
  Chat log, My actions.
- **Personnel Jacket** of another player (staff view): Warn / Mute / Kick / Ban buttons with reason and duration,
  player history (previous names, warnings, sanctions, reports against and by them), staff notes.
- **Chat**: hover a message to delete it, mute the author, or open their jacket; slow mode and a word filter toggle.
- **Reports queue**: the existing report types (wallhack, aimbot, ghosting, speedhack, griefing, trolling, abuse) and
  ROE/teamkills; claim a report, add evidence (chat snapshot, server log lines, screenshot link), resolve with an
  action or "no action"; duplicates grouped per target.
- **Sanctions ladder** (suggested, not forced): note -> warning -> chat mute -> kick -> temporary ban -> permanent ban.
  Every sanction has a reason code (cheating, ROE/teamkill, toxicity/harassment, impersonation, ban evasion, spam,
  other), a duration, evidence, the staff member, and an expiry. Ban scopes: account, chat only, one server.
- **Appeals**: a banned player sees why and until when, and can appeal once per sanction; Head Admin/Owner decides.
- **Announcements**: launcher banner (info/warning/maintenance), in-game server message to one or all servers,
  scheduled start/end, optional link; MOTD shown on joining a server.
- **Live servers**: players on each server, kick/ban from there, server message; Game Admins join our servers already
  logged in as in-game admin (the launcher's existing admin-login path, no admin password to share).
- **Enforcement**: bans checked at login, at chat post, and when a game server lets a player in (the server asks the
  backend, so a banned player cannot join by address either).

## 4. Super-admin console on admin.aao285.gg

- **Dashboard**: players online, servers (players, map, ticks/s), open reports, sanctions today, CPU/RAM/disk,
  alerts (server down, ticks below 25/s, disk filling, failed logins spike).
- **Staff & roles**: who has which role, grant/revoke any role, permission matrix and caps per role, suspend a staff
  member instantly, staff activity per person.
- **Audit log** (append-only): every staff and super-admin action with who, when, target, before/after, reason; search
  and export. Staff see their own entries; the Owner sees everything.
- **Moderation oversight**: all sanctions and appeals, reverse any sanction, escalations, ban-evasion matches.
- **Players (full)**: search, account details, merge accounts (done by hand today), rename, VIP grant/extend (today
  `vip.py`), password-reset link, delete account / export data (GDPR requests), security info (sessions, last logins).
- **Game servers**: create/remove servers, map and rotation, passwords, start/stop/restart, live logs.
- **Infrastructure**: service status and restart, deploy a new version, backups (run, list, restore), maintenance mode.
- **Content & settings**: global announcements, website news, Discord/Donate links, VIP prices, e-mail sender and
  templates, feature flags.
- **Security**: super-admin sessions, 2FA reset for staff, login attempts, IP allowlist for the console, emergency
  "lock all staff powers" switch.

## 5. Security rules

- 2FA (authenticator app) mandatory for Moderator and above on play, and for every super-admin login.
- Dangerous actions (permanent ban, role changes, account deletion, restore backup) ask for the password again.
- Staff sessions expire sooner than player sessions; logging in from a new country notifies the Owner.
- Server-side checks only; staff UI is just a view of what the backend allows.
- Privacy: IP addresses stored only as needed for security/ban evasion, shown only in the super-admin console, with
  a retention period; staff on play never see e-mails or IPs. Privacy policy on aao285.gg (registrant is a Polish
  company, GDPR applies).
- The super-admin console runs as its own small service; game services keep no infrastructure permissions. Restarts
  of game services go through a narrow, whitelisted helper (only `systemctl restart aac-game@*` and similar).

## 6. Build order

1. **Foundation**: roles + permissions + caps in the account store, audit log, bans and mutes enforced at login,
   chat and game join; Owner role for zibi.
2. **Staff tools on play**: Staff tab, chat moderation, jacket actions, report queue, announcements banner.
3. **In-game admin**: staff auto admin-login on our servers, live server view, in-game kick/ban/message.
4. **admin.aao285.gg**: separate login with 2FA, dashboard, staff & roles, audit log, players (full), servers,
   infrastructure (restart, backups), settings.
5. **Extras**: appeals, sanctions ladder hints, Discord webhook for new reports, 2FA for play staff, alerts.

## 6a. Status (2026-11-03)

Built on admin.aao285.gg: separate login with 2FA, step-up 2FA for dangerous actions, optional IP allowlist,
dashboard with alerts, players (full: search, roles, VIP, bans with reason codes, notes, rename, temporary password,
sign out everywhere, data export, delete), staff & roles overview, sanctions (bans), reports, chat moderation and
announcements, game servers with logs, tracker, audit log with filters and export, console sessions.
Not built yet (no backend): staff tools on play, warnings/mutes/kicks, appeals, ban scopes, infrastructure actions
(deploy, backups, maintenance mode), content & settings, feature flags, emergency lock of staff powers.

## 6b. Status (2026-11-03, later): staff tools on play

Built (staff.py, chat.py, dm.py, gif.py, launcher chat): staff on play.aao285.gg hide (soft) and delete chat messages,
mute and unmute with a length and reason, open a staff card (role, joined, honor, current mute/ban, last sanctions,
report counts for Moderator+), temporary/permanent bans within the caps, and Head Admin / Owner change roles (account
password asked again). Powers and caps in staff.py (PERMS, CAPS, ASSIGN): Chat Moderator mute 24 h; Moderator mute and
ban 7 days; Game Admin 30 days + announcements; Head Admin permanent + roles up to Game Admin; Owner also Head Admin.
Owner is never assigned from play (only the admin console). Every action goes to aa-audit.jsonl with via=play and shows
in the admin console (audit, player history, sanctions incl. mutes); console actions (mute, hide, DEV mark) show on play.
Badges: MOD green, ADMIN blue, OWNER and "AAO285 DEV" red (dev flag, set by AAC_OWNER at start or in the console).
Not built yet: Staff tab with the report queue on play, warnings, kicks, slow mode, word filter, appeals.

## 6c. Status (2026-11-03, evening): console restyle

admin.aao285.gg now uses the play launcher's look 1:1 (tokens, fonts, flags, map pictures, AAO285 logo and emblem
copied from launcher/ by work/input-probe/sync-admin-assets.py; `--check` runs in npm test): hub menu on the left,
top bar with player search, language (EN/PL, strings-pl.json) and the admin chip, glass panels, server-browser rows,
pickers, modals with the step-up field, toasts, the hub entry and section animations. Sections: Dashboard, Players
(accounts, player reports, sanctions, tracker; player card with clan, honor, flag, bug reports), Servers (cards with map
picture and round time, control drawer, logs, services, authorized servers), Bug reports, Chat moderation, Clans (new:
list, members, activity, rename, disband with step-up), Staff & roles, Audit log (CSV formula-safe), Settings
(language, sessions, sign-in history, access policy, keyboard). Old hashes (#reports, #sanctions, #tracker, #security)
still work.

## 7. Decisions for the owner

- Role names and colours (MOD / ADMIN / OWNER shown in chat and scoreboard?).
- Caps per role (mute 24 h, ban 7 d / 30 d / permanent as proposed?).
- Should staff tags be visible to players (deterrence) or hidden (undercover moderation)?
- A second super-admin besides the owner, or owner only?
