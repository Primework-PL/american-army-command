# PAC Anticheat 1.0 (4 Nov 2026)

Owner's brief:
- The anticheat is called **PAC Anticheat** (no "Predator").
- It has two kinds of bans: **PAC Anticheat** for cheating and **PAC Ban** for any other rule break.
- It is modelled on AntiCheat Inc's AA2 history site (history.anticheatinc.com), done in a modern way.
- Staff search players by name, GUID, 8-digit GUID, IP and MAC.
- Bans cover the whole IP and the MAC addresses.
- Every player has a status in the tracker plus a ban history, so players can see who is clean.

Earlier PAC layers stay in place: docs/PAC-PLAN.md covers files, process, settings and signatures. This document describes what 1.0 adds.

## Identity records (pac.py `record`)

**When a record is written:**
- sign-in and sign-up (`/api/login`, `/api/register`, OAuth callback);
- a page visit (`GET /api/me`, at most one new record per 10 minutes per IP and source);
- a game start (`/api/game-ticket`);
- the PAC check of the apps (`/api/pac/status`).

**What a record holds:**
- the IP address;
- from the apps only, the MAC addresses of the network cards: the desktop app reads them with `os.networkInterfaces`, the XP launcher with `GetAdaptersInfo`;
- the machine id: SHA-256 of `aao285-pac:` plus the Windows MachineGuid or the macOS platform UUID. The raw id never leaves the computer.

Records are kept in `aa-pac.json` under `logins`, the last 50,000.

## GUIDs
Every account has a **PAC GUID**: 32 hex characters, an HMAC of the account id with a random key kept in `aa-pac.json` (`guidKey`). It is stable and reveals nothing. The **8-digit GUID** is its last 8 characters, the same way PunkBuster GUIDs were shortened.

## Status (the tracker shows it on every jacket and in the PAC tab)
| Colour | Status | Meaning |
|---|---|---|
| blue | clean | no PAC Anticheat ban |
| red | cheater | a PAC Anticheat ban, ever (it stays red after the ban ends or is lifted, like ACI) |
| orange | linked | shares an IP, a MAC or a computer with a cheater (the owner's meaning; ACI used orange for bans by another anticheat organisation) |

## Bans
- **What a ban covers:** `pac_ban(name, kind, reason, days, by, net=True)` bans the account (accounts.ban `type`) and adds **net bans** for every IP, MAC and computer the account was seen with.
  - `anticheat` is permanent unless days are set, and puts the red PAC line in the lobby chat.
  - `ban` is the PAC Ban for anything else.
- **Automatic bans:** signature bans and the manual cheat ban (`manual_ban`) now also add the net bans.
- **Where net bans are enforced:** `gate` and `gate_check` stop sign-in, sign-up, OAuth sign-in, game tickets and the apps' PAC check from a banned IP, MAC or computer. The message names the reason and the end date.
- **Lifting:** `pac_unban` lifts the account ban, its net bans and its hardware bans. The ban history keeps the entry, marked `liftedAt`.

## Lookup
**Staff:** admin console, Players > PAC Lookup.
- Search types: auto detect, name, previous name, 32-digit GUID, 8-digit GUID, IP (a prefix works), MAC.
- The player profile shows:
  - GUIDs and the status;
  - names with their dates;
  - IP addresses, MAC addresses and computers, each with first seen, last seen and count;
  - linked accounts with what they share;
  - login history, ban history and net bans (each can be lifted);
  - a link to the player's detections.
- Ban buttons:
  - PAC Anticheat ban and PAC Ban (the "Also ban IPs and MACs" option is on by default);
  - Unban, which lifts the account, its IPs and its MACs.

**Public:** tracker, PAC tab, on play.aao285.gg and aao285.gg/tracker.
- Search by name (also earlier names), GUID or 8-digit GUID. The legend explains the three colours.
- The jacket's PAC panel shows the status, both GUIDs and the ban history: type, date, reason, permanent / until / lifted / ended, and "PAC" or "Staff".
- IPs and MACs are never public.

**API:**
- `GET /api/pac/search?q=`
- `GET /api/pac/player/<name>`
- `GET /api/admin/pac/lookup?q=&type=`
- `GET /api/admin/pac/profile?name=`
- `POST /api/admin/pac/pacban {player, kind, reason, days, net, code}`, which needs the step-up code
- `POST /api/admin/pac/unban {player}`
- `POST /api/admin/pac/netban/delete {id}`

The privacy policy (section 5, EN and PL) describes the PAC records and the public status. Tests: `test-pac10.py` and `test-pac.py`.

## Still open (bigger work)
- **Server-side enforcement in the game:** the native client and the browser `/net` relay are not tied to an account. The tracker credits stats by in-game name. Planned fix: a PAC heartbeat from the apps while the game runs, and the game server kicks players without a valid session.
- **"Only with a known MAC":** the owner's idea is that playing could require an app that sends a MAC. Today browser players have only an IP. It could become an option per server class (for example, tracked servers need the desktop app). Not built yet.
