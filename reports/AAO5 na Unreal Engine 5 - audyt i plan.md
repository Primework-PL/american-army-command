# AAO5 na Unreal Engine 5: audyt i plan

Stan: 13 listopada 2026, MAC. Tylko analiza i plan, żadnego kodu ani wdrożeń.
Zlecenie właściciela: pełny audyt tego, nad czym pracujemy, i plan przebudowy gry na Unreal Engine 4/5 jako nowej gry
„AAO5": 1:1 z 2.8.5, fizyka zbliżona do oryginału, dużo lepsza grafika, ta sama infrastruktura (launchery, tracker),
na początek Urban Assault, bronie i strzelanie.

## 1. Wniosek

- **Da się, i mamy do tego lepszą pozycję niż typowy remake**, bo działa u nas oryginalny edytor gry i oryginalny silnik:
  z plików 2.8.5 wyciągamy układ map, modele, tekstury, dźwięki i wszystkie liczby broni i ruchu (sprawdzone dziś,
  rozdział 3), a oryginał może służyć jako wzorzec do automatycznego porównywania zachowania.
- **Silnik: Unreal Engine 5.8**, nie UE4. Szczegóły w rozdziale 4.
- **Infrastruktura zostaje**: konta, tracker, matchmaking, lista serwerów, czat, Discord, panel admina, launcher
  i aktualizacje. AAO5 dochodzi jako druga gra w tym samym launcherze.
- **Trzy rzeczy, których AAO5 nie odziedziczy**: gra w przeglądarce, Windows XP, wspólne serwery z 2.8.5.
- **Największy koszt to grafika, nie kod.** Układ mapy i mechanikę przeniesiemy narzędziami; wygląd jak na obrazku
  wymaga nowych materiałów, modeli i oświetlenia. Modele z 2009 roku nie dadzą tego efektu, nawet w UE5.
- **Największe ryzyko to prawa** do nazwy, logo i oryginalnych zasobów (rozdział 9). To decyzja właściciela.

## 2. Audyt: co mamy dziś

| Obszar | Stan | Znaczenie dla AAO5 |
|---|---|---|
| Gra 2.8.5 (UE2, 2009) | Oryginalny kod x86 przetłumaczony do WebAssembly, działa w przeglądarce, w aplikacji i na telefonach; na Windows oryginalny `ArmyOps.exe` | Zostaje jako „Classic". Dla AAO5 jest wzorcem zachowania, nie kodem do przeniesienia |
| Serwery gry | `aa-server.mjs` (ten sam wasm w node), Public, Coop, Deathmatch, mecze rankingowe, węzeł USA | AAO5 dostaje własne serwery dedykowane UE5 (Linux), obok obecnych |
| Backend | `serve-isolated.py`, baza SQLite, konta, sesje, Google/Discord, tracker, klany, matchmaking z Elo, czat, poczta, zgłoszenia | Używany bez zmian; dochodzi pole „gra" (285 / AAO5) w statystykach i liście serwerów |
| Launcher | Electron na Windows/macOS/Linux, aktualizacje wymuszane przez `latest.json`, pobieranie plików gry | Dochodzi druga gra: pobranie i start klienta AAO5 z biletem sesji |
| PAC Anticheat | Kontrola plików i procesów, polityka ustawień, bany na konto/IP/maszynę | Część kontowa i banów zostaje; kontrola klienta UE5 do napisania od nowa |
| Głos | LiveKit, pokoje drużynowe | Zostaje; klient UE5 potrzebuje własnej wtyczki |
| Menu w grze AAO285UI | UnrealScript, tabele, Tracker w grze | Projekt (design/f1-menu) przenosimy do UMG; kod nie |
| Dostęp do skryptów | Disassembler bajtkodu z żywej pamięci (`AAC-dev-scratch/uscript`) | Źródło logiki: obrażenia, odrzut, zmęczenie, rundy, ROE |
| Strona, Discord, panel admina | Na żywo | Bez zmian |

Skala oryginału w naszych plikach: 83 pliki map (1,0 GB), 68 paczek tekstur (958 MB), 60 paczek modeli (343 MB),
57 paczek dźwięku (828 MB), 17 paczek animacji (208 MB).

## 3. Co da się wyciągnąć z plików 2.8.5 (sprawdzone 13 listopada)

