# AAO285 security review and hardening (2026-11-03)

Scope: play.aao285.gg (launcher, API, game files, UDP relay `/net`), admin.aao285.gg, aao285.gg, the game servers
`aac-game@pl1/pl2`, and the VDS 83.168.68.126 itself. Why now: the owner was thrown to the menu during play. That was a
deploy restart, not an attack, but he asked for real protection.

What it was checked against:

- OWASP ASVS 4.0 (V2 authentication, V3 sessions, V4 access control, V5 validation/encoding, V12 files, V13 API,
  V14 config).
- OWASP Top 10 2021 and the API Security Top 10 2023: API2 broken authentication, API4 unrestricted resource
  consumption, API8 misconfiguration.
- OWASP cheat sheets for passwords, CSRF, session cookies, WebSockets and HTTP headers.
- The usual game-hosting threats: UDP floods, reflection/amplification, relay abuse, and stats cheating.

Severity: **High** means it can be used today by anyone on the internet to hurt players or the service. **Medium**
needs a bit more (a victim's click, a sustained flood) or hurts less. **Low** is defence in depth.

## Findings and what was done

| # | Sev | Finding | Status |
|---|-----|---------|--------|
| 1 | High | **Relay `publish` open to anyone.** Any `/net` client could open any UDP port on 0.0.0.0, including taking over 1716/1717/8777. The relay binds with SO_REUSEADDR, and the last bind wins, so this hijacks native PC players' traffic to our servers. Repeated publishes leaked sockets and threads without limit, and fake servers had no per-address cap. | **Fixed** (udp_relay.py). Only the firewall's game ports (1716-1730, 8777-8790, before offset) can be opened. A port held by another server is not taken over, not even by our own servers on this machine (since 4 Nov: pl1 and pl2 both on 1716 sent native players to the last one bound; every server now has its own ports, native-ports.mjs, and the relay binds without SO_REUSEADDR). A re-publish replaces the server's own socket. At most 3 published servers per address. |
| 2 | High | **No brute-force limit on player sign-in or sign-up.** Each attempt costs a 600k-round PBKDF2, so this allowed both password guessing and a CPU-exhaustion DoS. Mass sign-up also rewrote the 375 KB accounts file every time. | **Fixed.** `ratelimit.py`: per address, 5 free failures in 15 min, then exponential backoff up to 15 min. Per account from any address, 30 free failures, then at most 60 s, so nobody can lock a player out for long. Sign-up: 10 accounts per hour and 30 per day per address. nginx adds 10/min (burst 10) on `/api/login`, `/api/register` and `/api/admin/login`. fail2ban bans for 1 h an address that hits that limit 20 times in 10 min. |
| 3 | Medium | **CSRF protection was only SameSite=Strict on most play POSTs** (settings, password, rename, chat, DM, staff actions, report, friends...). Only clans and bugs checked Origin. | **Fixed.** One check in `do_POST` for every `/api/` POST. It refuses a foreign `Origin`, `Sec-Fetch-Site: cross-site`, and any non-JSON body (HTML forms cannot send JSON). Exempt: `/api/tracker` (game servers, needs the server key) and `/api/admin/` (has its own `X-AAC-Admin` header check). |
| 4 | Medium | **Session cookies without `Secure`.** | **Fixed.** `aa_session`, `aa_pending` and `aa_oauth` get `Secure` when nginx says HTTPS (`X-Forwarded-Proto`). Local http development is unchanged. The admin cookie already had it. |
| 5 | Medium | **Relay amplification and floods.** Every broadcast is copied to every player. There was no datagram rate limit, no per-address socket limit, and no Origin check on the WebSocket. | **Fixed.** Token buckets per source: 3000 datagrams/s per player socket, 20000/s per published server, 300/s per native PC client, 20 broadcasts/s. Excess is dropped and counted in `stats.limited`. At most 32 `/net` sockets per address. A foreign `Origin` gets 403. Our own servers (loopback, no `X-Real-IP`) are not limited. |
| 6 | Medium | **Native UDP gateway with forged sources.** Every new source address created a virtual client (no limit), and the idle sweep ran over all peers on every datagram, so a spoofed flood could exhaust memory and CPU. | **Fixed.** At most 512 native peers per port and 8 per source IP. The sweep runs at most once a second. Native peers are rate-limited (#5). |
| 7 | Medium | **`/__test-result` is public and writes a file per run id**, up to 1 MB each, without limit (disk fill). | **Fixed.** Only the newest 300 `browser-init-*.json` are kept. The endpoint stays because the game posts there. |
| 8 | Medium | **Missing security headers on play and aao285.gg** (no HSTS, no anti-framing, no Referrer/Permissions-Policy, no CSP). In nginx, `add_header` inside a location drops the server-level headers, so most play files had no `nosniff` either. | **Fixed.** `snippets/aac-play-headers.conf` is included in every play location: HSTS 1 year, `X-Frame-Options SAMEORIGIN`, Referrer-Policy, Permissions-Policy (microphone and clipboard stay allowed), and CSP `frame-ancestors 'self'; base-uri 'self'; object-src 'none'`. COOP/COEP/CORP are kept, and `crossOriginIsolated` was checked as true. aao285.gg gets a full CSP (`script-src 'self'`, connect/img to play), HSTS and DENY framing. The home page and Tracker were checked in Chrome with no violations. admin had these already and now also has Permissions-Policy. |
| 9 | Medium | **Root helper `aac-control` followed symlinks.** It writes and chowns `/opt/aac/servers/<id>.env`, a directory owned by `aac`. A compromised `aac` user could plant a link and make root write to or chown any file. | **Fixed** and installed: `O_CREAT\|O_EXCL\|O_NOFOLLOW`, and `chown(follow_symlinks=False)`. |
| 10 | Medium | **No backups** of `/opt/aac/repo/outputs` (accounts, stats, chat, DMs, admins, audit). | **Fixed locally.** `/opt/aac/bin/aac-backup` runs daily at 04:17 UTC from `/etc/cron.d/aac-backup`. It writes `/var/backups/aac/aac-<date>.tar.gz` (root-only, 14 days kept) covering outputs, server env, `/etc/aac`, nginx, the systemd units and letsencrypt. **These backups sit on the same disk**: see owner decisions. |
| 11 | Low | **Data files were mode 644** (inside a 700 directory). | **Fixed.** chmod 600, plus a `UMask=0077` drop-in for aac-launcher (`deploy/systemd/aac-launcher-20-security.conf`). |
| 12 | Low | **`/api/net/status` was public.** It lists every virtual address, traffic pairs and server configs. | **Fixed.** nginx allows it only from 127.0.0.1 (dev runners and the SSH tunnel entrance still work). |
| 13 | Low | Usernames, avatars, GIF URLs, clan Discord links and chat links are validated server-side. A separate read-only XSS audit of every innerHTML/href sink found **no unsafe sink**. The launcher builds the DOM with `textContent`, and admin and site escape `& < > " '`. | OK, nothing to fix. Rule for new code: never put data in `innerHTML` without `esc()`. |
| 14 | Low | The admin console's audit CSV export does not neutralise a leading `= + - @` (formula injection when opened in Excel). | Fixed 2026-11-03 (admin restyle): cells starting with = + - @ tab or CR get a leading `'` in admin.js. |
| 15 | Low | Changing the password does not sign out other sessions. Session tokens are stored in clear in `aa-accounts.json`. | **Fixed 5 Nov 2026.** Sessions, game tickets, OAuth sign-up tokens and admin console sessions are stored only as SHA-256 of the token (old clear tokens migrated on start, cookies keep working). A password change ends every other session of the account. |
| 16 | Low | OAuth builds `redirect_uri` from the `Host` header, and nginx's play block is the catch-all `_`. Google and Discord only accept registered URIs, so this cannot be exploited. | OAuth is not configured on production (providers off). `AAC_BASE_URL=https://play.aao285.gg` to be set with it (oauth.py already uses it). |
| 17 | Low | systemd reads `EnvironmentFile=/opt/aac/servers/%i.env` as root from an aac-owned directory, so a planted symlink could hand root-readable text to the aac process. | Open (recommendation). Make `/opt/aac/servers` root-owned and writable only through aac-control. |
| 18 | Info | Non-official servers can still *name* themselves "Official Server #1". | Labelled "Unauthorized" by the server-classes work (docs/SERVER-CLASSES.md). Not duplicated here. Refusing "Official" in non-official names is a possible next step there. |

Already good, verified:

- **SSH:** effective config is key-only (`passwordauthentication no`, `permitrootlogin without-password`) and the fail2ban sshd jail is on.
- **Firewall (ufw):** deny incoming by default. Open: 22, 80, 443/tcp and 1716-1730, 8777-8790/udp. Only the relay listens on UDP (each game server's public ports: pl1 1716/1717/8777, pl2 1718/1719/8778, mmN 1718+2N/1719+2N/8778+N). The backend listens on 127.0.0.1:8767 only, and the test entrance on 127.0.0.1:8081. Nothing else is exposed, so no firewall change was needed.
- **Updates:** unattended-upgrades is active and certbot.timer is active.
- **Passwords:** PBKDF2-SHA256 with 600k iterations and a 16-byte salt (OWASP 2023 minimum). Constant-time compare. Minimum 8 characters for players, 12 for admins.
- **Admin console:**
  - own cookie (`Path=/api/admin`, HttpOnly, Secure, Strict, 8 h, 1 h idle)
  - lockout after 5 failures per name and per address
  - step-up (password) for dangerous actions
  - audit log
  - optional IP allowlist `AAC_ADMIN_ALLOW`
  - strict CSP
  - only on the admin host; play's nginx returns 404 for `/api/admin/`
- **Uploads:** GIFs are only references to GIPHY media URLs (no upload). Bug screenshots are at most 700 KB, type-checked and served with `nosniff` and `default-src 'none'`. Avatars are at most 200 KB as png/jpeg/webp data URLs. Request bodies are capped at 1 MB in the backend and 2 MB in nginx.
- **Chat/DM/bugs/GIF search** already have per-player rate limits.
- **Game servers** have no open ports of their own: they reach players only through the relay. The control channel is HTTP on 127.0.0.1 with an HMAC key derived from the server key (server-control.mjs). `/api/game/identity` and `/api/tracker` need the key.
- **Secrets:** none found in git history (key-shaped strings, `.env`, `.pem`, account/oauth files). `.gitignore` covers `.env*` and `outputs/`. `/etc/aac/tracker.env` is `640 root:aac`, `aa-admins.json` is 600. Keys are only in environment files.
- **Anti-cheat basis:**
  - Stats are server-authoritative: the game server reports, and clients never post stats.
  - Only official and authorized servers count (`/api/tracker` key + class, docs/SERVER-CLASSES.md).
  - Players cannot spoof their relay source address, because the relay stamps it.
  - Game tickets are one-use and expire in 10 minutes.

nginx limits also added: the API and `/net` get 30 requests/s per address (burst 200) and at most 64 concurrent;
`/api/admin/` gets 30/s (burst 100). Over the limit is 429. The limits are generous for a LAN party behind one router.

## Audit 5 Nov 2026 (community questions: database, password hash, anticheat, data collection)

Public answer page: **aao285.gg/security/** (EN + PL; other languages show the English text). Also
`/.well-known/security.txt`. The privacy policy (PAC paragraph) was updated to match.

| # | Sev | Finding | Status |
|---|-----|---------|--------|
| 19 | Medium | Session tokens in clear in aa-accounts.json and aa-admin-sessions.json (#15) | **Fixed**: SHA-256 only, migration on load; password change ends other sessions (test-accounts.py, test-admin.py). |
| 20 | Medium | PAC stored raw MAC addresses | **Fixed**: kept as `mac:` + HMAC-SHA256(guidKey, MAC)[:24]; existing logins and MAC net bans migrated on load; bans and staff MAC lookups still match (test-pac10.py). |
| 21 | Medium | PAC sign-in/visit records (with IP) had no time limit (only a 50,000 cap) | **Fixed**: dropped after 180 days (`AAC_PAC_KEEP_DAYS`); net bans keep what they cover. |
| 22 | Medium | Desktop PAC ran `tasklist /V` (every window title on the PC was read, titles of matches were sent) | **Fixed in desktop/src/pac.js** (image names only, no title in the finding). Ships with the next desktop release. |
| 23 | Low | Staff PAC lookups (IPs, MACs, machine ids, e-mail) were not audited | **Fixed**: pac.lookup / pac.profile written to the audit log with the staff name and IP. |
| 24 | Low | aa-mail.json was 664 | **Fixed** on the VDS (600). |
| 25 | Low | Machine id hash uses a public prefix (`aao285-pac:`) | **Fixed 5 Nov**: the server stores `hw:` + HMAC-SHA256(guidKey, value)[:40]; logins, detections, hardware bans and net bans migrated on load (213 records). |
| 26 | Info | Releases not code-signed; `latest.json` SHA-256 comes from the same server | Open (owner: certificate). Plan: sign releases and latest.json with an offline key. |
| 27 | Info | No Cloudflare / DDoS filtering for the web part | Plan in docs/CLOUDFLARE.md; `work/input-probe/deploy/cloudflare/aac-cf-ips.sh` (real IP behind Cloudflare, origin lock). Needs the owner's Cloudflare account + nameserver switch. |

| 28 | Info | Player data in flat JSON files (community: "not even a database?") | **Done 5 Nov**: accounts, sessions, PAC, stats in SQLite `aac.db` (datastore.py: WAL, synchronous=FULL, one transaction per save, changed rows only, 600, 6-hourly snapshot `aac-snapshot.db` for the file backup). Phase 2 done the same day: chat, DMs, clans, matchmaking, bugs, reports, comments, suggestions (list items one row each). Still JSON: admin accounts/sessions, mail settings, oauth (configuration). |

Verified facts used on the public page: TLS 1.0/1.1 refused, 1.2/1.3 accepted on play.aao285.gg; data files 600 in a
700 folder owned by the service user; backups 700 root; session cookie HttpOnly, Secure, SameSite=Strict.

## Needs the owner's decision

1. **Admin 2FA is off** (`AAC_ADMIN_2FA=0`, your choice on 2026-11-03). Recommended: switch it back on. The admin panel can ban, delete accounts and control the servers, and a password alone is the weakest point left. Nothing was changed.
2. **Admin IP allowlist** (`AAC_ADMIN_ALLOW=<your home IP>,...` in aac-launcher.service). Cheap and strong, but you can only sign in from listed addresses (or through the SSH tunnel). Recommended if your IP is stable.
3. **Off-site backups:** the daily backup sits on the same VDS. Copy `/var/backups/aac` somewhere else, for example a nightly `rsync` pull from the MAC or a SkillHost backup space. The backup contains password hashes and the TLS key: keep it private.
4. **Reboot for a kernel update:** `/var/run/reboot-required` is set. A reboot drops all players for about 1 minute. Do it at a quiet hour.
5. **Full CSP with `script-src` on play:** not enforced yet. The launcher has one inline script (it needs a hash) and the game needs `'wasm-unsafe-eval'` and workers. This is the next step after one test session in Chrome (Report-Only first).
6. **Per-server keys:** both official servers share the tracker key, which also derives their control keys. A leak from one server is a leak for all. Separate keys per server, rotated when staff change.
7. **DDoS beyond the VDS:** these limits stop abuse from a few addresses. A real volumetric UDP/HTTP flood needs the provider's DDoS filtering (ask SkillHost what is included) or a proxy such as Cloudflare for the web part. The UDP game ports cannot go through Cloudflare's free plan.

## Files

- Code:
  - `work/input-probe/ratelimit.py`
  - `work/input-probe/serve-isolated.py`: the cross-site check, sign-in limits, Secure cookies, test-result cap
  - `work/input-probe/udp_relay.py`: admission, buckets, publish rules, native caps
  - `work/input-probe/test-security.py`
- Server config, in the repo under `work/input-probe/deploy/`:
  - nginx: `aac-play.conf`, `aac-play-headers.conf`, `aac-site-headers.conf`, `aac-proxy.conf`, `conf.d-aac-security.conf` (goes to `/etc/nginx/conf.d/aac-security.conf`), `sites-available-aac.conf`
  - `fail2ban/aac-nginx.conf`
  - `systemd/aac-launcher-20-security.conf` (UMask)
  - `aac-backup` (cron `/etc/cron.d/aac-backup`)
  - `aac-control.py`
- Backup of nginx before the change: `/root/nginx-backup-security-20261103/` on the VDS. The old root helper: `/root/aac-control.bak-20261103`.
