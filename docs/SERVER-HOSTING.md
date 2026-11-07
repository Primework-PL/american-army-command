# Jak postawić serwer America's Army 2.8.5 u nas (American Army Command)

Poradnik dla admina. Opisuje dokładnie nasz układ: jeden serwer WWW (launcher, konta, czat, przekaźnik sieci)
i dowolna liczba serwerów gry (oryginalny silnik 2.8.5 w trybie Server.exe, bez okna i bez grafiki).
Gracze z przeglądarki, z launchera na PC i z telefonu widzą te same serwery i grają razem.

> Stan na 2 listopada 2026: serwer gry startuje i ładuje mapę (Urban Assault, Team Objective), trwa tłumaczenie
> ostatnich funkcji sieciowych silnika. Kroki poniżej już działają; tam, gdzie coś jest jeszcze w toku, jest to
> zaznaczone. Poradnik będzie aktualizowany, aż wszystko będzie zielone.

## 0. Paczka samoobsługowa (7 Nov 2026)

Dla osób z zewnątrz obowiązuje paczka z aao285.gg/downloads/#dlServer, budowana automatycznie przez
`work/input-probe/server_package.py` (zip z `aa-server.mjs` i każdym importowanym modułem + `server-package/`:
README EN/PL, start.sh, start.ps1, aao285-server@.service, server.env.example, get-game-files.py) oraz manifest
plików gry (`downloads/server/game-manifest.json`, pliki pod `downloads/server/game/<ścieżka>` jako dowiązania do
game root). Klucz serwera gracz robi sam w play > Downloads > Host a server (`/api/host/keys`, do 3 na konto,
`outputs/authorized-servers.json` z polem `account`). Poradnik dla ludzi: aao285.gg/host. Poniżej: nasz własny
układ (VDS).

## 1. Jak to działa

```
 przeglądarka (WebSocket /net) ─┐
 telefon (WebSocket /net) ──────┼──> serwer WWW: serve-isolated.py ──> przekaźnik UDP (udp_relay.py) ──> serwer gry aa-server.mjs
 PC, oryginalny klient (UDP) ───┘        launcher, /api, konta, czat        adresy wirtualne 10.88.x.y        Urban_Assault, 1716/1717/8777
```

- **Serwer WWW** (`work/input-probe/serve-isolated.py`) podaje launcher i pliki gry, obsługuje konta, czat, zgłoszenia
  i ranking, a pod `/net` prowadzi przekaźnik UDP.
- **Serwer gry** (`work/input-probe/aa-server.mjs`) to oryginalny silnik 2.8.5 uruchomiony pod Node.js tak, jak robi
  to `Server.exe LAN`: bez klienta (`GIsClient=0`), jako serwer (`GIsServer=1`), w trybie LAN (bez autoryzacji
  americasarmy.com, której już nie ma). Łączy się z przekaźnikiem i dostaje adres wirtualny, np. `10.88.0.49`.
- Po starcie serwer gry **sam zgłasza się na listę** (nazwa, mapa, liczba miejsc). Launcher pokazuje go w zakładce
  Servers z prawdziwą liczbą graczy.
- **Gracze z oryginalnego klienta na PC** łączą się zwykłym UDP z publicznym adresem serwera WWW na porcie 1716.
  Przekaźnik otwiera te porty w imieniu serwera gry i przekazuje ruch (mały NAT), więc PC i przeglądarka grają razem.

## 2. Czego potrzeba

| Co | Minimum | Uwagi |
|---|---|---|
| System | Linux (Ubuntu 22.04+/Debian 12) lub macOS | Windows też działa (Node i Python są wieloplatformowe). |
| CPU | 2 rdzenie na serwer gry | Jeden serwer gry to jeden proces Node, około 1 rdzenia przy 24 graczach (szacunek, do potwierdzenia). |
| RAM | 2 GB na serwer gry | Silnik trzyma mapę i pakiety w pamięci. |
| Dysk | 4 GB | Pliki gry 2.8.5 i przetłumaczony silnik (`startup.wasm`). |
| Node.js | 22 lub nowszy | Wbudowany WebSocket (Node 24 zalecany). |
| Python | 3.9 lub nowszy | Tylko biblioteka standardowa. |
| Porty | TCP 443 (lub 8767), UDP 1716, 1717, 8777 | UDP potrzebne tylko dla graczy z oryginalnego klienta PC. |

