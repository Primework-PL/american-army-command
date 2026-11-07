# AAO285 dedicated server (America's Army 2.8.5)

Run your own America's Army 2.8.5 server and have it listed on play.aao285.gg, in the AAO285 launcher and on
aao285.gg/servers. Players from the browser, from the AAO285 app and from the original game on PC all join it.
You keep full control: the machine, the files, the configuration, the admins. We only list the server and, with your
server key, count its stats. (Polish version below: *Wersja polska poniżej.*)

Guide online with pictures: https://aao285.gg/host/ · Questions: the `🖥️│server-hosting` channel on
https://discord.gg/seBRugCdmt or admin@aao285.gg.

## What you need

| | Minimum |
|---|---|
| System | Linux 64-bit (Ubuntu 22.04+, Debian 12), Windows 10/11 or macOS 12+ |
| CPU, RAM | 2 cores and 2 GB per server |
| Disk | 5 GB (the game files are 4.4 GB) |
| Node.js | 22 or newer (24 recommended): https://nodejs.org |
| Python | 3.8 or newer, only for `get-game-files.py` (Windows: python.org, tick "Add to PATH") |
| Network | a connection that stays up. **No ports to open**: players reach the server through the AAO285 relay |

## Steps

1. **Unpack** this zip where the server should live, for example `/srv/aao285` or `C:\aao285-server`. You get:
   `engine/` (the server), `get-game-files.py`, `start.sh`, `start.ps1`, `aao285-server@.service`, `server.env.example`.
2. **Get the game files** (once, about 4.4 GB, resumes if interrupted):
   ```
   python3 get-game-files.py
   ```
   They land in `./game`. Later, after a server update, run it again: it only downloads what changed.
   `python3 get-game-files.py --check` verifies the files. Already have a game root from another AAO285 server?
   `python3 get-game-files.py --from /path/to/that/game` copies instead of downloading.
3. **Make a server key** (free, takes a minute): sign in at https://play.aao285.gg → Downloads → *Host a server* →
   *New server key*. Give the server a name; the key is shown **once**. One key per server, up to three per account.
   The key makes your server **Authorized**: stats, honor and ranks count on it. Keep it secret; a leaked key can be
   revoked on the same page.
4. **Configure**: copy `server.env.example` to `server.env` and fill it in (name, map, key, options). Everything in
   that file has a comment.
5. **Start**:
   - Linux / macOS: `./start.sh`
   - Windows (PowerShell): `.\start.ps1`
   The log ends with `listed as "<your name>"` and `server class: Authorized · stats tracked`. The server is now in
   the list on play.aao285.gg. Type `quit` in that window to stop it; other console commands:
   `getall PlayerReplicationInfo PlayerName` (who is on), `admin RestartMap`, `admin Kick <name>`.
6. **Keep it running**:
   - Linux: `sudo cp aao285-server@.service /etc/systemd/system/`, edit the two paths in it, then
     `sudo systemctl enable --now aao285-server@main`. Log: `journalctl -u aao285-server@main -f`.
     A second server on the same machine: another folder (or another `server.env`) and `aao285-server@second`.
   - Windows: Task Scheduler → Create task → *At startup* → `powershell -File C:\aao285-server\start.ps1`.
   The server reconnects by itself after a network drop.

## server.env

| Key | Meaning | Default |
|---|---|---|
| `AAC_SERVER_KEY` | your server key from play.aao285.gg (Authorized, tracked). Empty = listed, not tracked | empty |
| `SERVER_NAME` | the name in the server list, up to 60 characters. Do not use "Official" or "AAO285" | `[TAG] My Server` |
| `MAP` | the start map, the `.aao` file name without the extension: `Bridge`, `Pipeline`, `Mountain_Pass`, `Urban_Assault`, `SF_Hospital`, `Insurgent_Camp`, `Weapons_Cache` ... | `Bridge` |
| `GAME` | the game type: `AGP_Gameplay.AGP_GameTeamObjective` (objectives), `AGP_Gameplay.AGP_GameMultiPlayer` | team objective |
| `OPTIONS` | extra URL options, e.g. `?MaxPlayers=16?GamePassword=secret` (a password shows a lock in the list) | `?MaxPlayers=24` |
| `RELAY` | the AAO285 relay. Leave it | `wss://play.aao285.gg/net` |
| `TICKRATE` | engine ticks a second (30, 64) | `64` |
| `AAC_ADMIN_PASSWORD` | the in-game admin password: players type it in the launcher's *Log in as administrator*; your AAO285 account with the same name gets admin rights automatically if you are listed as the operator | random |
| `AAC_GAME_ROOT` | where the game files are | `./game` |

Standard rules keep the server *tracked*: no MP cheats, no forced classes, only the original 2.8.5 packages, no
mutators. Anything else marks the server **modded** (listed, not tracked). Time limit, rounds, max players and the
password are normal options.

## Updates

