# Cloudflare in front of AAO285 (plan, 5 Nov 2026)

Goal: hide the web part (aao285.gg, play, admin) behind Cloudflare. It then absorbs HTTP floods and bad bots and adds a
WAF, while players keep the real address behaviour our backend needs (rate limits, bans, PAC).

## What Cloudflare can and cannot carry

| Traffic | Through Cloudflare (free plan)? | Notes |
|---|---|---|
| aao285.gg, www | yes (proxied, orange cloud) | static site |
| play.aao285.gg: launcher, API, `/net` WebSocket relay, `/raw-files` game files | yes | WebSockets work on every plan. Keep the files' own cache headers; large `.u`/`.utx` files are fine (under 512 MB each). |
| admin.aao285.gg | yes | add a Cloudflare Access rule (free up to 50 users) in front of it as a second gate |
| Native UDP game ports 1716-1730, 8777-8790 (ArmyOps.exe, Classic) | **no** | UDP proxying is Spectrum, a paid add-on. Native players need a name that points straight at the VDS. |

So native players get their own **DNS-only (grey cloud) name**, `game.aao285.gg` → 83.168.68.126. That name shows the
VDS address, as the UDP game ports always do. HTTP to that address is refused after the origin lock (step 5), so the
web part cannot be attacked around Cloudflare. A volumetric UDP flood still needs the hosting provider's DDoS filtering
(ask SkillHost what is included). A second IP only for the game ports would keep the web IP fully private.

## Steps (owner: Cloudflare account; PC/MAC: server side)

1. **Cloudflare account, add the zone aao285.gg** (free plan). Cloudflare imports the DNS records. Check them:
   - `aao285.gg`, `www`, `play`, `admin`: A 83.168.68.126, **proxied**.
   - `game`: A 83.168.68.126, **DNS only**.
   - Mail records (MX, SPF, DKIM, DMARC for no-reply@ / admin@) must stay exactly as they are, **DNS only**.
2. **Server side before the switch (safe at any time):**
   - Install `deploy/cloudflare/aac-cf-ips.sh` as `/opt/aac/bin/aac-cf-ips.sh` and run it once.
     - It writes `/etc/nginx/conf.d/aac-cloudflare-realip.conf`: `set_real_ip_from` for Cloudflare's published ranges and `real_ip_header CF-Connecting-IP`.
     - nginx then passes the player's real address in `X-Real-IP` as before. Only requests that come from Cloudflare may set it, so a direct visitor cannot fake it.
     - It also adds a weekly cron that refreshes the ranges.
   - Set `AAC_PUBLIC_HOST=game.aao285.gg` for aac-launcher. Native players and the match lobby then show `game.aao285.gg:<port>`. Native clients already take the address from `nativeAddress`.
3. **SSL/TLS in Cloudflare:**
   - Mode **Full (strict)**. The Let's Encrypt certificates on the VDS stay valid.
   - Certbot renews over HTTP-01 on `/.well-known/acme-challenge/`, which still works through Cloudflare.
   - Enable "Always Use HTTPS" and minimum TLS 1.2. HSTS is already sent by nginx.
4. **Switch the nameservers** at the domain registrar to the two Cloudflare gives you. Wait until Cloudflare shows "Active".
   - Test: sign-in, Join from the browser (WebSocket `/net`), game file download, the desktop app, the XP launcher, and a native join on `game.aao285.gg:1716`.
5. **Origin lock:** run `aac-cf-ips.sh --lock`.
   - Ports 80/443 then answer only Cloudflare's ranges. SSH and the UDP game ports are unchanged.
   - `--unlock` reverts it.
   - Optional extra: "Authenticated Origin Pulls" (Cloudflare's client certificate, checked by nginx).
6. **Cloudflare rules (free plan):**
   - WAF managed rules: on.
   - Rate limiting rule: `/api/login`, `/api/register`, `/api/admin/login` at 20 requests per minute per IP, then block for 10 min. nginx and the backend keep their own limits too.
   - **Bot Fight Mode: off.** It would challenge the desktop app, the XP launcher (mbedTLS) and our game servers' API calls, which cannot solve a browser challenge.
     - If bots become a problem, use a custom rule with a "skip" for `/api/` and `/net`.
   - Cache rule: `/raw-files/*`, `/assets/*`, `/downloads/*`, respecting origin cache headers. HTML and `/api/*` are never cached (default).
   - Under Attack mode only by hand during an attack. It breaks the apps for its duration.
7. **Game servers** call `http://127.0.0.1:8767` directly (tracker, honor, matchmaking), so they never go through Cloudflare. Nothing to change there.

## Checks after the switch

- `curl -sI https://play.aao285.gg | grep -i cf-ray` shows a Cloudflare response.
- The launcher's sign-in backoff and the PAC records show real player IPs, not 172.64.x / 104.x Cloudflare addresses. Check one test sign-in in the admin console audit log.
- The native server list shows `game.aao285.gg:<port>`.
- `crossOriginIsolated` is still true in the browser game (COOP/COEP headers pass through Cloudflare unchanged).