## 3. Instalacja

```bash
git clone https://github.com/konradwlodarczyk-hub/american-army-command.git
cd american-army-command/work/input-probe
```

Pliki gry i zbudowany silnik (`startup.wasm`, katalogi `raw-files/`, `engine-exports.json` itd.) leżą w katalogu
„game root” poza repozytorium (pliki gry są chronione prawem autorskim i za duże na GitHub). Skopiuj go na serwer,
np. do `/srv/aac/game`, i ustaw zmienną:

```bash
export AAC_GAME_ROOT=/srv/aac/game
```

## 4. Uruchomienie serwera WWW

```bash
cd american-army-command/work/input-probe
AAC_GAME_ROOT=/srv/aac/game python3 serve-isolated.py --port 8767 --udp-host 0.0.0.0
```

- `--port`: port HTTP launchera (za nim zwykle nginx/Caddy z HTTPS na 443).
- `--udp-host`: adres, na którym przekaźnik otwiera porty UDP dla graczy z PC (`0.0.0.0` = wszystkie karty).
- `--udp-offset N`: przesunięcie portów UDP. Przy kilku serwerach gry na jednej maszynie każdy dostaje własny zestaw,
  np. drugi serwer z `--udp-offset 10` słucha na 1726/1727/8787.
- Logowanie Google i Discord: klucze w `outputs/oauth.json` albo w zmiennych `AAC_GOOGLE_CLIENT_ID`,
  `AAC_GOOGLE_CLIENT_SECRET`, `AAC_DISCORD_CLIENT_ID`, `AAC_DISCORD_CLIENT_SECRET`, `AAC_BASE_URL`.

Strona musi mieć nagłówki izolacji (COOP/COEP); `serve-isolated.py` wysyła je sam. Jeśli stoi za nginx, nie usuwaj ich.

## 5. Uruchomienie serwera gry

```bash
cd american-army-command/work/input-probe
AAC_GAME_ROOT=/srv/aac/game node aa-server.mjs \
  --map Urban_Assault \
  --game AGP_Gameplay.AGP_GameTeamObjective \
  --name "AAC Europe #1" \
  --relay ws://127.0.0.1:8767/net
```

| Opcja | Znaczenie | Domyślnie |
|---|---|---|
| `--map` | Mapa (nazwa pliku `.aao` bez rozszerzenia), np. `Bridge`, `Pipeline`, `Mountain_Pass` | `Urban_Assault` |
| `--game` | Tryb gry 2.8.5 | `AGP_Gameplay.AGP_GameTeamObjective` |
| `--name` | Nazwa na liście serwerów | `AAC <mapa>` |
| `--options` | Dodatkowe opcje adresu, np. `?MaxPlayers=16?GamePassword=tajne` | brak |
| `--relay` | Adres przekaźnika serwera WWW | `ws://127.0.0.1:8767/net` |
| `--tickrate` | Ticki silnika na sekundę | `30` |

Po starcie w logu pojawia się m.in.:

```
server running at 10.88.0.49:1716
listed as "AAC Europe #1" · browser players join with launcher.html?map=10.88.0.49 · native PC clients: 1716->1716, 1717->1717, 8777->8777
```

Konsola serwera: wpisz polecenie w terminalu, w którym działa serwer, np. `getall PlayerReplicationInfo PlayerName`
(lista graczy), `sockets` (porty), `quit` (zatrzymanie).

### Serwer chroniony hasłem i admin