Oryginalny edytor gry uruchamiamy już na Macu (`aao285-ucc.exe`, tym samym budujemy AAO285UI). Jego polecenie
eksportu działa na oryginalnych paczkach. Próby na kopii roboczej, pliki gry nietknięte:

| Co | Wynik próby | Uwagi |
|---|---|---|
| Układ mapy Urban Assault | **Działa.** Plik T3D 4,9 MB: 3481 obiektów | 2090 modeli z pozycją, obrotem i skalą, 509 brył BSP, 92 światła + 4 słońca, 401 projektorów, 73 blokady, 26 punktów startu, 40 celów co-op, 8 drabin, 4 ruchome obiekty, teren |
| Modele statyczne | **Działa.** 705 modeli z jednej paczki (`M_AA2_Architectural`) | Format T3D, potrzebny konwerter do FBX (do napisania, prosty) |
| Tekstury | **Działa.** Eksport do TGA | W tym maski terenu i mapa wysokości |
| Dźwięki | **Działa.** 116 plików WAV z paczki broni US | Strzały wewnątrz/na zewnątrz, przeładowanie, zacięcie |
| Liczby broni | **Działa.** 418 klas z `AGP_Inventory` | M16A2: zasięg 31500 jednostek, rozrzut 2,25, odrzut 0,85 ±0,6, waga 3,4, szansa zacięcia, FOV celownika 25 |
| Liczby ruchu | **Działa.** 245 klas z `AGP` | Chód 120, bieg 220, kucanie 60, czołganie 68/25, skok 400, przyspieszenie 2048 |
| Kod funkcji | **Nie w eksporcie.** Tekst źródłowy jest usunięty z paczek | Mamy własny disassembler bajtkodu; część logiki jest w natywnych DLL (do odtworzenia pomiarem) |
| Modele postaci i animacje | **Niesprawdzone** | Standardowa droga to UModel → PSK/PSA → Blender → FBX; do próby w etapie 0 |

Zasięg 31500 jednostek to 600 m przy 52,5 jednostki na metr, czyli skala UE2. W UE5 jednostka to 1 cm, więc cała
geometria i wszystkie prędkości mnożymy przez ok. 1,905. Do potwierdzenia pomiarem w grze.

## 4. Wersja silnika: UE 5.8

- **UE4 odpada.** Ostatnia wersja to 4.27 z 2021 roku, bez rozwoju i poprawek. Start nowego projektu na niej w 2026
  oznacza migrację zaraz po starcie.
- **UE 5.8** wyszło w czerwcu 2026 i Epic opisuje je jako ostatnie duże wydanie UE5, nastawione na wydajność
  i dojrzałość. Ma lżejszy wariant Lumen (oświetlenie globalne) pod 60 fps na słabszym sprzęcie.
- **UE6** ma mieć wczesny dostęp pod koniec 2027. Nie czekamy; projekt z 5.8 będzie miał ścieżkę migracji.
- **Co z UE5 bierzemy:** Lumen (światło i cienie jak na obrazku), Nanite (gęsta geometria bez ręcznych LOD-ów),
  wirtualne mapy cieni, biblioteka skanów Megascans/Fab (część darmowa, część płatna), Chaos (fizyka), MetaSounds (dźwięk),
  wbudowana replikacja sieciowa i serwer dedykowany na Linuksa.
- **Wydajność:** ustawienia skalowane od początku. Profil „niski" bez Lumen i Nanite (światło wypalone), bo nasi
  gracze mają stare komputery. Cel do ustalenia: np. 60 fps w 1080p na GTX 1060.
- **Licencja Epic:** bezpłatna do 1 mln USD przychodu z gry, potem 5%. Przy naszej skali bez kosztu.

## 5. Infrastruktura: co zostaje, co dopisać