A new server version appears at https://aao285.gg/downloads/ (and in the launcher's Downloads). Unpack it over the
old folder (your `server.env` and `game/` are not in the zip, so they stay), run `python3 get-game-files.py` once
more and restart. The `VERSION` file says which one you have.

## Problems

| Log says | Cause and fix |
|---|---|
| `Missing engine-exports.json` / `Missing startup.wasm` | `AAC_GAME_ROOT` points to the wrong folder, or step 2 did not finish: `python3 get-game-files.py --check` |
| `relay ... not reachable` | No internet, or `RELAY` changed. It must be `wss://play.aao285.gg/net` |
| `server class: Unauthorized` | No key, or a revoked key: make a new one on play.aao285.gg and put it in `server.env` |
| `server class: modded` | A non-standard option (cheats, forced class, extra packages): see the reasons in the log |
| Not in the list after 2 minutes | Look at the log's last lines; ask on Discord with those lines |
| `node: --stack-size` error | Node.js older than 22: update it |

Rules: the AAO285 Terms of Service and the Rules of conduct apply on every listed server. PAC Anticheat protects
all of them. A shared, sold or abused key is revoked.

---

# Serwer dedykowany AAO285 (America's Army 2.8.5) — po polsku

Postaw własny serwer America's Army 2.8.5 i miej go na liście w play.aao285.gg, w launcherze AAO285 i na
aao285.gg/servers. Wchodzą na niego gracze z przeglądarki, z aplikacji AAO285 i z oryginalnej gry na PC. Masz pełną
kontrolę: maszyna, pliki, konfiguracja, admini są Twoje. My tylko pokazujemy serwer na liście i, z Twoim kluczem
serwera, liczymy jego statystyki.

Poradnik z obrazkami: https://aao285.gg/host/ · Pytania: kanał `🖥️│server-hosting` na https://discord.gg/seBRugCdmt
lub admin@aao285.gg.

## Czego potrzeba

Linux 64-bit (Ubuntu 22.04+, Debian 12), Windows 10/11 lub macOS 12+; 2 rdzenie i 2 GB RAM na serwer; 5 GB dysku
(pliki gry to 4,4 GB); Node.js 22 lub nowszy (zalecany 24): https://nodejs.org; Python 3.8+ tylko do
`get-game-files.py`; stałe łącze. **Nie trzeba otwierać portów**: gracze łączą się przez przekaźnik AAO285.

## Kroki

1. **Rozpakuj** zip tam, gdzie ma mieszkać serwer, np. `/srv/aao285` albo `C:\aao285-server`.
2. **Pobierz pliki gry** (raz, ok. 4,4 GB, wznawia po przerwaniu): `python3 get-game-files.py`. Trafiają do
   `./game`. Po aktualizacji serwera uruchom ponownie: pobierze tylko to, co się zmieniło. `--check` sprawdza pliki,
   `--from /ścieżka/do/innego/game` kopiuje z posiadanego katalogu gry zamiast pobierać.
3. **Zrób klucz serwera** (za darmo, minuta): zaloguj się na https://play.aao285.gg → Downloads → *Host a server* →
   *New server key*. Nazwij serwer; klucz pokazuje się **raz**. Jeden klucz na serwer, do trzech na konto. Klucz
   robi z serwera **Authorized**: liczą się na nim statystyki, honor i rangi. Trzymaj go w tajemnicy; wyciek
   unieważnisz na tej samej stronie.
4. **Skonfiguruj**: skopiuj `server.env.example` do `server.env` i wypełnij (nazwa, mapa, klucz, opcje). Każde
   pole ma komentarz.
5. **Uruchom**: Linux / macOS `./start.sh`, Windows (PowerShell) `.\start.ps1`. Log kończy się na
   `listed as "<nazwa>"` i `server class: Authorized · stats tracked`. Serwer jest na liście. `quit` w tym oknie
   zatrzymuje serwer; inne polecenia konsoli: `getall PlayerReplicationInfo PlayerName`, `admin RestartMap`,
   `admin Kick <nick>`.
6. **Na stałe**: Linux: `sudo cp aao285-server@.service /etc/systemd/system/`, popraw dwie ścieżki w pliku,
   `sudo systemctl enable --now aao285-server@main`, log `journalctl -u aao285-server@main -f`. Windows: Harmonogram
   zadań → Utwórz zadanie → *Przy uruchomieniu* → `powershell -File C:\aao285-server\start.ps1`. Serwer sam
   łączy się ponownie po zerwaniu sieci.

Tabela `server.env`, zasady „tracked” (bez cheatów, forced class, dodatkowych pakietów i mutatorów), aktualizacje
(rozpakuj nową wersję na starą; `server.env` i `game/` zostają) i najczęstsze problemy: patrz wersja angielska
wyżej, te same słowa w logu. Regulamin i Zasady zachowania AAO285 obowiązują na każdym serwerze z listy.