- Hasło serwera: `--options "?GamePassword=tajne"`. Na liście serwerów pojawi się kłódka, a gracz wpisuje hasło
  w panelu po prawej. *(Do potwierdzenia w testach z prawdziwym serwerem.)*
- Hasło admina: w `ArmyOps.ini` (sekcja `[Engine.GameInfo]`, `AdminPassword=`). W launcherze gracz zaznacza
  „Log in as administrator” i wpisuje to hasło; launcher wysyła do gry `AdminLogin <hasło>`. *(Do potwierdzenia.)*

## 6. Kilka serwerów na jednej maszynie

Każdy serwer gry to osobny proces `aa-server.mjs` z inną nazwą i mapą. Dla graczy z przeglądarki nic więcej nie
trzeba (adresy wirtualne są różne). Dla graczy z PC każdy serwer musi mieć własne porty UDP: uruchom osobny serwer WWW
z innym `--udp-offset` albo (prościej) trzymaj jeden serwer gry na maszynę.

## 7. Uruchamianie na stałe (Linux, systemd)

`/etc/systemd/system/aac-web.service`:

```ini
[Unit]
Description=American Army Command web, accounts and relay
After=network.target

[Service]
WorkingDirectory=/srv/aac/american-army-command/work/input-probe
Environment=AAC_GAME_ROOT=/srv/aac/game
ExecStart=/usr/bin/python3 serve-isolated.py --port 8767 --udp-host 0.0.0.0
Restart=always
User=aac

[Install]
WantedBy=multi-user.target
```

`/etc/systemd/system/aac-server@.service` (jeden plik na wiele serwerów, np. `aac-server@Urban_Assault`):

```ini
[Unit]
Description=America's Army 2.8.5 dedicated server %i
After=aac-web.service
Requires=aac-web.service

[Service]
WorkingDirectory=/srv/aac/american-army-command/work/input-probe
Environment=AAC_GAME_ROOT=/srv/aac/game
ExecStart=/usr/bin/node aa-server.mjs --map %i --name "AAC %i"
Restart=always
RestartSec=5
User=aac

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now aac-web aac-server@Urban_Assault aac-server@Bridge
journalctl -u aac-server@Urban_Assault -f      # log serwera
```

## 8. Zapora i porty

```bash
sudo ufw allow 443/tcp        # launcher (HTTPS, przez nginx/Caddy)
sudo ufw allow 1716/udp       # gra (gracze z PC)
sudo ufw allow 1717/udp       # zapytania o serwer
sudo ufw allow 8777/udp       # standardowe zapytania UT
```

Gracze z przeglądarki i telefonu używają tylko HTTPS (WebSocket `/net`), więc nie potrzebują otwartego UDP.

## 9. Sprawdzenie, że wszystko działa

1. `curl -s http://127.0.0.1:8767/api/net/status`: w polu `servers` widać Twój serwer z adresem i portami.
2. `curl -s http://127.0.0.1:8767/api/servers`: serwer jest na liście, `players` rośnie, gdy ktoś wejdzie.
3. W launcherze: Servers, wybierz serwer, Join game.
4. Z oryginalnego klienta 2.8.5 na PC: konsola, `open <publiczny-adres-serwera>:1716`.

## 10. Najczęstsze problemy

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| `Relay ws://... not reachable` | Serwer WWW nie działa albo zły `--relay`. Najpierw uruchom `serve-isolated.py`. |
| `Missing engine-exports.json` | Zła ścieżka `AAC_GAME_ROOT`; musi wskazywać katalog z plikami gry i `startup.wasm`. |
| Serwer nie pojawia się na liście | Sprawdź `/api/net/status`; serwer zgłasza się zaraz po starcie mapy. |
| `public: unavailable` w logu | Port UDP zajęty (np. drugi serwer); użyj `--udp-offset`. |
| Gracze z PC nie widzą serwera | Zapora/router: przekieruj UDP 1716, 1717, 8777 na maszynę z serwerem WWW. |