| Element | Zostaje | Do zrobienia dla AAO5 |
|---|---|---|
| Konta i logowanie | Tak | Bilet sesji z launchera do klienta UE5, na wzór dzisiejszego startu `ArmyOps.exe` z konta |
| Tracker i statystyki | Tak | Serwer UE5 wysyła te same zdarzenia przez `/api/tracker` z kluczem serwera; osobne tabele lub znacznik gry |
| Lista serwerów | Tak | Rejestracja serwera UE5 w tym samym API, filtr „AAO5" w launcherze |
| Matchmaking | Tak | Kolejki AAO5 osobno; start serwera meczowego UE5 zamiast `aa-server` |
| Launcher i aktualizacje | Tak | Druga gra w `latest.json`, pobieranie paczkami (klient UE5 to 10–30 GB, nie 4 GB) |
| Sieć gry | Nie | UE5 łączy się bezpośrednio po UDP; nasz przekaźnik WebSocket nie jest potrzebny |
| PAC | Częściowo | Kontrola integralności klienta UE5 od nowa albo gotowe rozwiązanie (Easy Anti-Cheat jest darmowy dla UE) |
| Głos | Tak | Wtyczka LiveKit dla UE5 albo własny klient |
| VDS | Tak, do testów | Serwer UE5 potrzebuje więcej CPU na gracza niż obecny; prawdopodobnie osobna maszyna |

## 6. Czego AAO5 nie odziedziczy

- **Przeglądarka:** UE5 nie ma eksportu do przeglądarki. „Graj od razu na play.aao285.gg" zostaje tylko dla 2.8.5.
- **Windows XP i stare komputery:** UE5 wymaga Windows 10+, DirectX 12 lub Vulkan.
- **Wspólne serwery z 2.8.5:** inny protokół sieciowy. Gracze 2.8.5 i AAO5 nie spotkają się w jednej rundzie.
  Wspólne będą konto, tracker, klany, czat i Discord.
- **Telefony:** możliwe później jako osobne wydanie (UE5 buduje na Androida i iOS), ale to osobny duży projekt.

Dlatego rekomenduję trzymać obie gry: 2.8.5 jako „Classic" dla wszystkich platform, AAO5 jako nową dla PC.

## 7. Plan etapów

Każdy etap kończy się czymś, co da się uruchomić i ocenić. Czasy są szacunkiem przy pracy właściciela z sesjami AI
i bez grafika 3D; z grafikiem etapy 2 i 4 skracają się wyraźnie.

| Etap | Zakres | Kryterium ukończenia | Szacunek |
|---|---|---|---|
| 0. Fundament | UE 5.8 na PC, repo projektu (Git LFS), potok eksportu: T3D → konwerter → UE5; próba modeli postaci i animacji | Urban Assault otwiera się w UE5 jako szara bryła z modelami w dobrych miejscach | 2–3 tygodnie |
| 1. Ruch 1:1 | Postać: chód, bieg, kucanie, czołganie, wychylanie, skok, drabiny, zmęczenie; kolizja z oryginału | Pomiar: czasy przebiegu tras w UE5 i w 2.8.5 różnią się o mniej niż 2% | 3–4 tygodnie |
| 2. Strzelanie 1:1 | M16A2 i M4A1: rozrzut, odrzut, postawy, przeładowanie, zacięcia, obrażenia, przebicia, granaty; dźwięki oryginalne | Wzorce rozrzutu i odrzutu nakładają się na zapis z oryginału; 1v1 na lokalnym serwerze | 4–6 tygodni |
| 3. Sieć i infrastruktura | Serwer dedykowany Linux, logowanie biletem, rundy i cele Urban Assault, tracker, lista serwerów, launcher | Dwóch graczy z kontami AAO285 gra rundę, wynik widać w trackerze | 4–6 tygodni |
| 4. Grafika Urban Assault | Nowe materiały (Megascans), modele kluczowych obiektów, Lumen, niebo, roślinność, efekty, dźwięk otoczenia | Zrzuty z tych samych kamer co oryginał; ocena właściciela względem obrazka | 2–4 miesiące |
| 5. Zamknięta alfa | Menu i HUD (projekt z design/f1-menu), ustawienia, głos, kontrola klienta, optymalizacja | 5v5 z graczami z Discorda, 60 fps na sprzęcie docelowym | 1–2 miesiące |
| 6. Reszta gry | Kolejne mapy tym samym potokiem, pozostałe bronie (29 klas), role, medyk, ROE, szkolenia, co-op | Mapa po mapie | Ciągłe; cała gra to lata, nie miesiące |

Kolejność 1 → 2 → 3 przed 4 jest celowa: najpierw „gra się jak 2.8.5" na szarych bryłach, dopiero potem wygląd.
Odwrotnie powstaje ładna mapa, w którą źle się gra.

## 8. Jak dojść do fizyki 1:1

