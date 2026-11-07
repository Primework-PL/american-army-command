# Discord for AAO285.gg

The Discord server "AAO285.gg" (id 1566948590142881822, created by the owner, 9 members on 7 Nov 2026) is the
community home next to the game: the place aao25.com's forum is for 25Assist (news, support, honor claims, clans and
scrims, anti-cheat, maps, lounge), but laid out for Discord and wired to our backend. One bot application does three
jobs: the layout build (`discord_setup.py`), the backend's posts (`discord_notify.py`, webhooks) and the Claude Code
Discord channel (the owner talks to the project assistant from Discord).

## 1. The layout (`work/input-probe/discord_layout.py`), v2 of 7 Nov evening

Owner's decisions (voice note 17:26): no PROJECT, no INTERNATIONAL, no #roles, no patch-notes/dev-log (one
`🧾│changelog` fed by latest.json), ban-appeals under SUPPORT, `🎫│tickets` forum in STAFF (one thread per bug report,
player report and account review, opened by the bot with the bot token), `💬│staff-room` + `🤖│claude` open to the
**💻 Developer** role (community devs ask Claude about the architecture/security, no code; docs/DEV-CHANNEL-LOG.md),
roles **⭐ Staff AAO285** (red, every play staff role, automatic) and **🔧 Dev AAO285** (red, by hand), an info post
pinned in every text channel (forums get a "📌 Read me first" thread), `🟢│server-status` pings "N players on X ·
map" from 2 players (per server, 30 min cool-down, again on +4), `🛡️│anti-cheat` also gets every staff ban, ranked
results carry the map thumbnail (aao285.gg/assets/maps). `discord_setup.py` deletes what left the layout
(`REMOVED_ROLES` when nobody holds them, `REMOVED_CHANNELS` when empty). Table below = the first layout, kept for
the history; the file is the truth.

### 1.0 First layout (7 Nov afternoon)

