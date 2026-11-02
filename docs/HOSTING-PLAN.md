# Hosting plan (aao285.gg)

Status: proposal by MAC, 2026-11-02, waiting for the owner's decisions (marked **Decide**).

## Server

- SkillHost VDS #14340, Wrocław: AMD Ryzen 9 7950X3D, 4 vCPU, 24 GB RAM, 275 GB NVMe, Ubuntu 24.04.
- IPv4 83.168.68.126, IPv6 2001:67c:b58:200::28e:1. Access: SSH key only (MAC key `~/.ssh/aac_server_ed25519`).
- Domain aao285.gg bought at GoDaddy; DNS stays at GoDaddy (A records to the server). No need to move it to dhosting.

## Addresses

| Address | What | Who |
|---|---|---|
| `aao285.gg` (+ `www`) | Game website: what the project is, news, download/how to play, Discord, Donate | everyone |
| `play.aao285.gg` | The launcher and the game in the browser (current launcher.html, API, game files, UDP relay) | players |
| `admin.aao285.gg` | Admin panel (players, servers, reports, chat, VIP, logs) | owner + admins only |
| `status.aao285.gg` (optional) | Public status page (servers up, players online) | everyone |
| UDP 1716/1717/8777 on the IP | Game traffic for native 2.8.5 clients (PC launcher) | players |

Why separate subdomains: the game needs cross-origin isolation headers (COOP/COEP) that would break ordinary website
embeds (YouTube, Discord widgets); the admin panel gets its own cookies, stricter security headers and can be closed
to the internet entirely; each part can move to another server later without changing player-facing links.

## Admin panel (`admin.aao285.gg`)

Built into the existing Python backend (accounts.py, reports.py, chat.py, stats_api.py) as a separate app on its own
subdomain, same data, no third-party "server panel" software.

- **Login**: only accounts with an admin role; password + two-factor codes (TOTP app); session cookie only for the
  admin subdomain; failed-login lockout; optional IP allowlist. Every admin action written to an audit log.
- **Roles**: owner (everything), admin (players, servers), moderator (reports, chat, kicks/temporary bans).
- **Players**: search, profile/jacket, name history, honor, VIP grant/extend (today `vip.py`), ban (time, reason),
  unban, password-reset link, merge accounts (today done by hand), online now, last IP/country.
- **Reports**: queue of player reports (cheat types, griefing, abuse) with status, notes, actions (warn/kick/ban).
- **Game servers**: list with players/map/ticks per second; start, stop, restart; change map and rotation;
  server password; message to all players; kick/ban from the running server (console commands); live log.
- **Chat**: recent messages, delete, mute.
- **Site content**: MOTD/news shown in the launcher and on the website; maintenance switch.
- **Monitoring**: CPU, RAM, disk, bandwidth of the VDS; alerts when a game server stops or drops below ~25 ticks/s.
- **Backups**: daily backup of accounts/stats/reports (plus SkillHost's own 3-day backups).

Operating-system administration stays on SSH (no cPanel-style panel on the game server: smaller attack surface,
more CPU for the game).

## E-mail (`@aao285.gg`)

Self-hosted mail on the game server is **not recommended**: a new server IP has no sending reputation (mail lands in
spam or is rejected), many hosts block port 25, it needs constant care (spam filtering, blacklists, updates) and a
mail server is a frequent attack target next to the game.

Recommended split:
1. **Mailboxes** (contact@, admin@, support@, your own): an external mail provider for the domain, set up with MX,
   SPF, DKIM and DMARC records at GoDaddy. Options: dhosting (the owner already uses it), Zoho Mail (free tier for a
   few users), Google Workspace or Microsoft 365 (paid, best deliverability), Migadu.
2. **Automatic mail from the game** (account confirmation, password reset, VIP receipts, report answers): a
   transactional mail service with the domain verified (Brevo, Resend, Postmark, Amazon SES). The backend sends
   through its API; a settings page in the admin panel holds the sender name/address and templates.

**Decide**: which mailbox provider (dhosting if the owner already pays for it; otherwise Zoho free).
If the owner insists on self-hosting: a separate small VPS with Mailcow or Stalwart, never on the game server.

## Order of work

1. Server base: updates, firewall (SSH, HTTP/HTTPS, game UDP), SSH key only, automatic security updates.
2. `play.aao285.gg`: nginx + HTTPS (Let's Encrypt), launcher backend and two game servers as systemd services,
   game files and accounts copied from the MAC, whole site behind a password at first.
3. Admin panel basics: login with 2FA, players, reports, servers (start/stop/restart), audit log.
4. `aao285.gg` website (static; can be designed in Lovable and exported).
5. E-mail: provider mailboxes + transactional mail for the launcher.
6. Monitoring, backups, status page.

## Open questions for the owner

- **Decide** mailbox provider (see E-mail).
- **Decide** who gets admin/moderator roles at the start (zibi = owner).
- **Decide** when the site stops being password-protected (game-file distribution rights, see device log).
- Note: "AAO" was the official abbreviation of America's Army: Operations; the domain is the owner's choice, a move
  to another domain later only needs new DNS records and certificates.