1. **Liczby** bierzemy wprost z eksportu klas (prędkości, odrzut, rozrzut, wagi, czasy).
2. **Logikę** czytamy z bajtkodu naszym disassemblerem (stany broni, zmęczenie, kary za postawę, obrażenia stref).
3. **Części natywne** (kolizja, ruch w `Engine.dll`, balistyka w `AGP.dll`) odtwarzamy pomiarem: bot w oryginale
   wykonuje serię (bieg trasą, 30 strzałów w ścianę z każdej postawy), zapisujemy pozycje i trafienia; ten sam test
   w UE5; skrypt porównuje. Mamy już boty i serwer do takich testów.
4. **Kolizja mapy** z oryginalnych brył i blokad, nie z nowych ładnych modeli. Nowa grafika jest tylko nakładką,
   więc kąty, przeskoki i linie strzału zostają identyczne.
5. **Częstotliwość serwera i opóźnienia** dobieramy do odczucia z 2.8.5; tu potrzebna ocena właściciela, nie tylko liczby.

## 9. Ryzyka

- **Prawa.** „America's Army", gwiazda U.S. Army i logo to znaki armii USA; obrazek wzorcowy ma oba. Status praw do
  oryginalnych modeli, tekstur i dźwięków jest niejasny: nie znalazłem licencji pozwalającej na użycie w nowej grze.
  2.8.5 uruchamiamy z plików, które gracz pobiera; AAO5 byłoby nowym produktem rozpowszechnianym przez nas.
  Bezpieczniejszy wariant: marka AAO5 bez znaków armii, nowe zasoby graficzne, oryginalne pliki tylko jako wzorzec
  wymiarów i zachowania. To nie jest porada prawna; przed publicznym wydaniem warto zapytać prawnika.
- **Grafika wymaga ludzi lub budżetu.** Obrazek jest wizualizacją, nie zrzutem z silnika. Zbliżony efekt w UE5 jest
  realny, ale to praca nad materiałami, modelami i światłem. Sesje AI napiszą kod, konwertery i rozstawią scenę;
  nie zastąpią w pełni grafika 3D przy modelach i dopracowaniu wyglądu.
- **Sprzęt.** UE5 to ok. 100 GB na silnik i projekt oraz mocna karta. Stacją roboczą powinien być PC (RX 7900 XTX);
  MAC ma dziś 48 GB wolnego miejsca i nadaje się tylko do kodu serwera i narzędzi.
- **Zakres.** „Cała gra 1:1" to 83 pliki map i wszystkie systemy. Realny pierwszy cel to jedna mapa i dwa karabiny
  na poziomie, który można pokazać graczom.
- **Podział uwagi.** Każdy tydzień AAO5 to tydzień mniej dla 2.8.5, które ma żywych graczy i otwarte zadania.
- **Rozmiar pobierania.** 10–30 GB zamiast 4 GB zmienia hosting plików i aktualizacje.

## 10. Decyzje dla właściciela

1. **Marka i zasoby:** AAO5 bez znaków armii i z nowymi zasobami (rekomendacja), czy z oryginalnymi.
2. **Platformy:** tylko PC z Windows i Linux na start (rekomendacja), Mac później.
3. **Cel sprzętowy:** minimalna karta i fps, pod które optymalizujemy.
4. **Grafik 3D:** czy szukamy osoby lub budżetu na etap 4, czy opieramy się na bibliotece Megascans i tym, co zrobimy sami.
5. **Tempo:** ile czasu tygodniowo na AAO5 względem 2.8.5.
6. **Start etapu 0:** instalacja UE 5.8 na PC i potok eksportu Urban Assault. Kosztuje tylko czas i niczego nie zmienia na produkcji.

## Źródła

- Próby eksportu: MAC, `~/Documents/AAC-dev-scratch/ucc/prefix/drive_c/exp` (poza gitem).
- Unreal Engine 5.8: https://www.unrealengine.com/news/unreal-engine-5-8-is-now-available , https://www.cgchannel.com/?p=176531
- UE6 i plan Epic: https://godisageek.com/2026/06/epic-ue6-uefn-payouts/ , https://www.gamestar.de/artikel/unreal-engine-5-8-letzte-grosse-version,3454810.html
- Narzędzia konwersji: https://github.com/lordofdest/UT4X-Converter , https://github.com/DarklightGames/io_scene_psk_psa , https://unrealcommunity.wiki/converting-ut-maps-v9txqmg7
- Gry fanowskie i prawa: https://www.wikipedia.org/wiki/Fangame