| Category | Channels | Who writes |
|---|---|---|
| 🏛️ HEADQUARTERS (read-only) | 📜-rules, 👋-welcome (permanent invite), 📢-announcements, 🧾-patch-notes, ⬇️-downloads, 🎖️-roles | Command, Staff, the bot |
| 📡 LIVE (read-only) | 🟢-server-status (board edited every minute), 🏆-ranked-results, 🛡️-anti-cheat (PAC bans), 📅-events | the bot, Staff |
| 🎖️ BARRACKS | 💬-general, 🎮-looking-for-game, 🪖-introductions, 🏳️-clans (forum), ⚔️-matches-and-scrims (forum), 📸-media, ☕-mess-hall | everyone |
| 🛠️ SUPPORT | 🆘-support (forum, platform tags), 🐛-bug-reports (forum), 💡-ideas (forum), 🎖️-honor-claims (forum), 🖥️-server-hosting (hosts + staff) | everyone |
| 🗺️ PROJECT | 🧪-dev-log, 🗺️-maps-and-mods, 🤝-ban-appeals (forum) | everyone, devs post in dev-log |
| 🌍 INTERNATIONAL | 🇵🇱-polska, 🇩🇪-deutsch, 🇳🇱-nederlands, 🇨🇿-cesky, 🇭🇷-hrvatski, 🇪🇸-espanol, 🇫🇷-francais (the site's 8 languages) | everyone |
| 🔊 VOICE | Lobby, Squad Alpha / Bravo / Charlie, Match Room 1 / 2, AFK | everyone |
| 🔒 STAFF (hidden) | staff-chat, staff-alerts (bot), staff-updates (Discord's moderator notices), claude (Claude Code) | Command, Staff, Developer, the bot |

Roles, top down: **Command** (admins, red), **Staff** (moderators: kick, ban, time-out, clean up), **Developer**,
**Server Host** (authorized third-party servers), **VIP** (gold, like the in-game chip), **Veteran** (claimed an
AATracker account), **Clan Leader**, **Soldier** (read the rules), **Bot**. Everyone else is a recruit (@everyone).
The rules (ROE, seven points, "Hooah") and the welcome text (play, downloads, status, support, honor claims, clans)
are posted and pinned by the setup when those channels are empty; both texts live in `discord_layout.py`.

Forum channels and announcement channels need Discord's **Community** mode. The setup enables it itself (it needs
the rules and the staff-updates channel, which it creates first). If Discord refuses, the forums are created as
plain text channels and the script says so; enable Community in Server Settings and run it again (a text channel
cannot be turned into a forum afterwards: delete the placeholder, the script recreates it as a forum).

## 1a. Roles from the account (`discord_roles.py`, 7 Nov)

A player who linked Discord (Sign in with Discord, or Edit profile > Link Discord; `/api/oauth/discord/start?link=1`,
identity stored in `user['identities']['discord']` = the Discord user id) gets roles automatically and kept current:
**Soldier** (every linked account), the honor tier **Enlisted** (20-49) / **NCO** (50-99) / **Officer** (100-109) /
**General** (110), **VIP**, **Veteran** (claimed AATracker account), **Clan Leader**, **Staff** (chat_mod, moderator)
or **Command** (game_admin, head_admin, owner). Developer, Server Host and hand-made roles are never touched
(`discord_layout.AUTO_ROLES`). One sync right after linking, then a pass every 10 minutes over every linked account;
unchanged accounts cost no request. Needs `outputs/discord.json` `"bot": {"token"}` (set-discord.sh writes it).
Channel names use the `│` separator after the emoji (Discord does not allow spaces in text channel names).

## 2. What the backend posts (`discord_notify.py`, wired in `serve-isolated.py`)

| Where | What | From |
|---|---|---|
| #server-status | one board message, edited in place every minute: each public server with flag, map, players / slots, native address, player names; "X is online / went offline" lines | `_board_servers()` ticker |
| #ranked-results | every finished ranked match: mode, map, score, both teams with kills/deaths and Elo change, region | `MM.server_event` result |
| #anti-cheat | PAC permanent bans (same line as the red lobby message) | `pac.py _announce` |
| #announcements | staff announcements from the admin console (chat announce) and maintenance countdowns | `admin.py`, `maintenance.py` |
| #clans | a new clan: tag, name, leader, country, open / invitation, its Discord | `/api/clans create` |
| #staff-alerts (hidden) | new bug reports, player reports (with "evidence attached"), accounts waiting for review | `/api/bugs`, `/api/report`, `review.pending` account event |
| #patch-notes, #dev-log | `DISCORD.patch_notes(version, text)` / `DISCORD.dev_log(text, by)` for the deploy scripts (not called yet) | |

All of it goes through webhooks (no gateway, no bot process to keep alive); posts are queued, one worker thread
sends them, Discord's 429 answers are honoured, mentions are always disabled, content is cut to Discord's limits.
Without `outputs/discord.json` every call is a no-op (like Mail). The file is re-read within 30 s when it changes.
`DISCORD.status()` gives the admin console what is wired and what failed.

## 3. Owner steps (once)

1. **Create the bot application**: https://discord.com/developers/applications > New Application "AAO285".
   - *Bot*: Reset Token (copy it, it shows once). Turn on **Message Content Intent** and **Server Members Intent**
     (the Claude Code channel reads messages). Public Bot: off.
   - *OAuth2*: add the redirect `https://play.aao285.gg/api/oauth/discord/callback` (the same application serves
     "Sign in with Discord", `set-oauth.sh` takes its Client ID and Secret; not configured yet).
   - Invite the bot to the server with Administrator for the build (narrow it afterwards if you like):
     `https://discord.com/oauth2/authorize?client_id=<APPLICATION ID>&scope=bot%20applications.commands&permissions=8`
   - In the server: Server Settings > Roles: drag the bot's own role above Command (a bot can only manage roles below its own).
2. **Build the server** on the VDS (as root): `/opt/aac/bin/set-discord.sh --dry-run` shows the plan, then
   `/opt/aac/bin/set-discord.sh` builds it, prints the permanent invite and writes `outputs/discord.json`. Run it
   again whenever `discord_layout.py` changes; it never deletes anything.
3. **Permanent invite** (done 7 Nov): `https://discord.gg/seBRugCdmt`, in `launcher.js` (`PROJECT_LINKS.discordInvite`),
   the site, the mail templates and the footer QR. If it ever changes: replace the code everywhere and regenerate
   `site/assets/img/discord-qr.png` (python3 `qrcode` module, logo in the middle, see DEVICE-LOG 7 Nov 15:30).
4. **Claude Code in Discord** (on the MAC, the Claude Code Discord plugin): `/discord:configure <the same token>`,
   restart the session (`/reload-plugins`), DM the bot on Discord, approve the pairing code with
   `/discord:access pair <code>`, then `/discord:access policy allowlist` so nobody else can reach it. The plugin
   answers DMs and the channels you opt in (#claude in the STAFF category is meant for it).
5. Server Settings > Community > Onboarding: a "read the rules" question that gives **Soldier**, and language /
   platform questions for 🎖️-roles (Discord's own onboarding does this without code).

## 4. Later

- A web forum next to Discord (the owner wants both): Discord forums are the forum for now; a site forum
  (aao285.gg/forum) is a separate task, to be planned when Discord runs.
- Role sync: done (1a). Sign in with Discord needs the OAuth client secret on the VDS (`set-oauth.sh`).
- Slash commands (`/servers`, `/player <name>`) would need a gateway or interactions endpoint; not planned yet.

Tests: `python3 test-discord.py` (layout, setup against a fake Discord API, notify with a fake transport).

## 5. The bot process (`deploy/vds/discord-bot/bot.mjs`, 7 Nov evening)

The backend posts through webhooks and needs no connection. What needs a live gateway runs as `aac-discord-bot`
(systemd, user aac, Node + discord.js, token from /etc/aac/discord.env):
- **Welcome**: every new member gets one short line in `👋│welcome` (12 America's Army style greetings, random, never
  the same twice in a row) and the backend is told (`POST /api/discord/joined`, tracker key) so a member whose
  play account is already linked gets his roles within seconds.
- **Ban appeals as tickets**: `/appeal` anywhere, or the "Open an appeal" button pinned in `🤝│ban-appeals`, opens a
  Discord form (player name, server + when, what the ban says, why it was wrong). The answers become a thread in the
  staff `🎫│tickets` forum (tags Appeal + Open), the player gets a DM "received". Staff answer with `/reply <text>`
  inside the thread (DM to the player) and end it with `/close lifted|upheld|done` (DM with the outcome, Done tag,
  archived). `/link` explains how to link the play account.
- Install / update: `rsync -a deploy/vds/discord-bot/ aao285:/opt/aac/discord-bot/ && ssh aao285 /opt/aac/discord-bot/install.sh`.

## 6. What the roles mean (owner's question, 7 Nov)

Everything below Staff is automatic and comes from the play.aao285.gg account once it is linked (Edit profile >
Link Discord, or Sign in with Discord). Nobody gives these by hand, nobody loses them by hand; they follow the
account every 10 minutes and right after linking or joining.

| Role | Means | Comes from |
|---|---|---|
| (no role) | A recruit: on the Discord, account not linked yet | joining |
| 🥾 Soldier | Has a linked play.aao285.gg account: part of the game community | the link |
| 🎽 Enlisted | Honor 20-49 (Private to Corporal in the game's rank table) | honor level (tracker) |
| 🪖 NCO | Honor 50-99 (Sergeant to Sergeant Major) | honor level |
| 🎖️ Officer | Honor 100-109 (Lieutenant, Captain, Major) | honor level |
| 🌟 General | Honor 110, the top of the table | honor level |
| 🏅 Veteran | Claimed an original AATracker account: played 2.8.5 back in the day, honor imported | the claim |
| 💎 VIP | Supporter status on play (vip.py, given by an admin for a donation; no gameplay advantage) | play VIP |
| 🏳️ Clan Leader | Leads a clan registered on play | clans.py |
| ⭐ Staff AAO285 | Any play staff role (chat mod, moderator, game admin, head admin, owner) | play role |
| 🔧 Dev AAO285, 💻 Developer, 🖥️ Server Host | By hand (Server Settings > Members) | the owner |

Honor 10-19 (Recruit in the game) has no tier role: such a player is a Soldier only. The tiers map the game's own
13 ranks onto 4 groups so the member list stays readable; the exact rank is on the player's jacket on play.
