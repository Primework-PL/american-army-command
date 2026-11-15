// America's Army Command launcher: account service, server list, settings with per-player ini files, and the game view.
// Look and copy follow design/ (source of truth: design/README.md); UI text comes from strings.json and EXTRA (EN default, PL) and
// i18n/<code>.json (the other languages, one file each, loaded only when chosen).
import {createAudioPlayer} from './audio-player.mjs';
import {attachTouchControls,wantsTouchControls,isMobileDevice,normalizeLayout} from './touch-controls.mjs';
import {createTrackerUI,guardSearch} from './tracker-ui.mjs';
import {initClans} from './clans.mjs';
import {initBugs} from './bugs.mjs';
import {initHonorClaim} from './honor-claim.mjs';
import {initIdeas} from './ideas.mjs';
import {initKillFeed} from './kill-feed-ui.mjs';
import {initVoice,listMicrophones} from './voice.mjs';
import {initMenuMusic} from './menu-music.mjs';
import {DEFAULT_PTT,keyOr,keyLabel,vkOf,engineName,gameBinding,fromKeyEvent,fromMouseEvent} from './pttkey.mjs';
import {renderKeybinds,pruneToIni,parseInput} from './keybinds.mjs';
import {initMatchmaking} from './matchmaking.mjs';
import {initMobileApp} from './mobile-app.mjs';
import {initOfflineFiles} from './offline-files.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
// Owner placeholders from design/README.md section 8. Replace them here when the real values exist; a value that still
// contains [BRACKETS] is shown as text and its button stays disabled.
const PROJECT_LINKS={
 supportGoal:'[AMOUNT]€',              // Donate panel: this month's goal
 vipPrice:'[AMOUNT]€',                 // Donate panel: monthly VIP donation
 supportUrl:'[SUPPORT_URL]',           // Donate button: donation page (PayPal, Patronite, Ko-fi...)
 discordInvite:'discord.gg/seBRugCdmt',  // Discord modal: invite shown and opened
 desktopLauncher:'https://aao285.gg/downloads/AAO285-Launcher.zip', // Downloads: Windows installer, zipped (owner 4 Nov: every download is a .zip; latest.json keeps the .exe for the in-app updater)
 desktopLauncherMac:'https://aao285.gg/downloads/AAO285-Launcher-macOS.zip',
 desktopLauncherMacIntel:'https://aao285.gg/downloads/AAO285-Launcher-macOS-Intel.zip', // macOS Intel zip: the macOS button uses it on Intel Macs
 desktopLauncherLinux:'https://aao285.gg/downloads/AAO285-Launcher-Linux.AppImage', // Downloads: Linux AppImage (static runtime, no libfuse2; a .zip of it is uploaded too)
 // Downloads: macOS zip (desktop/dist/AAO285-<v>-mac-arm64.zip; Intel: -mac-x64.zip)
 desktopLauncherMeta:'Windows v0.3.4 117 MB · macOS v0.3.5 113 MB · Linux v0.3.6 122 MB',             // Downloads: e.g. 'v0.1.0 · Windows 117 MB · macOS 140 MB'
 // Phones (mobile-app.mjs): the Android app (desktop/android/, AAO285-<version>.apk). androidApkReady:true once the APK is
 // uploaded to aao285.gg/downloads/ (until then the button says Coming soon and there is no install hint).
 androidApk:'https://aao285.gg/downloads/AAO285-1.0.1.apk',androidApkReady:true,
 androidApkMeta:'v1.0.1 · Android APK 1.4 MB · SHA-256 7cf86e97…07760',
 // In-app update feed for the Android app ("android", "androidVersion", "androidSha256"); aao285.gg sends CORS for play.
 appFeed:'https://aao285.gg/downloads/latest.json',
};
// Donate hidden for now (owner's decision 2026-11-03): true brings back the button, panel and slider.
const DONATE_ENABLED=false;document.body.classList.toggle('no-donate',!DONATE_ENABLED);
const STRINGS=await (await fetch(new URL('strings.json',import.meta.url))).json();
// UI languages for the picker: [native name, locale]. EN and PL texts are in strings.json / EXTRA; every other language is
// launcher/i18n/<code>.json ({key: text} for strings.json and EXTRA keys). A missing text falls back to English, so adding
// a language is one file plus one entry here (and a flag button in launcher.html).
const LANGS={en:['English (US)','en-US'],'en-GB':['English (UK)','en-GB'],pl:['Polski','pl-PL'],de:['Deutsch','de-DE'],nl:['Nederlands','nl-NL'],cs:['Čeština','cs-CZ'],hr:['Hrvatski','hr-HR'],es:['Español','es-ES'],fr:['Français','fr-FR']};
const PACKS={};
async function loadPack(l){if(l==='en'||l==='en-GB'||l==='pl'||PACKS[l])return;try{PACKS[l]=await (await fetch(new URL('i18n/'+l+'.json',import.meta.url))).json();}catch{PACKS[l]={};}}
// First visit: the first browser language we have (navigator.languages), else English; the picker's choice is kept in aaLang.
const browserLang=()=>{for(const l of navigator.languages||[navigator.language]){const s=String(l||'').toLowerCase();if(s==='en-gb'||s==='en-ie')return 'en-GB';const c=s.split('-')[0];if(LANGS[c])return c;}return 'en';};
// Texts the launcher needs that are not on the design screens (messages and states).
const EXTRA={
 // Host a server (launcher.html #dlHost, /api/host)
 hostTitle:{en:"Host a server",pl:"Postaw serwer"},
 hostText:{en:"Your own America's Army 2.8.5 server, on your machine, under your control. Listed here, in the launcher and on aao285.gg; players join from the browser, the app and the original game.",pl:"Własny serwer America's Army 2.8.5, na Twojej maszynie, pod Twoją kontrolą. Na liście tutaj, w launcherze i na aao285.gg; wchodzą gracze z przeglądarki, aplikacji i oryginalnej gry."},
 hostF1:{en:"Linux, Windows or macOS, Node.js",pl:"Linux, Windows lub macOS, Node.js"},
 hostF2:{en:"No ports to open",pl:"Bez otwierania portów"},
 hostF3:{en:"With a key: stats and ranks count",pl:"Z kluczem: liczą się statystyki i rangi"},
 hostPackage:{en:"Server package",pl:"Paczka serwera"},
 hostGuide:{en:"Guide",pl:"Poradnik"},
 hostGuideSub:{en:"Step by step, EN / PL",pl:"Krok po kroku, EN / PL"},
 hostNewKey:{en:"New server key",pl:"Nowy klucz serwera"},
 hostNewKeySub:{en:"Authorized, stats count",pl:"Authorized, liczą się statystyki"},
 hostKeysTitle:{en:"Your server keys",pl:"Twoje klucze serwera"},
 hostNoKeys:{en:"No keys yet. One key per server, up to {n}.",pl:"Jeszcze brak kluczy. Jeden klucz na serwer, do {n}."},
 hostKeyName:{en:"Server name",pl:"Nazwa serwera"},
 hostKeyMake:{en:"Make the key",pl:"Utwórz klucz"},
 hostKeyShown:{en:"Copy it now: the key is shown once. Put it in server.env as AAC_SERVER_KEY.",pl:"Skopiuj teraz: klucz pokazuje się raz. Wpisz go w server.env jako AAC_SERVER_KEY."},
 hostKeyCopy:{en:"Copy",pl:"Kopiuj"},
 hostKeyCopied:{en:"Key copied.",pl:"Klucz skopiowany."},
 hostKeyRevoke:{en:"Revoke",pl:"Unieważnij"},
 hostKeyRevoked:{en:"revoked",pl:"unieważniony"},
 hostKeyRevokeQ:{en:"Revoke the key \"{n}\"? The server with it becomes not tracked.",pl:"Unieważnić klucz „{n}”? Serwer z tym kluczem przestanie być śledzony."},
 hostSignIn:{en:"Sign in to make a server key.",pl:"Zaloguj się, aby utworzyć klucz serwera."},
 hostDone:{en:"Done",pl:"Gotowe"},
 hostPkgMeta:{en:"{v} · {s} MB · game files {g} GB",pl:"{v} · {s} MB · pliki gry {g} GB"},
 // Terms of Service Agreement + account linking (docs/TERMS.md, docs/DISCORD.md)
 termsTitle:{en:"Terms of Service Agreement",pl:"Umowa o warunkach korzystania"},
 termsSub:{en:"Read it once, to the end. It takes two minutes.",pl:"Przeczytaj raz, do końca. To dwie minuty."},
 termsScrollHint:{en:"Scroll to the end to enable the button.",pl:"Przewiń do końca, aby odblokować przycisk."},
 termsScrollDone:{en:"Thank you for reading.",pl:"Dziękujemy za przeczytanie."},
 termsFull:{en:"Terms of service",pl:"Regulamin"},
 termsPrivacy:{en:"Privacy policy",pl:"Polityka prywatności"},
 termsRules:{en:"Rules of conduct",pl:"Zasady zachowania"},
 termsDecline:{en:"Decline",pl:"Odrzuć"},
 termsAccept:{en:"I accept",pl:"Akceptuję"},
 termsCheck:{en:"I accept the {terms} and the {privacy}.",pl:"Akceptuję {terms} i {privacy}."},
 termsCheckTerms:{en:"Terms of Service",pl:"Regulamin"},
 termsCheckPrivacy:{en:"Privacy Policy",pl:"Politykę prywatności"},
 termsMissing:{en:"Accept the Terms of Service and the Privacy Policy to make an account.",pl:"Zaakceptuj Regulamin i Politykę prywatności, aby założyć konto."},
 termsAgain:{en:"Our Terms of Service changed. Read and accept them to keep playing.",pl:"Nasz Regulamin się zmienił. Przeczytaj i zaakceptuj go, aby grać dalej."},
 termsDeclined:{en:"You can play once you accept the Terms. Signed out.",pl:"Zagrasz po zaakceptowaniu Regulaminu. Wylogowano."},
 termsAccepted:{en:"Thank you. Hooah!",pl:"Dziękujemy. Hooah!"},
 termsBody:{en:"## 1. Who we are\nAAO285.gg is an independent, non-commercial project run by volunteers from the America's Army community. It is not affiliated with, endorsed by or sponsored by the U.S. Army, the U.S. Department of Defense or the U.S. Government. \"America's Army\" and the related names, logos and game assets are trademarks and property of the U.S. Army and their respective owners; we use them only to say which game this service works with.\n## 2. Your copy of the game\nAmerica's Army 2.8.5 was released to the public free of charge by the U.S. Army and discontinued in 2009. We do not sell, license or sublicense the game. The service only gives you a technical way to run it: our servers, a browser runtime for the original files and a launcher that downloads the freely released files. You confirm that you use the game for personal, non-commercial play, within the licence it was released under.\n## 3. Your account\nOne account per person, you are at least 16 years old (or older where your law says so), your email address is real and the password stays yours. You are responsible for everything done under your player name. Old americasarmy.com accounts do not exist any more; an imported AATracker profile may be claimed by its real owner only.\n## 4. Fair play and PAC Anticheat\nCheating, \"configs\" that change the game, aimbots, wallhacks, macros and any tool that alters the game or its network traffic are forbidden. PAC Anticheat checks the game files, the memory of the running game and the programs attached to it, and records hardware identifiers of your computer. A confirmed cheat means a permanent ban of the account and the hardware, without refund of anything and without appeal except through the published procedure.\n## 5. Conduct\nFollow the Rules of conduct: respect other players, no hate speech, harassment, politics, spam or impersonation, in the game, in chat and on our Discord. Staff may warn, mute, kick, suspend or ban; their decisions can be appealed once, politely.\n## 6. Your data\nTo run the service we store your player name, email address, country, IP addresses, hardware identifiers, game statistics, chat and private messages (for moderation only) and your bug reports. Details, your rights and how to delete the account are in the Privacy Policy. We never sell your data.\n## 7. No warranty\nThe service is free and provided \"as is\". It may change, break or stop at any time; we are not liable for lost progress, statistics, items or time. Third-party servers run under our hosting rules stay their operators' responsibility.\n## 8. Changes\nWe may update these Terms. When the change matters you will be asked to accept them again before you play. Continuing to use the service after that means you accept the new version.\n## By pressing \"I accept\" you confirm that you have read the Terms of Service and the Privacy Policy and agree to them, and that the statements in points 2 and 3 are true.",pl:"## 1. Kim jesteśmy\nAAO285.gg to niezależny, niekomercyjny projekt prowadzony przez wolontariuszy ze społeczności America's Army. Nie jest powiązany z Armią USA, Departamentem Obrony USA ani rządem USA, nie jest przez nich zatwierdzony ani sponsorowany. „America's Army” oraz powiązane nazwy, logotypy i zasoby gry są znakami towarowymi i własnością Armii USA oraz ich właścicieli; używamy ich tylko po to, by wskazać, z jaką grą działa ta usługa.\n## 2. Twoja kopia gry\nAmerica's Army 2.8.5 została bezpłatnie udostępniona publicznie przez Armię USA, a w 2009 r. zakończono jej wsparcie. Nie sprzedajemy gry, nie udzielamy na nią licencji ani sublicencji. Usługa daje jedynie techniczną możliwość jej uruchomienia: nasze serwery, środowisko w przeglądarce dla oryginalnych plików i launcher, który pobiera bezpłatnie udostępnione pliki. Potwierdzasz, że używasz gry do osobistej, niekomercyjnej rozgrywki, w ramach licencji, na jakiej ją udostępniono.\n## 3. Twoje konto\nJedno konto na osobę, masz co najmniej 16 lat (lub więcej, jeśli wymaga tego Twoje prawo), Twój adres e-mail jest prawdziwy, a hasło pozostaje tylko Twoje. Odpowiadasz za wszystko, co dzieje się pod Twoją nazwą gracza. Stare konta americasarmy.com już nie istnieją; zaimportowany profil z AATracker może odebrać wyłącznie jego prawdziwy właściciel.\n## 4. Fair play i PAC Anticheat\nCheaty, „configi” zmieniające grę, aimboty, wallhacki, makra i każde narzędzie modyfikujące grę lub jej ruch sieciowy są zabronione. PAC Anticheat sprawdza pliki gry, pamięć działającej gry i podpięte do niej programy oraz zapisuje identyfikatory sprzętowe Twojego komputera. Potwierdzony cheat oznacza trwały ban konta i sprzętu, bez zwrotu czegokolwiek i bez odwołania innego niż opublikowana procedura.\n## 5. Zachowanie\nPrzestrzegaj Zasad zachowania: szacunek dla innych graczy, bez mowy nienawiści, nękania, polityki, spamu i podszywania się, w grze, na czacie i na naszym Discordzie. Staff może ostrzec, wyciszyć, wyrzucić, zawiesić lub zbanować; od decyzji można odwołać się raz, grzecznie.\n## 6. Twoje dane\nAby prowadzić usługę, przechowujemy Twoją nazwę gracza, adres e-mail, kraj, adresy IP, identyfikatory sprzętowe, statystyki z gry, czat i wiadomości prywatne (tylko do moderacji) oraz Twoje zgłoszenia błędów. Szczegóły, Twoje prawa i sposób usunięcia konta opisuje Polityka prywatności. Nigdy nie sprzedajemy Twoich danych.\n## 7. Brak gwarancji\nUsługa jest bezpłatna i dostarczana „tak jak jest”. Może się zmienić, zepsuć lub zakończyć w każdej chwili; nie odpowiadamy za utracone postępy, statystyki, przedmioty ani czas. Serwery osób trzecich działające na naszych zasadach hostingu pozostają odpowiedzialnością ich operatorów.\n## 8. Zmiany\nMożemy aktualizować niniejsze Warunki. Gdy zmiana jest istotna, przed grą zostaniesz poproszony o ponowną akceptację. Dalsze korzystanie z usługi oznacza akceptację nowej wersji.\n## Naciskając „Akceptuję”, potwierdzasz, że przeczytałeś Regulamin i Politykę prywatności i zgadzasz się z nimi oraz że oświadczenia z punktów 2 i 3 są prawdziwe."},
 linkDiscord:{en:"Link Discord",pl:"Połącz z Discordem"},
 linkGoogle:{en:"Link Google",pl:"Połącz z Google"},
 unlinkDiscord:{en:"Unlink Discord",pl:"Odłącz Discord"},
 unlinkGoogle:{en:"Unlink Google",pl:"Odłącz Google"},
 linkHint:{en:"A linked Discord account gets your rank, VIP and clan roles on our Discord automatically.",pl:"Połączone konto Discord dostaje automatycznie Twoje role rangi, VIP i klanu na naszym Discordzie."},
 linkedDone:{en:"{p} linked to your account.",pl:"{p} połączony z Twoim kontem."},
 unlinkedDone:{en:"{p} unlinked.",pl:"{p} odłączony."},
 oauth_not_signed_in:{en:"Sign in first, then link the account in Edit profile.",pl:"Najpierw się zaloguj, potem połącz konto w Edytuj profil."},
 joinHowT:{en:'How do you want to play?',pl:'Jak chcesz zagrać?'},joinAppName:{en:'AAO285 app',pl:'Aplikacja AAO285'},joinAppSubWin:{en:'Installed launcher for Windows: the original game, best performance',pl:'Zainstalowany launcher dla Windows: oryginalna gra, najlepsza wydajność'},joinAppSubMac:{en:'Installed launcher for macOS',pl:'Zainstalowany launcher dla macOS'},joinBrowserName:{en:'Browser',pl:'Przeglądarka'},joinBrowserSub:{en:'Right here, nothing to install',pl:'Tutaj, bez instalowania'},joinRemember:{en:'Remember my choice',pl:'Zapamiętaj mój wybór'},joinAppOpening:{en:'Opening the AAO285 app...',pl:'Otwieram aplikację AAO285...'},joinAppMissing:{en:'The app did not open. Not installed yet, or older than 0.1.9?',pl:'Aplikacja się nie otworzyła. Nie jest zainstalowana albo jest starsza niż 0.1.9?'},joinAppDownload:{en:'Download the app',pl:'Pobierz aplikację'},joinBrowserInstead:{en:'Play in the browser',pl:'Zagraj w przeglądarce'},joinWithNow:{en:'Joining with: {w} · change',pl:'Dołączanie: {w} · zmień'},joinWithChange:{en:'Ask me again next time',pl:'Pytaj ponownie następnym razem'},joinAskAgain:{en:'Join game will ask again where to play.',pl:'Join game znów zapyta, gdzie grać.'},joinLinkGone:{en:'That server is not online right now.',pl:'Ten serwer nie jest teraz online.'},resAuto:{en:'Automatic: your screen, up to Full HD ({r})',pl:'Automatycznie: Twój ekran, maks. Full HD ({r})'},modeAuto:{en:'Automatic',pl:'Automatycznie'},vaMenu:{en:'View as player',pl:'Podgląd konta gracza'},vaPrompt:{en:'Whose account do you want to view? (read only)',pl:'Czyje konto chcesz podejrzeć? (tylko podgląd)'},vaGo:{en:'View',pl:'Podejrzyj'},vaBanner:{en:'Viewing {n} · read only',pl:'Podgląd konta {n} · tylko odczyt'},vaReturn:{en:'Back to my account',pl:'Wróć do mojego konta'},vaReadOnly:{en:'Read only: you are viewing another player\'s account.',pl:'Tylko podgląd: oglądasz konto innego gracza.'},vaSettings:{en:'Settings',pl:'Ustawienia'},vaProfile:{en:'Profile',pl:'Profil'},vaPac:{en:'PAC: {s} · {d} file detections',pl:'PAC: {s} · wykryte pliki: {d}'},rvJoinWait:{en:'Your account is awaiting approval by the staff. Servers unlock once it is approved.',pl:'Twoje konto czeka na akceptację administratora. Serwery odblokują się po akceptacji.'},rvNowApproved:{en:'Your account is approved. Welcome, Soldier!',pl:'Twoje konto zostało zaakceptowane. Witaj, żołnierzu!'},rvStep1:{en:'Account created',pl:'Konto utworzone'},rvStep2:{en:'E-mail confirmed',pl:'E-mail potwierdzony'},rvStep3:{en:'Approved by staff',pl:'Akceptacja admina'},rvHide:{en:'Minimize',pl:'Zwiń'},rvPendingT:{en:'Awaiting approval',pl:'Czeka na akceptację'},rvPending:{en:'Usually within 24 h. We will e-mail you.',pl:'Zwykle do 24 h. Dostaniesz maila.'},rvRejectedT:{en:'Account not approved',pl:'Konto nie zostało zaakceptowane'},rvRejected:{en:'The reason is in your e-mail. Questions: admin@aao285.gg',pl:'Powód jest w mailu. Pytania: admin@aao285.gg'},rvResend:{en:'Resend link',pl:'Wyślij link ponownie'},
 frWants:{en:'wants to be your friend',pl:'chce zostać Twoim znajomym'},frAccept:{en:'Accept',pl:'Akceptuj'},frDecline:{en:'Decline',pl:'Odrzuć'},frBlock:{en:'Block',pl:'Zablokuj'},frSent:{en:'Friend request sent to {n}.',pl:'Wysłano zaproszenie do {n}.'},
 emailRequired:{en:'Enter your email address: the confirmation link goes there.',pl:'Wpisz swój adres e-mail: wyślemy na niego link potwierdzający.'},
 maintRestart:{en:'Update: the game servers restart in {t}. Rejoin afterwards (the launcher updates itself).',pl:'Aktualizacja: serwery gry zrestartują się za {t}. Potem wejdź ponownie (launcher zaktualizuje się sam).'},maintSoon:{en:'Update in {t}.',pl:'Aktualizacja za {t}.'},
 updNew:{en:'Launcher {v} is out (you have {c}).',pl:'Jest nowy launcher {v} (masz {c}).'},updNow:{en:'Update now',pl:'Aktualizuj teraz'},
 updReady:{en:'Launcher {v} is ready.',pl:'Launcher {v} jest gotowy.'},updRestart:{en:'Restart now',pl:'Uruchom ponownie'},updLater:{en:'Later',pl:'Później'},updOnQuit:{en:'The update installs when you close AAO285.',pl:'Aktualizacja zainstaluje się po zamknięciu AAO285.'},updAfterGame:{en:'Leave the game first: the update installs after it.',pl:'Najpierw wyjdź z gry: aktualizacja zainstaluje się po niej.'},
 updWaiting:{en:'Launcher {v} is ready: it installs when you leave the game.',pl:'Launcher {v} jest gotowy: zainstaluje się, gdy wyjdziesz z gry.'},updDownloading:{en:'Downloading launcher {v} in the background...',pl:'Pobieranie launchera {v} w tle...'},updInstalling:{en:'Installing launcher {v}: AAO285 restarts in a moment.',pl:'Instalowanie launchera {v}: AAO285 za chwilę uruchomi się ponownie.'},updFailed:{en:'Launcher {v} could not update by itself.',pl:'Launcher {v} nie mógł zaktualizować się sam.'},
 courseN:{en:'Course {n}',pl:'Kurs {n}'},missionN:{en:'Mission {n}',pl:'Misja {n}'},
 tour_basic_training:{en:'Basic Training',pl:'Szkolenie podstawowe'},tour_airborne_school:{en:'Airborne School',pl:'Szkoła spadochronowa'},tour_medic_training:{en:'Medic Training',pl:'Szkolenie medyczne'},
 tour_adv_marksmanship:{en:'Adv. Marksmanship',pl:'Strzelec wyborowy'},tour_sf_training:{en:'SF Training',pl:'Szkolenie sił specjalnych'},tour_advanced_training:{en:'Advanced Training',pl:'Szkolenie zaawansowane'},
 editProfile:{en:'Edit profile',pl:'Edytuj profil'},honorToNext:{en:'{p}% · {n} score to honor {h}',pl:'{p}% · {n} pkt do honoru {h}'},
 honorFrom:{en:'From honor',pl:'Od honoru'},
 promotionHonor:{en:'Rank: {r}. Promotion to {n} at honor {h}.',pl:'Stopień: {r}. Awans na {n} przy honorze {h}.'},
 fromAATracker:{en:'History from AATracker.net (tracked since {d})',pl:'Historia z AATracker.net (od {d})'},
 allCountries:{en:'All countries',pl:'Wszystkie kraje'},sortDefault:{en:'Default order (fullest first)',pl:'Domyślna kolejność (najpełniejsze na górze)'},
 touchMenu:{en:'Menu',pl:'Menu'},touchScore:{en:'Score',pl:'Wyniki'},touchReload:{en:'Reload',pl:'Przeład.'},touchUse:{en:'Use',pl:'Użyj'},touchProne:{en:'Prone',pl:'Leżeć'},
 touchCrouch:{en:'Crouch',pl:'Kucnij'},touchJump:{en:'Jump',pl:'Skok'},touchAim:{en:'Aim',pl:'Celuj'},touchFire:{en:'Fire',pl:'Ognia'},touchRotate:{en:'Turn your phone sideways to play',pl:'Obróć telefon poziomo, aby grać'},
 tcStick:{en:"Move stick",pl:"Drążek ruchu"},tcFireLeft:{en:"Fire (left)",pl:"Ognia (lewy)"},tcGrenade:{en:"Grenade",pl:"Granat"},tcWeapon:{en:"Swap weapon",pl:"Zmień broń"},tcPistol:{en:"Pistol",pl:"Pistolet"},tcLeanL:{en:"Lean left",pl:"Wychyl w lewo"},tcLeanR:{en:"Lean right",pl:"Wychyl w prawo"},tcFireMode:{en:"Fire mode",pl:"Tryb ognia"},tcMap:{en:"Map",pl:"Mapa"},tcRadio:{en:"Radio",pl:"Radio"},tcTeam:{en:"Team",pl:"Drużyna"},tcFrag:{en:"Frag",pl:"Odłamkowy"},tcFlash:{en:"Flashbang",pl:"Hukowy"},tcSmoke:{en:"Smoke",pl:"Dymny"},tcR_hooah:{en:"Hooah!",pl:"Hooah!"},tcR_enemy:{en:"Enemy spotted",pl:"Wróg w zasięgu"},tcR_report:{en:"Report in",pl:"Melduję"},tcR_medic:{en:"Medic!",pl:"Sanitariusz!"},tcR_roger:{en:"Roger",pl:"Zrozumiałem"},tcR_negative:{en:"Negative",pl:"Negatyw"},tcR_moveout:{en:"Move out",pl:"Ruszamy"},tcR_cover:{en:"Cover me",pl:"Osłaniaj mnie"},tcR_takecover:{en:"Take cover",pl:"Kryć się"},tcR_secure:{en:"Area secure",pl:"Teren czysty"},tcR_fragout:{en:"Frag out",pl:"Granat!"},tcChat:{en:"Chat",pl:"Czat"},tcTeamChat:{en:"Team",pl:"Drużyna"},tcSend:{en:"Send",pl:"Wyślij"},tcEditHint:{en:"Drag a button to move it. Tap it to change its size, opacity or hide it.",pl:"Przeciągnij przycisk, aby go przesunąć. Stuknij, aby zmienić rozmiar, przezroczystość lub go ukryć."},tcPreset2:{en:"2 fingers",pl:"2 palce"},tcPreset3:{en:"3 fingers",pl:"3 palce"},tcPreset4:{en:"4-finger claw",pl:"4 palce (claw)"},tcReset:{en:"Reset",pl:"Domyślne"},tcSave:{en:"Save",pl:"Zapisz"},tcCancel:{en:"Cancel",pl:"Anuluj"},tcSize:{en:"Size",pl:"Rozmiar"},tcOpacity:{en:"Opacity",pl:"Krycie"},tcShown:{en:"Shown",pl:"Widoczny"},tcFeel:{en:"Sensitivity",pl:"Czułość"},tcLookSens:{en:"Look speed",pl:"Szybkość rozglądania"},tcAimSens:{en:"Look speed while aiming",pl:"Szybkość przy celowaniu"},tcGyro:{en:"Gyro aim",pl:"Celowanie żyroskopem"},tcGyroOff:{en:"Off",pl:"Wył."},tcGyroAim:{en:"While aiming",pl:"Przy celowaniu"},tcGyroAlways:{en:"Always",pl:"Zawsze"},tcGyroSens:{en:"Gyro speed",pl:"Czułość żyroskopu"},tcHaptics:{en:"Vibration",pl:"Wibracje"},tcSprintLock:{en:"Sprint locked",pl:"Sprint zablokowany"},tcGyroDenied:{en:"Motion sensors are not available",pl:"Czujniki ruchu są niedostępne"},tcMenuMode:{en:"Tap the menu to choose",pl:"Stuknij w menu, aby wybrać"},tcSaved:{en:"Touch layout saved",pl:"Układ dotykowy zapisany"},tcTouchH:{en:"Touch controls",pl:"Sterowanie dotykowe"},tcEditLayout:{en:"On-screen buttons",pl:"Przyciski na ekranie"},tcTouchRowHint:{en:"Move, resize and hide the buttons; presets for 2, 3 and 4 fingers; look, aim and gyro speed. Saved to your account.",pl:"Przesuwaj, zmieniaj rozmiar i ukrywaj przyciski; układy na 2, 3 i 4 palce; czułość rozglądania, celowania i żyroskopu. Zapis na koncie."},tcEditBtn:{en:"Edit layout",pl:"Edytuj układ"},
 tcGraphicsH:{en:"Graphics",pl:"Grafika"},tcPreset:{en:"Graphics preset",pl:"Profil grafiki"},tcPresetHint:{en:"Battery: 30 FPS, lower resolution, fewer effects. Balanced: the default for your phone. Quality: sharper picture, more effects, warmer phone.",pl:"Bateria: 30 FPS, niższa rozdzielczość, mniej efektów. Zrównoważony: domyślny dla Twojego telefonu. Jakość: ostrzejszy obraz, więcej efektów, cieplejszy telefon."},tcBattery:{en:"Battery",pl:"Bateria"},tcBalanced:{en:"Balanced",pl:"Zrównoważony"},tcQuality:{en:"Quality",pl:"Jakość"},tcRenderScale:{en:"Render scale",pl:"Skala renderowania"},tcRenderScaleHint:{en:"The game draws at this share of your screen's pixels (at most 1280 × 720) and is scaled up. Lower is faster and saves battery.",pl:"Gra rysuje obraz w tej części pikseli ekranu (maks. 1280 × 720) i go powiększa. Mniej = szybciej i oszczędniej dla baterii."},tcLanguageH:{en:"Language",pl:"Język"},tcLanguage:{en:"Language",pl:"Język"},tcLanguageHint:{en:"Language of the launcher.",pl:"Język launchera."},tcLookHint:{en:"How fast the view turns when you drag on the right side.",pl:"Jak szybko obraca się widok, gdy przeciągasz po prawej stronie."},tcAimHint:{en:"Turn speed while looking through the sights.",pl:"Szybkość obrotu przy celowaniu przez przyrządy."},tcGyroHint:{en:"Aim by moving the phone (motion sensor; iPhone asks for permission).",pl:"Celuj, poruszając telefonem (czujnik ruchu; iPhone pyta o zgodę)."},tcGyroSensHint:{en:"How far the view turns per turn of the phone.",pl:"Jak mocno obraca się widok przy obrocie telefonu."},
 downloads:{en:'Downloads',pl:'Pobieranie'},downloadsSubtitle:{en:'Two ways to play. Same account, servers, friends and chat.',pl:'Dwa sposoby gry. To samo konto, serwery, znajomi i czat.'},
 dlOption1:{en:'Option 1',pl:'Opcja 1'},dlOption2:{en:'Option 2',pl:'Opcja 2'},comingSoon:{en:'Coming soon',pl:'Wkrótce'},
 dlHostTitle:{en:'Host a server',pl:'Postaw serwer'},dlHostText:{en:'Run your own AAO285 server: we host it for you, or you run it on your own machine with a server key (Authorized, stats tracked).',pl:'Własny serwer AAO285: uruchomimy go dla Ciebie albo postawisz go na swojej maszynie z kluczem serwera (Authorized, statystyki liczone).'},dlHostGo:{en:'How to host',pl:'Jak postawić'},
 dlBrowserTitle:{en:'Play in the browser',pl:'Graj w przeglądarce'},dlBrowserText:{en:'Play from Chrome or Edge on Windows, macOS or Linux. The first start downloads the game files; later starts use the copy stored in your browser.',pl:'Graj w Chrome lub Edge na Windows, macOS albo Linuksie. Pierwszy start pobiera pliki gry; kolejne korzystają z kopii zapisanej w przeglądarce.'},
 dlBrowserF1:{en:'Windows, macOS and Linux',pl:'Windows, macOS i Linux'},dlBrowserF2:{en:'Any up-to-date browser',pl:'Dowolna aktualna przeglądarka'},dlBrowserF3:{en:'Starts in under a minute',pl:'Start w mniej niż minutę'},dlBrowserGo:{en:'Play now',pl:'Graj teraz'},
 dlMobileTitle:{en:'On your phone',pl:'Na telefonie'},dlMobileText:{en:'Play on Android phones and iPhone with touch controls. Same account, servers and friends.',pl:'Graj na telefonach z Androidem i na iPhonie ze sterowaniem dotykowym. To samo konto, serwery i znajomi.'},dlOsAndroid:{en:'Android',pl:'Android'},dlOsAndroidReq:{en:'Android 7+ · Chrome · APK app',pl:'Android 7+ · Chrome · aplikacja APK'},dlOsIphone:{en:'iPhone and iPad',pl:'iPhone i iPad'},dlOsIphoneReq:{en:'Safari · Add to Home Screen',pl:'Safari · Do ekranu początkowego'},dlForYourPhone:{en:'For your phone',pl:'Dla Twojego telefonu'},dlAndroidNote:{en:'Android: download the APK and open it. The first time, Android asks you to allow “Install unknown apps” for your browser: allow it, go back and tap Install. Updates install over the old version, your settings stay.',pl:'Android: pobierz plik APK i otwórz go. Za pierwszym razem Android poprosi o zgodę „Instaluj nieznane aplikacje” dla przeglądarki: zezwól, wróć i stuknij Zainstaluj. Aktualizacje instalują się na starą wersję, ustawienia zostają.'},dlIphoneSteps:{en:'iPhone and iPad: open play.aao285.gg in Safari, tap Share, then Add to Home Screen. AAO285 then starts full screen from your home screen.',pl:'iPhone i iPad: otwórz play.aao285.gg w Safari, stuknij Udostępnij, potem Do ekranu początkowego. AAO285 uruchomi się wtedy na pełnym ekranie z ekranu początkowego.'},installIosHint:{en:'Install on iPhone: tap Share, then Add to Home Screen.',pl:'Zainstaluj na iPhonie: stuknij Udostępnij, potem Do ekranu początkowego.'},installAndroidHint:{en:'Get the AAO285 app for Android: full screen, straight from your home screen.',pl:'Pobierz aplikację AAO285 na Androida: pełny ekran, start prosto z ekranu głównego.'},installAndroidGo:{en:'Install the app',pl:'Zainstaluj aplikację'},installDismiss:{en:'Close',pl:'Zamknij'},appUpdateTitle:{en:'Update available: a new version of the AAO285 app is ready.',pl:'Dostępna aktualizacja: nowa wersja aplikacji AAO285 jest gotowa.'},appUpdateGo:{en:'Download update',pl:'Pobierz aktualizację'},
 dlRecommended:{en:'Recommended',pl:'Polecane'}, dlForYou:{en:'For your computer',pl:'Dla Twojego komputera'}, dlDesktopF4:{en:'PAC Anticheat built in',pl:'Wbudowany PAC Anticheat'}, dlOsWindows:{en:'Windows',pl:'Windows'}, dlOsWindowsReq:{en:'Windows 10 / 11 · 64-bit · installer in a .zip',pl:'Windows 10 / 11 · 64-bit · instalator w .zip'}, dlOsMac:{en:'macOS',pl:'macOS'}, dlOsMacReq:{en:'Apple silicon and Intel · macOS 12+',pl:'Apple silicon i Intel · macOS 12+'}, dlOsMacIntel:{en:'macOS Intel',pl:'macOS Intel'}, dlOsMacIntelReq:{en:'Intel Mac · macOS 12+',pl:'Mac z Intelem · macOS 12+'}, dlUnsignedNote:{en:'Every download is a .zip: unpack it first (Windows: right-click, Extract All), then start AAO285-Setup. First start on Windows: if "Windows protected your PC" appears, click More info, then Run anyway. On macOS: unzip, move AAO285 to Applications and open it once; when macOS says it was not opened, go to System Settings > Privacy & Security and click Open Anyway (macOS 14 and older: right-click the app, Open). On Linux: make the AppImage executable (right-click > Properties > "Executable as program", or chmod +x) and start it; no FUSE package is needed.',pl:'Każde pobranie to plik .zip: najpierw go rozpakuj (Windows: prawy przycisk, Wyodrębnij wszystkie), potem uruchom AAO285-Setup. Pierwszy start na Windows: jeśli pojawi się „System Windows ochronił ten komputer”, kliknij Więcej informacji, potem Uruchom mimo to. Na macOS: rozpakuj, przenieś AAO285 do Aplikacji i otwórz raz; gdy macOS napisze, że aplikacja nie została otwarta, wejdź w Ustawienia systemowe > Prywatność i ochrona i kliknij Otwórz mimo to (macOS 14 i starsze: prawy przycisk na aplikacji, Otwórz). Na Linuksie: nadaj plikowi AppImage prawo uruchamiania (prawy przycisk > Właściwości > „Uruchamianie jako program” albo chmod +x) i uruchom go; żaden pakiet FUSE nie jest potrzebny.'}, dlOsLinux:{en:'Linux',pl:'Linux'}, dlOsLinuxReq:{en:'AppImage · 64-bit · Ubuntu, Fedora, Arch, SteamOS',pl:'AppImage · 64-bit · Ubuntu, Fedora, Arch, SteamOS'}, dlMacIntelLink:{en:'Intel Mac: direct download',pl:'Mac z Intelem: pobierz bezpośrednio'}, dlDesktopTitle:{en:'Desktop launcher',pl:'Launcher na komputer'},dlDesktopText:{en:'Our launcher installs the full America\'s Army 2.8.5 and keeps it up to date. On Windows it starts the original game with your PC\'s full power; on macOS and Linux it runs the built-in engine. Same account, servers and friends as in the browser.',pl:'Nasz launcher instaluje pełne America\'s Army 2.8.5 i dba o aktualizacje. Na Windows uruchamia oryginalną grę z pełną mocą komputera, na macOS i Linuksie wbudowany silnik. To samo konto, serwery i znajomi co w przeglądarce.'},
 dlDesktopF1:{en:'Windows 10/11, macOS 12+ and Linux (64-bit)',pl:'Windows 10/11, macOS 12+ i Linux (64-bit)'},dlDesktopF2:{en:'About 4.5 GB of disk space',pl:'Około 4,5 GB na dysku'},dlDesktopF3:{en:'Installs and updates the game for you',pl:'Instaluje i aktualizuje grę za Ciebie'},dlDesktopGo:{en:'Download for Windows',pl:'Pobierz na Windows'},dlDesktopGoMac:{en:'Download for macOS',pl:'Pobierz na macOS'},
 autoAdminNote:{en:'You are server admin automatically on our servers.',pl:'Na naszych serwerach jesteś automatycznie adminem serwera.'},errCountry:{en:'Invalid country.',pl:'Nieprawidłowy kraj.'},errPickCountry:{en:'Choose a country.',pl:'Wybierz kraj.'},errPasswordShort:{en:'The password must have at least 8 characters.',pl:'Hasło musi mieć co najmniej 8 znaków.'},errCurrentPassword:{en:'The current password is wrong.',pl:'Obecne hasło jest nieprawidłowe.'},errEmail:{en:'Invalid e-mail address.',pl:'Nieprawidłowy adres e-mail.'},errSessionExpired:{en:'Your session has expired, sign in again.',pl:'Logowanie wygasło, zaloguj się ponownie.'},errNotSignedIn:{en:'You are not signed in.',pl:'Nie zalogowano.'},errGameTicket:{en:'Invalid game ticket.',pl:'Nieprawidłowy bilet gry.'},errTooLarge:{en:'The request is too large.',pl:'Za duże żądanie.'},errNoPlayer:{en:'There is no player with this name.',pl:'Nie ma gracza o tej nazwie.'},errAddSelf:{en:'You cannot add yourself.',pl:'Nie możesz dodać siebie.'},errUnknownApi:{en:'Unknown API address.',pl:'Nieznany adres API.'},errSettings:{en:'Invalid settings.',pl:'Nieprawidłowe ustawienia.'},errValue:{en:'Invalid value: {k}.',pl:'Nieprawidłowa wartość: {k}.'},errAudioDevice:{en:'Invalid audio device.',pl:'Nieprawidłowe urządzenie audio.'},errResolution:{en:'Invalid resolution.',pl:'Nieprawidłowa rozdzielczość.'},errIniFiles:{en:'Allowed files: ArmyOps.ini, User.ini.',pl:'Dozwolone pliki: ArmyOps.ini, User.ini.'},errIniTooBig:{en:'{f} is too large (max. 256 KB).',pl:'{f} jest za duży (maks. 256 KB).'},errAvatar:{en:'Picture: PNG, JPEG or WebP, up to 200 KB.',pl:'Zdjęcie: PNG, JPEG lub WebP, do 200 KB.'},errRenameWait:{en:'The player name can be changed once every 24 hours. Try again in {t}.',pl:'Nazwę gracza można zmienić raz na 24 godziny. Spróbuj ponownie za {t}.'},hubVersion:{en:'Game client 2.8.5',pl:'Klient gry 2.8.5'},gameScreen:{en:'Game screen',pl:'Ekran gry'},chatChannels:{en:'Channels',pl:'Kanały'},
 passwordProtected:{en:'Password required',pl:'Wymagane hasło'},
 donate:{en:'Donate',pl:'Wesprzyj'},perMonth:{en:'per month',pl:'miesięcznie'},
 donateIntro:{en:'The servers and the work on the game are paid for by players. Donate monthly and become a VIP: a thank-you you can see, never an advantage in the game.',pl:'Serwery i prace nad grą opłacają gracze. Wspieraj co miesiąc i zostań VIP-em: to widoczne podziękowanie, nigdy przewaga w grze.'},
 perkBadge:{en:'VIP badge next to your name in the chat, the online list and your Personnel Jacket',pl:'Odznaka VIP obok nicku w czacie, na liście online i w Personnel Jacket'},
 perkChat:{en:'Highlighted messages in the chat',pl:'Podświetlone wiadomości w czacie'},
 perkDiscord:{en:'VIP role and a private VIP channel on our Discord',pl:'Ranga VIP i prywatny kanał VIP na naszym Discordzie'},
 perkEarly:{en:'Early access to new maps and test servers',pl:'Wcześniejszy dostęp do nowych map i serwerów testowych'},
 donorAnonymous:{en:'Someone',pl:'Ktoś'},donatedLine:{en:'supported the project with',pl:'wsparł projekt kwotą'},
 donateIntro2:{en:'AAO285 is free and stays free. Every donation keeps it alive and growing, and every donor is thanked in the chat.',pl:'AAO285 jest darmowe i takie zostanie. Każda wpłata utrzymuje projekt przy życiu i pozwala mu rosnąć, a każdy darczyńca dostaje podziękowanie na czacie.'},
 donateAmount:{en:'Amount',pl:'Kwota'},donateShowName:{en:'Show my name in the chat',pl:'Pokaż mój nick na czacie'},
 donateMessage:{en:'Short message for the chat (optional)',pl:'Krótka wiadomość na czat (opcjonalnie)'},
 donateWhere:{en:'Where the money goes',pl:'Na co idą pieniądze'},
 useDev:{en:'Development of the platform',pl:'Rozwój platformy'},useDevT:{en:'New maps, features, the PC launcher and mobile play',pl:'Nowe mapy, funkcje, launcher na PC i gra na telefonie'},
 useServers:{en:'Servers',pl:'Utrzymanie serwerów'},useServersT:{en:'Game servers, hosting of the game files, backups',pl:'Serwery gry, hosting plików gry, kopie zapasowe'},
 useMarketing:{en:'Marketing',pl:'Działania marketingowe'},useMarketingT:{en:'Bringing old and new players back to the front',pl:'Sprowadzanie starych i nowych graczy z powrotem na front'},
 usePrize:{en:'Prize pools',pl:'Pule nagród'},usePrizeT:{en:'Prizes for scrims, cups and tournaments',pl:'Nagrody w scrimach, pucharach i turniejach'},
 donateSoon:{en:'Payments open soon. The amount you choose here will be ready to send.',pl:'Płatności ruszą wkrótce. Wybrana tutaj kwota będzie gotowa do wysłania.'},
 donateBtnAmount:{en:'Donate {a}',pl:'Wesprzyj kwotą {a}'},
 vipFair:{en:'No in-game advantage: same weapons, same rules, fair play for everyone.',pl:'Bez przewagi w grze: te same bronie, te same zasady, uczciwa gra dla wszystkich.'},
 vipHow:{en:'After donating, send your player name to an admin on Discord. VIP is switched on within 24 hours.',pl:'Po wpłacie wyślij nazwę gracza adminowi na Discordzie. VIP zostanie włączony w ciągu 24 godzin.'},
 vipActive:{en:'You are a VIP until {d}. Thank you for keeping the servers running!',pl:'Jesteś VIP-em do {d}. Dzięki, że utrzymujesz serwery!'},
 reportPlayer:{en:'Report player',pl:'Zgłoś gracza'},reporting:{en:'Reporting',pl:'Zgłaszasz'},reportReason:{en:'Reason',pl:'Powód'},
 rCheating:{en:'Cheating',pl:'Oszukiwanie (cheater)'},rGriefing:{en:'Griefing, team killing',pl:'Griefing, zabijanie swoich'},rTrolling:{en:'Trolling',pl:'Trollowanie'},
 rAbuse:{en:'Offensive chat or name',pl:'Obraźliwy czat lub nick'},rOther:{en:'Other',pl:'Inne'},
 kWallhack:{en:'Wallhack',pl:'Wallhack'},kAimbot:{en:'Aimbot',pl:'Aimbot'},kGhosting:{en:'Ghosting (passing info as dead or spectator)',pl:'Ghosting (podpowiadanie jako martwy lub widz)'},
 kSpeedhack:{en:'Speed hack or teleport',pl:'Speed hack lub teleport'},kOther:{en:'Other cheat',pl:'Inny cheat'},
 reportDetails:{en:'Details',pl:'Szczegóły'},reportDetailsHint:{en:'Server, map, time, what you saw (optional, required for Other)',pl:'Serwer, mapa, godzina, co widziałeś (opcjonalnie, wymagane przy Inne)'},
 sendReport:{en:'Send report',pl:'Wyślij zgłoszenie'},reportSent:{en:'Report sent. Admins will review it.',pl:'Zgłoszenie wysłane. Admini je sprawdzą.'},
 reportPickReason:{en:'Choose a reason.',pl:'Wybierz powód.'},reportPickKind:{en:'Choose the type of cheat.',pl:'Wybierz rodzaj cheata.'},reportNeedDetails:{en:'Describe what happened.',pl:'Opisz, co się stało.'},
 reportAgain:{en:'You already reported this player today.',pl:'Ten gracz był już dziś przez Ciebie zgłoszony.'},reportTooMany:{en:'Too many reports, try again later.',pl:'Za dużo zgłoszeń, spróbuj później.'},
 helpReportQ:{en:'How do I report a cheater?',pl:'Jak zgłosić cheatera?'},
 helpReportA:{en:'Open the player\'s Personnel Jacket (click their name in the chat or the Tracker) and choose Report player.',pl:'Otwórz Personnel Jacket gracza (kliknij jego nick w czacie albo w Trackerze) i wybierz Zgłoś gracza.'},
 honor:{en:'Honor',pl:'Honor'},
 honorN:{en:'Honor {n}',pl:'Honor {n}'},memberSince:{en:'Member since {d}',pl:'Gracz od {d}'},
 friendsOnline:{en:'{n} of {total} online',pl:'{n} z {total} online'},onlineInGame:{en:'Online · in game',pl:'Online · w grze'},
 onlineLauncher:{en:'Online · in the launcher',pl:'Online · w launcherze'},lastSeen:{en:'Offline · last seen {t}',pl:'Offline · ostatnio {t}'},
 noSuchPlayer:{en:'There is no player with this name.',pl:'Nie ma gracza o tej nazwie.'},cantAddSelf:{en:'You cannot add yourself.',pl:'Nie możesz dodać siebie.'},
 alreadyFriend:{en:'Already on your friends list.',pl:'Ten gracz jest już na liście znajomych.'},notSetUp:{en:'Not set up yet',pl:'Jeszcze nieustawione'},
 rendererInfo:{en:'Auto uses WebGPU when it runs on your graphics card and WebGL2 elsewhere (and on Linux). Applies from the next game start.',pl:'Auto używa WebGPU, gdy działa na karcie graficznej, a w innym razie (i na Linuksie) WebGL2. Działa od następnego startu gry.'},
 auto_renderer:{en:'Auto (WebGPU when available)',pl:'Auto (WebGPU, jeśli dostępne)'},
 resolutionHint:{en:'Size the game renders at (viewport keys in ArmyOps.ini). Lower values give more FPS on weaker hardware.',pl:'Rozmiar obrazu, w którym gra renderuje (klucze viewport w ArmyOps.ini). Niższe wartości dają więcej FPS na słabszym sprzęcie.'},
 resolutionDefault:{en:'1024 × 768 (default)',pl:'1024 × 768 (domyślnie)'},gammaLabel:{en:'Gamma',pl:'Gamma'},Stereo:{en:'Stereo',pl:'Stereo'},Standard:{en:'Standard',pl:'Standard'},
 sampleRateAuto:{en:'Automatic',pl:'Automatycznie'},sampleRateAutoN:{en:'Automatic ({r} Hz)',pl:'Automatycznie ({r} Hz)'},showDevices:{en:'Show devices',pl:'Pokaż urządzenia'},
 detectedAudio:{en:'Detected: {c} channels, {r} Hz',pl:'Wykryto: {c} kanały, {r} Hz'},channelsRate:{en:'{c} channels, {r} Hz',pl:'{c} kanały, {r} Hz'},
 launcherH:{en:'Launcher',pl:'Launcher'},
 menuMuted:{en:'{n} muted (voice, this match).',pl:'{n} wyciszony (głos, ten mecz).'},menuUnmuted:{en:'{n} unmuted.',pl:'{n} znów słyszalny.'},
 menuReported:{en:'{n} reported. Thank you, the staff will look at it.',pl:'{n} zgłoszony. Dziękujemy, staff to sprawdzi.'},menuReportFailed:{en:'The report did not go through: {e}',pl:'Zgłoszenie nie przeszło: {e}'},
 menuSkinLabel:{en:'In-game menu look',pl:'Wygląd menu w grze'},menuSkinHint:{en:'The Esc menu in the game (Score, Weapon class, Team...): the original America\'s Army colours or the dark glass design.',pl:'Menu Esc w grze (Score, Weapon class, Team...): oryginalne kolory America\'s Army albo ciemny szklany projekt.'},
 menuSkinOriginal:{en:'Original',pl:'Oryginalne'},menuSkinDark:{en:'Dark glass',pl:'Ciemne szkło'},hudH:{en:"HUD",pl:"HUD"},hudOpacityLabel:{en:"HUD opacity",pl:"Przezroczystość HUD"},hudOpacityHint:{en:"How solid the game HUD is drawn. It never goes below 30 %, so the HUD cannot disappear by accident.",pl:"Jak wyraźnie rysowany jest HUD gry. Nigdy poniżej 30%, więc HUD nie zniknie przez przypadek."},hudAmmoLabel:{en:"Ammo count",pl:"Licznik amunicji"},hudWeaponLabel:{en:"Weapon and fire mode",pl:"Broń i tryb ognia"},hudGrenadesLabel:{en:"Grenades",pl:"Granaty"},hudHealthLabel:{en:"Health",pl:"Zdrowie"},hudMedicalLabel:{en:"Medical status",pl:"Stan medyczny"},hudCompassLabel:{en:"Compass",pl:"Kompas"},hudRadarLabel:{en:"Radar (minimap)",pl:"Radar (minimapa)"},hudTimerLabel:{en:"Round timer",pl:"Czas rundy"},hudObjectivesLabel:{en:"Objectives",pl:"Cele misji"},hudShowHint:{en:"Shown on the game HUD (in the browser and in the original game).",pl:"Widoczne na HUD gry (w przeglądarce i w oryginalnej grze)."},fpsOverlayLabel:{en:'FPS counter on the game screen',pl:'Licznik FPS na ekranie gry'},fpsOverlayHint:{en:'A small counter in the corner of the game, also in fullscreen. Green 50+, yellow 30+, red below 30.',pl:'Mały licznik w rogu gry, także na pełnym ekranie. Zielony 50+, żółty 30+, czerwony poniżej 30.'},fpsBarLabel:{en:'FPS in the top bar',pl:'FPS w górnym pasku'},fpsBarHint:{en:'Shows FPS in the top bar while playing.',pl:'Pokazuje FPS w górnym pasku podczas gry.'},
 iniClear:{en:'Clear',pl:'Wyczyść'},iniEmptyNote:{en:'An empty file means the game uses its original file with the options from the other tabs.',pl:'Pusty plik oznacza, że gra używa oryginalnego pliku z opcjami z pozostałych zakładek.'},
 optionsTagged:{en:'Options tagged',pl:'Opcje oznaczone'},iniSync:{en:"Files are saved to {name}'s account and loaded on any computer after sign-in.",pl:'Pliki zapisują się na koncie {name} i wczytują na każdym komputerze po zalogowaniu.'},
 iniSaved:{en:'Saved with Save below',pl:'Zapisywane przyciskiem Zapisz'},iniContents:{en:'{f} contents',pl:'Zawartość {f}'},iniMissing:{en:'The original {f} is not available on this server.',pl:'Oryginalny {f} nie jest dostępny na tym serwerze.'},
 lastStart:{en:'{n} MB at the last start',pl:'{n} MB przy ostatnim starcie'},filesOnDemand:{en:'Files download when the game needs them',pl:'Pliki pobierają się, gdy gra ich potrzebuje'},
 someFeaturesChrome:{en:'Some options need Chrome or Edge',pl:'Część opcji wymaga Chrome lub Edge'},storageOf:{en:'{u} of {q} available',pl:'{u} z {q} dostępnych'},
 deleted:{en:'Deleted',pl:'Usunięto'},copied:{en:'Copied',pl:'Skopiowano'},copyFailed:{en:'Copy failed',pl:'Nie skopiowano'},
 jacketEyebrow:{en:'Personnel jacket · Service no. {n}',pl:'Teczka personalna · Nr służbowy {n}'},america_s_army_2_8_5:{en:"America's Army 2.8.5",pl:"America's Army 2.8.5"},
 name_history:{en:'Name history',pl:'Historia nazw'},hide_name_history:{en:'Hide name history',pl:'Ukryj historię nazw'},player_name_history:{en:'Player name history',pl:'Historia nazwy gracza'},
 current:{en:'Current',pl:'Obecna'},to:{en:'to',pl:'do'},today:{en:'today',pl:'dziś'},
 stats_stay_on_one_account_name_changes_are_logge:{en:'Stats stay on one account. Name changes are logged with the date.',pl:'Statystyki zostają na jednym koncie. Zmiany nazwy są zapisywane z datą.'},
 noClan:{en:'No clan yet',pl:'Bez klanu'},onlineInGameC:{en:'Online, in game',pl:'Online, w grze'},friendAdded:{en:'Friend added',pl:'Dodano do znajomych'},open_clan:{en:'Open clan',pl:'Otwórz klan'},
 positions:{en:'#{g} global · #{c} in {n}',pl:'#{g} globalnie · #{c} w kraju {n}'},notRankedYet:{en:'Not ranked yet',pl:'Jeszcze bez pozycji'},
 honorNeed:{en:'{p}% · {n} score needed',pl:'{p}% · brakuje {n} pkt'},maxHonor:{en:'Highest honor reached',pl:'Najwyższy honor'},
 promotion:{en:'Rank: {r}. Promotion to {n}: {s} score to go.',pl:'Stopień: {r}. Awans na {n}: brakuje {s} pkt wyniku.'},topRank:{en:'Rank: {r}. Highest rank.',pl:'Stopień: {r}. Najwyższy stopień.'},
 kdLabel:{en:'K/D',pl:'K/D'},perHour:{en:'{n} per hour',pl:'{n} na godzinę'},underHour:{en:'Less than an hour played',pl:'Mniej niż godzina gry'},roundsN:{en:'{n} rounds',pl:'Rund: {n}'},
 noRoundsShort:{en:'No rounds tracked yet',pl:'Brak rozegranych rund'},noRoundsShortFull:{en:'No rounds tracked yet.',pl:'Brak rozegranych rund.'},
 noRoundsYet:{en:'No rounds tracked yet. Stats appear here after the first tracked round on a multiplayer server.',pl:'Brak rozegranych rund. Statystyki pojawią się po pierwszej rundzie na serwerze z Trackerem.'},
 popularityHint:{en:'Friends and profile views in the last 30 days.',pl:'Znajomi i wyświetlenia profilu w ostatnich 30 dniach.'},
 bestDay:{en:'Last 30 days · best day {n} pts',pl:'Ostatnie 30 dni · najlepszy dzień {n} pkt'},last30:{en:'Last 30 days',pl:'Ostatnie 30 dni'},
 mapsN:{en:'Maps ({n})',pl:'Mapy ({n})'},enter_a_map_name:{en:'Enter a map name',pl:'Wpisz nazwę mapy'},noMapsYet:{en:'No maps played on tracked servers yet.',pl:'Brak map rozegranych na serwerach z Trackerem.'},
 noMapMatch:{en:'No map matches this name.',pl:'Żadna mapa nie pasuje do tej nazwy.'},details:{en:'Details',pl:'Szczegóły'},hide:{en:'Hide',pl:'Ukryj'},
 last_seen:{en:'Last seen',pl:'Ostatnio'},time_played:{en:'Time played',pl:'Czas gry'},match_history:{en:'Match history',pl:'Historia meczów'},
 filterWith:{en:'Filter matches played with...',pl:'Filtruj mecze z graczem...'},jkWithShort:{en:'With',pl:'Z'},noMatchesYet:{en:'No matches tracked yet. A round enters history when at least 3 people are playing.',pl:'Brak zapisanych meczów. Runda trafia do historii, gdy grają co najmniej 3 osoby.'},
 noMatchMatch:{en:'No match with this player.',pl:'Brak meczu z tym graczem.'},server_and_map:{en:'Server and map',pl:'Serwer i mapa'},played:{en:'Played',pl:'Rozegrano'},
 kdPair:{en:'K / D',pl:'K / D'},kdr:{en:'KDR',pl:'KDR'},length:{en:'Length',pl:'Długość'},withN:{en:'With {n}',pl:'Z: {n}'},load_more_matches:{en:'Load more matches',pl:'Wczytaj więcej meczów'},
 lastTracked:{en:'Last tracked: {s}, {d}',pl:'Ostatni zapis: {s}, {d}'},playtimeDay:{en:'{h} h ({d} h/day)',pl:'{h} h ({d} h/dzień)'},
 noFriendsOnline:{en:'No friends online right now.',pl:'Nikt ze znajomych nie jest teraz online.'},bannerHint:{en:'Paste it on a forum or in your signature.',pl:'Wklej na forum albo w podpisie.'},
 statsUnavailable:{en:'Stats are not available right now. Try again in a moment.',pl:'Statystyki są teraz niedostępne. Spróbuj za chwilę.'},
 trackingN:{en:'Tracking {p} players with {k} kills. Only tracked servers count.',pl:'Śledzimy {p} graczy i {k} zabójstw. Liczą się tylko serwery z Trackerem.'},
 trackingNone:{en:'The Tracker fills in once the multiplayer servers run. Only tracked servers count.',pl:'Tracker zapełni się, gdy ruszą serwery gry. Liczą się tylko serwery z Trackerem.'},
 noClansYet:{en:'No clans yet. Clan stats are the sum of their members.',pl:'Brak klanów. Statystyki klanu to suma jego członków.'},noClansMatch:{en:'No clan matches these filters.',pl:'Żaden klan nie pasuje do filtrów.'},
 searchClan:{en:'Search clan',pl:'Szukaj klanu'},pageInfo:{en:'Page {p} of {n} · {k} per page',pl:'Strona {p} z {n} · {k} na stronę'},killsKd:{en:'{k} kills · K/D {d}',pl:'{k} zabójstw · K/D {d}'},
 clanCol:{en:'Clan',pl:'Klan'},scoreNeeded:{en:'Score from',pl:'Wynik od'},
 trackerClans:{en:'Tracker · Clans',pl:'Tracker · Klany'},noSuchClan:{en:'There is no clan with this tag.',pl:'Nie ma klanu z tym tagiem.'},clan_profile:{en:'Clan profile',pl:'Profil klanu'},
 registered:{en:'Registered {d}',pl:'Założony {d}'},clanPos:{en:'#{n} in the clan Tracker',pl:'#{n} w Trackerze klanów'},clan_discord:{en:'Clan Discord',pl:'Discord klanu'},share:{en:'Share',pl:'Udostępnij'},
 online_now:{en:'Online now',pl:'Teraz online'},total_kills:{en:'Total kills',pl:'Zabójstwa razem'},total_deaths:{en:'Total deaths',pl:'Zgony razem'},sumOf:{en:'Sum of {n} members',pl:'Suma {n} członków'},
 clan_average:{en:'Clan average',pl:'Średnia klanu'},membersN:{en:'Members ({n})',pl:'Członkowie ({n})'},member:{en:'Member',pl:'Członek'},joined:{en:'Joined',pl:'Dołączył'},
 registerFailed:{en:'Registration failed',pl:'Nie udało się założyć konta'},
 create_account_and_play:{en:'Create account and play',pl:'Załóż konto i graj'},
 create_a_player_account:{en:'Create a player account',pl:'Załóż konto gracza'},
 noServer:{en:'No servers right now.',pl:'Brak serwerów.'},noFriends:{en:'No friends yet. Add a player by name to see when they are online.',pl:'Nie masz jeszcze znajomych. Dodaj gracza po nazwie, aby widzieć, kiedy jest online.'},
 online:{en:'Online',pl:'Online'},offline:{en:'Offline',pl:'Offline'},remove:{en:'Remove',pl:'Usuń'},
 firstStart:{en:'First start',pl:'Pierwszy start'},fromBrowser:{en:'{n} MB loaded from your browser, not downloaded again.',pl:'{n} MB wczytane z przeglądarki, bez ponownego pobierania.'},startingEngine:{en:'Starting the game engine',pl:'Uruchamianie silnika gry'},loadingMap:{en:'Loading the map',pl:'Wczytywanie mapy'},connectingServer:{en:'Connecting to the server',pl:'Łączenie z serwerem'},preparingMap:{en:'Preparing the map',pl:'Przygotowanie mapy'},joiningServer:{en:'Joining the game',pl:'Dołączanie do gry'},
 ready:{en:'Game running',pl:'Gra działa'},stopped:{en:'Game stopped',pl:'Gra zatrzymana'},
 noIsolation:{en:'The server does not send COOP/COEP headers. Run serve-isolated.py.',pl:'Serwer nie wysyła nagłówków COOP/COEP. Uruchom serve-isolated.py.'},
 server:{en:'Server',pl:'Serwer'},ping:{en:'Ping',pl:'Ping'},kia:{en:'KIA',pl:'KIA'},test:{en:'Test',pl:'Test'},demo:{en:'Demo',pl:'Demo'},
 modeStandard:{en:'Standard',pl:'Standard'},modeCOOP:{en:'COOP',pl:'COOP'},
 demoServer:{en:'Sample server from the design. Joining opens when the multiplayer servers run.',pl:'Przykładowy serwer z projektu. Dołączanie ruszy, gdy wystartują serwery gry.'},
 enterPassword:{en:'Enter the server password.',pl:'Wpisz hasło serwera.'},
 orSignInWith:{en:'Or sign in with',pl:'Albo zaloguj się przez'},
 setupTitle:{en:'Set up your profile',pl:'Ustaw swój profil'},setupFailed:{en:'Profile not saved',pl:'Nie zapisano profilu'},saveAndPlay:{en:'Save and play',pl:'Zapisz i graj'},
 setupNote:{en:'Signed in with {p}{e}. Pick the name you will play under and your country. This starts your personnel jacket: the name shows in game, in the Tracker and on your profile.',
  pl:'Zalogowano przez {p}{e}. Wybierz nazwę, pod którą będziesz grać, i swój kraj. Od tego zaczyna się Twoja teczka: nazwa jest widoczna w grze, w Trackerze i na profilu.'},
 this_is_your_name_in_game_3_to_20_characters:{en:'4 to 19 characters.',pl:'Od 4 do 19 znaków.'},
 nameRule:{en:'Player name: 4 to 19 characters, letters, digits and _ . - = [ ] { } ( ) | ^ ~ ! * +, no spaces.',pl:'Nazwa gracza: od 4 do 19 znaków, litery, cyfry i _ . - = [ ] { } ( ) | ^ ~ ! * +, bez spacji.'},
 nameTaken:{en:'This player name is already taken.',pl:'Ta nazwa gracza jest już zajęta.'},
 chooseCountry:{en:'Choose a country',pl:'Wybierz kraj'},countryRequired:{en:'Choose your country.',pl:'Wybierz swój kraj.'},
 oauth_not_configured:{en:'Sign-in with this service is not set up on this server yet.',pl:'Logowanie przez ten serwis nie jest jeszcze skonfigurowane na tym serwerze.'},
 oauth_cancelled:{en:'Sign-in was cancelled.',pl:'Logowanie zostało anulowane.'},
 oauth_state:{en:'Sign-in expired. Try again.',pl:'Logowanie wygasło. Spróbuj ponownie.'},
 oauth_failed:{en:'The service did not confirm the sign-in. Try again.',pl:'Serwis nie potwierdził logowania. Spróbuj ponownie.'},
 mouseHint:{en:'Click the screen to capture the mouse. <b>Esc</b> releases it.',pl:'Kliknij w ekran, aby przechwycić mysz. <b>Esc</b> ją zwalnia.'},
 introSkip:{en:'Enter, Esc or click to skip',pl:'Enter, Esc lub kliknięcie: pomiń'},
 profileSettings:{en:'Profile settings',pl:'Ustawienia profilu'},profilePicture:{en:'Profile picture',pl:'Zdjęcie profilowe'},removePicture:{en:'Remove',pl:'Usuń'},
 notSaved:{en:'Not saved',pl:'Nie zapisano'},saved:{en:'Saved.',pl:'Zapisano.'},avatarUnreadable:{en:'This picture cannot be read. Use a PNG, JPEG or WebP image.',pl:'Nie można odczytać tego zdjęcia. Użyj obrazu PNG, JPEG lub WebP.'},musicCredit:{en:'Launcher music',pl:'Muzyka w launcherze'},nameChangeHint:{en:'4 to 19 characters.',pl:'Od 4 do 19 znaków.'},
 changePassword:{en:'Change password',pl:'Zmień hasło'},setPassword:{en:'Set a password (optional)',pl:'Ustaw hasło (opcjonalnie)'},currentPassword:{en:'Current password',pl:'Obecne hasło'},newPassword:{en:'New password, at least 8 characters',pl:'Nowe hasło, co najmniej 8 znaków'},
 passwordChanged:{en:'Password changed.',pl:'Hasło zmienione.'},linkedAccounts:{en:'Sign-in',pl:'Logowanie'},linkedWith:{en:'Player name and password{p}.',pl:'Nazwa gracza i hasło{p}.'},linkedOnly:{en:'Signed in with {p}. You can also set a password above.',pl:'Logujesz się przez {p}. Możesz też ustawić hasło powyżej.'},
 training:{en:'Training',pl:'Trening'},trainingOverview:{en:'Overview',pl:'Przegląd'},
 trainingQualified:{en:'You are fully qualified. Every player starts with all training completed, so every map and server is open. You can still play the training missions whenever you like.',pl:'Masz wszystkie kwalifikacje. Każdy gracz zaczyna z ukończonymi treningami, więc każda mapa i serwer są otwarte. Misje treningowe możesz zagrać, kiedy tylko chcesz.'},
 trainingCompleted:{en:'Completed',pl:'Ukończone'},trainingCourses:{en:'Courses',pl:'Kursy'},trainingMissionsLabel:{en:'Missions',pl:'Misje'},
 trainingHeroEyebrow:{en:'Fully qualified',pl:'Pełne kwalifikacje'},trainingHeroTitle:{en:'All training completed',pl:'Wszystkie szkolenia ukończone'},
 trainingMissionCount:{en:'{n} missions',pl:'Misje: {n}'},trainingSubtitle:{en:'All courses are completed for every player. Play any mission for fun.',pl:'Każdy gracz ma ukończone wszystkie kursy. Każdą misję możesz zagrać dla przyjemności.'},trainingPlay:{en:'Play',pl:'Zagraj'},trainingMissions:{en:'{n} missions, all completed.',pl:'Misje: {n}, wszystkie ukończone.'},
 stillOnServer:{en:'You are still on this server from your previous session. Wait about 30 seconds until the server frees your seat, then join again.',pl:'Wciąż jesteś na tym serwerze z poprzedniej sesji. Poczekaj około 30 sekund, aż serwer zwolni Twoje miejsce, i dołącz ponownie.'},
 ncPacCheck:{en:'PAC: checking game files',pl:'PAC: sprawdzanie plików gry'},ncPacFiles:{en:'PAC Anticheat · {p}%',pl:'PAC Anticheat · {p}%'},
 pacDetected:{en:'PAC: violation detected',pl:'PAC: wykryto naruszenie'},pacDetectedShort:{en:'PAC: violation detected.',pl:'PAC: wykryto naruszenie.'},
 pacBlocked:{en:'Game files were changed or added ({code}). Repair restores the original files, then join again.',pl:'Pliki gry zostały zmienione lub dodane ({code}). Napraw przywróci oryginalne pliki, potem dołącz ponownie.'},
 pacBannedPlay:{en:'This account or this computer is banned by PAC Anticheat ({code}).',pl:'To konto lub ten komputer ma bana od PAC Anticheat ({code}).'},
 pacRepair:{en:'Repair files',pl:'Napraw pliki'},
 mapRankingOf:{en:'Top players on {m}',pl:'Najlepsi gracze na mapie {m}'},
 resolutionScreen:{en:'Your screen: {r}',pl:'Twój ekran: {r}'},
 jkBannedPerm:{en:'Banned permanently',pl:'Zbanowany permanentnie'},jkBannedUntil:{en:'Banned until {d}',pl:'Zbanowany do {d}'},
 jkBannedPac:{en:'PAC Anticheat: cheating',pl:'PAC Anticheat: cheatowanie'},jkBannedStaff:{en:'Banned by the staff',pl:'Ban od administracji'},
 pacTag:{en:'PAC',pl:'PAC'},pacBanLine:{en:'{name} has been permanently banned for cheating ({cheat}).',pl:'{name} dostał permanentnego bana za cheatowanie ({cheat}).'},
 bannedSettingsFixed:{en:'Not allowed on AAO285 servers and set back to default: {list}. Admins are notified.',pl:'Niedozwolone na serwerach AAO285, przywrócono domyślne: {list}. Admini zostali powiadomieni.'},
 ncStarting:{en:'Starting the game',pl:'Uruchamianie gry'},ncConnecting:{en:'Connecting to the server',pl:'Łączenie z serwerem'},
 ncLoading:{en:'Loading the map',pl:'Wczytywanie mapy'},ncReady:{en:'Ready. Hooah!',pl:'Gotowe. Hooah!'},ncFailed:{en:'Could not start',pl:'Nie udało się'},
 ncCancel:{en:'Cancel',pl:'Anuluj'},ncClose:{en:'Close',pl:'Zamknij'},ncHint:{en:'the game opens in its own window',pl:'gra otworzy się we własnym oknie'},
 nativeStarting:{en:'Starting America\'s Army…',pl:'Uruchamianie America\'s Army…'},
 nativeJoined:{en:'You are on the server. Good luck, soldier!',pl:'Jesteś na serwerze. Powodzenia, żołnierzu!'},
 nativeJoinFailed:{en:'Could not join the server. Try again in a moment.',pl:'Nie udało się dołączyć do serwera. Spróbuj ponownie za chwilę.'},
 nativeClosed:{en:'Game closed. Welcome back.',pl:'Gra zamknięta. Witaj z powrotem.'},
 nativeRunning:{en:'The game is already running.',pl:'Gra już działa.'},
 nativeNoPort:{en:'This server does not take PC game connections right now.',pl:'Ten serwer nie przyjmuje teraz połączeń z gry na PC.'},
 pcAddress:{en:'PC game',pl:'Gra na PC'},modeBorderless:{en:'Borderless',pl:'Bez ramki'},borderlessHint:{en:'Borderless: a window the size of the screen without a frame. No exclusive full screen, so minimizing, Alt+Tab and resolution changes stay clean (Windows app).',pl:'Bez ramki: okno wielkości ekranu bez ramki. Bez wyłącznego pełnego ekranu, więc minimalizowanie, Alt+Tab i zmiany rozdzielczości działają czysto (aplikacja Windows).'},kindMapvote:{en:"Core Gameplay",pl:"Klasyczna rozgrywka"},kindCoop:{en:"Team Play",pl:"Gra zespołowa"},kindEs2:{en:"ES2",pl:"ES2"},kindFfa:{en:"Free For All",pl:"Każdy na każdego"},kindTest:{en:"Test & Development",pl:"Testy i rozwój"},srvTickHint:{en:"Server tick rate: {n} updates per second",pl:"Tickrate serwera: {n} aktualizacji na sekundę"},favorites:{en:"Favorites",pl:"Ulubione"},favAdd:{en:"Add to favorites",pl:"Dodaj do ulubionych"},favRemove:{en:"Remove from favorites",pl:"Usuń z ulubionych"},favSignIn:{en:"Sign in to save favorites",pl:"Zaloguj się, aby zapisywać ulubione"},
 nativeFailed:{en:'The game could not start. Check the game files (Game > Game Files).',pl:'Nie udało się uruchomić gry. Sprawdź pliki gry (Game > Game Files).'},
 desktopUpdateRequired:{en:'A launcher update is required to play: install it from the update window (the app restarts by itself on Windows).',pl:'Aby grać, potrzebna jest aktualizacja launchera: zainstaluj ją z okna aktualizacji (na Windows aplikacja uruchomi się sama).'},
 forgotTitle:{en:'Forgot your password?',pl:'Nie pamiętasz hasła?'},
 forgotNote:{en:'Enter your player name or the email of your account. If the account has an email, we send a link to set a new password (valid for 60 minutes).',pl:'Wpisz nazwę gracza albo email konta. Jeśli konto ma email, wyślemy link do ustawienia nowego hasła (ważny 60 minut).'},
 forgotWho:{en:'Player name or email',pl:'Nazwa gracza albo email'},
 forgotSend:{en:'Send the link',pl:'Wyślij link'},
 forgotSent:{en:'If this account has an email, the link is on its way. Check the inbox and the spam folder.',pl:'Jeśli to konto ma email, link już leci. Sprawdź skrzynkę i folder spam.'},
 resetTitle:{en:'Set a new password',pl:'Ustaw nowe hasło'},
 resetNote:{en:'New password for {n}. Every device is signed out afterwards.',pl:'Nowe hasło dla {n}. Potem wszystkie urządzenia zostaną wylogowane.'},
 resetRepeat:{en:'Repeat the new password',pl:'Powtórz nowe hasło'},
 resetSave:{en:'Save the new password',pl:'Zapisz nowe hasło'},
 resetDone:{en:'Password changed. Sign in with the new password.',pl:'Hasło zmienione. Zaloguj się nowym hasłem.'},
 resetMismatch:{en:'The two passwords are not the same.',pl:'Hasła nie są takie same.'},
 mail_verified:{en:'Email confirmed. Thanks, Soldier.',pl:'Email potwierdzony. Dzięki, żołnierzu.'},
 mail_locked:{en:'Account locked down: every session is signed out. A link to set a new password is in your email.',pl:'Konto zablokowane: wszystkie sesje wylogowane. Link do nowego hasła jest w Twojej poczcie.'},
 mail_expired:{en:'This link is not valid any more. Ask for a new one.',pl:'Ten link już nie działa. Poproś o nowy.'},
 psEmail:{en:'Email',pl:'Email'},
 psEmailNone:{en:'No email yet: add one to reset a lost password and get your notifications.',pl:'Brak emaila: dodaj go, żeby odzyskać hasło i dostawać powiadomienia.'},
 psEmailOk:{en:'{e} · confirmed',pl:'{e} · potwierdzony'},
 psEmailUnverified:{en:'{e} · not confirmed yet',pl:'{e} · jeszcze niepotwierdzony'},
 psEmailSend:{en:'Send code',pl:'Wyślij kod'},
 lcTitle:{en:'Sign-in code for the Classic launcher',pl:'Kod logowania do launchera Classic'},lcHint:{en:'AAO285 Classic (Windows XP to 11) signs in with a player name and password. Made your account with Google or Discord? Get a code here and enter it in Classic under "Sign in with a code". It works once, for 10 minutes; a new code replaces the previous one.',pl:'AAO285 Classic (Windows XP do 11) loguje nazwą gracza i hasłem. Konto założone przez Google lub Discord? Wygeneruj tu kod i wpisz go w Classic w polu „Zaloguj kodem”. Działa raz, przez 10 minut; nowy kod zastępuje poprzedni.'},lcDlText:{en:'For AAO285 Classic, our launcher for older Windows (XP SP3 and newer). Accounts made with Google or Discord sign in there with a one-time code.',pl:'Do AAO285 Classic, naszego launchera dla starszych Windows (XP SP3 i nowsze). Konta z Google lub Discord logują się tam jednorazowym kodem.'},lcNew:{en:'Get a code',pl:'Wygeneruj kod'},lcAgain:{en:'New code',pl:'Nowy kod'},lcCopy:{en:'Copy',pl:'Kopiuj'},lcLeft:{en:'Valid for {t}',pl:'Ważny jeszcze {t}'},lcExpired:{en:'The code has expired. Get a new one.',pl:'Kod wygasł. Wygeneruj nowy.'},
 psEmailSent:{en:'A 6-digit code went to {e} (valid for 10 minutes). Enter it below.',pl:'6-cyfrowy kod poszedł na {e} (ważny 10 minut). Wpisz go poniżej.'},
 psEmailConfirm:{en:'Confirm',pl:'Potwierdź'},
 psEmailDone:{en:'Email confirmed.',pl:'Email potwierdzony.'},
 psEmailResend:{en:'Send the confirmation link again',pl:'Wyślij link potwierdzający jeszcze raz'},
 psEmailResent:{en:'Confirmation link sent.',pl:'Link potwierdzający wysłany.'},
 psEmailRemove:{en:'Remove email',pl:'Usuń email'},
 psEmailBad:{en:'That is not an email address.',pl:'To nie jest adres email.'},
 psMailPrefs:{en:'Emails',pl:'Emaile'},
 psMailSocial:{en:'New friends',pl:'Nowi znajomi'},
 psMailProgress:{en:'Promotions and honor',pl:'Awanse i honor'},psMailNews:{en:'News and announcements (new servers, events)',pl:'Nowości i ogłoszenia (nowe serwery, wydarzenia)'},
 psMailHint:{en:'Security, account and ban emails always come.',pl:'Emaile o bezpieczeństwie, koncie i banach przychodzą zawsze.'},
 mailUnavailable:{en:'(Email sending is being set up.)',pl:'(Wysyłka emaili jest w trakcie konfiguracji.)'},
 setupLinkNote:{en:'This {p} address belongs to the account {u}. We sent a 6-digit code to it: enter it to link {p} to {u} and sign in.',pl:'Ten adres {p} należy do konta {u}. Wysłaliśmy na niego 6-cyfrowy kod: wpisz go, żeby połączyć {p} z kontem {u} i się zalogować.'},
 setupLinkCode:{en:'Code from the email',pl:'Kod z emaila'},
 setupLinkBtn:{en:'Link and sign in',pl:'Połącz i zaloguj'},
 setupLinkOr:{en:'Or make a new account below.',pl:'Albo załóż nowe konto poniżej.'},
 setupLinkDone:{en:'Linked. Welcome back, Soldier.',pl:'Połączono. Witaj z powrotem, żołnierzu.'},
 desktopFilesNeeded:{en:'Install all game files first: the Game Files window shows the download.',pl:'Najpierw zainstaluj wszystkie pliki gry: okno Game Files pokazuje pobieranie.'},
 trainingFreeRoam:{en:'Free roam',pl:'Wolny spacer'},trainingWarmup:{en:'Warm-up',pl:'Rozgrzewka'},soonTag:{en:'soon',pl:'wkrótce'},
 frEyebrow:{en:'Explore any map',pl:'Zwiedzaj dowolną mapę'},frTitle:{en:'Free roam',pl:'Wolny spacer'},frLead:{en:'Walk any map alone, at your own pace. No server, no teams, no score: pick a map and you are in.',pl:'Przejdź dowolną mapę sam, we własnym tempie. Bez serwera, drużyn i punktów: wybierz mapę i wchodzisz.'},
 frSearch:{en:'Search maps',pl:'Szukaj mapy'},frAll:{en:'All',pl:'Wszystkie'},frMp:{en:'Multiplayer',pl:'Multiplayer'},frSf:{en:'Special Forces',pl:'Siły specjalne'},frTraining:{en:'Training',pl:'Trening'},
 frExplore:{en:'Explore',pl:'Zwiedzaj'},frNone:{en:'No map matches.',pl:'Żadna mapa nie pasuje.'},frCount:{en:'{n} maps',pl:'Mapy: {n}'},
 warmTitle:{en:'Shoot house warm-up',pl:'Rozgrzewka w shoot house'},warmLead:{en:'A short warm-up before a match: clear the shoot house against the clock. Coming soon.',pl:'Krótka rozgrzewka przed meczem: wyczyść shoot house na czas. Już wkrótce.'},
 trainingUnavailable:{en:'The training list comes from the game files and is not available right now.',pl:'Lista treningów pochodzi z plików gry i jest teraz niedostępna.'},
 personnelJacket:{en:'Personnel Jacket',pl:'Teczka'},chatSubtitle:{en:'Lobby for all players. Your name here is your name in game.',pl:'Lobby wszystkich graczy. Twój nick tutaj to Twój nick w grze.'},
 chatPlaceholder:{en:'Write a message',pl:'Napisz wiadomość'},send:{en:'Send',pl:'Wyślij'},onlineNow:{en:'Online now',pl:'Teraz online'},inGame:{en:'in game',pl:'w grze'},inLauncher:{en:'in launcher',pl:'w launcherze'},
 chatEmpty:{en:'No messages yet. Say hello!',pl:'Jeszcze nikt nic nie napisał. Przywitaj się!'},chatOlder:{en:'You\'re viewing older messages',pl:'Przeglądasz starsze wiadomości'},chatJump:{en:'Jump to present',pl:'Przejdź do najnowszych'},chatNewN:{en:'{n} new messages',pl:'Nowe wiadomości: {n}'},chatTooFast:{en:'Too many messages, wait a moment.',pl:'Za dużo wiadomości, poczekaj chwilę.'},today:{en:'Today',pl:'Dzisiaj'},home:{en:'Home',pl:'Start'},chat:{en:'Chat',pl:'Czat'},
 enterHint:{en:'Enter skips the intro',pl:'Enter pomija intro'},enterHint2:{en:'Enter goes to the menu',pl:'Enter przechodzi do menu'}};
let lang=LANGS[localStorage.getItem('aaLang')]?localStorage.getItem('aaLang'):browserLang(),me=null,servers=[],selectedServer=null,online=0,friendsInGame=0;
// Example servers and players from the design screens (owner's choice until the multiplayer servers run), tagged Demo.
const SAMPLES=await (await fetch(new URL('design-samples.json',import.meta.url))).json().catch(()=>({servers:[]}));
await loadPack(lang);
const loc=()=>LANGS[lang]?.[1]||lang;// locale for dates and numbers
const t=(k,vars)=>{const e=EXTRA[k]||STRINGS[k];let v=PACKS[lang]?.[k]??(e?(e[lang]??e.en):k);/* en-GB uses the English texts */if(vars)for(const [a,b] of Object.entries(vars))v=v.split('{'+a+'}').join(b);return v;};
function applyLanguage(){document.documentElement.lang=lang;ideasUI?.paint();try{paintReview();paintJoinWith();paintViewAsMenu();paintViewAs();}catch{}$$('#language [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));{const cur=$(`#language [data-lang="${lang}"]`),box=$('#langCurrent');if(cur&&box){box.querySelector('.lang-flag').innerHTML=cur.querySelector('svg,img').outerHTML;box.querySelector('.lang-name').textContent=LANGS[lang]?.[0]||lang;}}
 $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));$$('[data-i18n-html]').forEach(el=>el.innerHTML=t(el.dataset.i18nHtml));
 $$('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder);el.setAttribute('aria-label',el.placeholder);});$$('[data-i18n-aria]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.i18nAria));if(el.hasAttribute('title'))el.title=t(el.dataset.i18nAria);});setAuthMode(authMode);renderMe();clanUI?.paintMenu();bugUI?.paint();mmUI?.paintAll();renderServers();if(!$('#pageView').classList.contains('hidden'))renderRoute();}

// Account and settings errors from the launcher server (accounts.py, serve-isolated.py) are written in Polish: shown in
// the chosen language here. [pattern, key, captured variable]; unknown messages are shown as they come.
const SERVER_TEXTS=[[/^Ta nazwa gracza jest już zajęta$/,'nameTaken'],[/^Nazwa gracza: /,'nameRule'],[/^Nieprawidłowa nazwa gracza lub hasło$/,'wrong_player_name_or_password_check_your_details'],
 [/^Nieprawidłowy kraj$/,'errCountry'],[/^Wybierz kraj$/,'errPickCountry'],[/^Hasło musi mieć co najmniej 8 znaków$/,'errPasswordShort'],[/^Obecne hasło jest nieprawidłowe$/,'errCurrentPassword'],
 [/^Nieprawidłowy adres e-mail$/,'errEmail'],[/^Logowanie wygasło, zaloguj się ponownie$/,'errSessionExpired'],[/^Nie zalogowano$/,'errNotSignedIn'],[/^Nieprawidłowy bilet gry$/,'errGameTicket'],
 [/^Za duże żądanie$/,'errTooLarge'],[/^Nie ma gracza o tej nazwie$/,'errNoPlayer'],[/^Nie możesz dodać siebie$/,'errAddSelf'],[/^Nieznany adres API$/,'errUnknownApi'],
 [/^Nieprawidłowe ustawienia$/,'errSettings'],[/^Nieprawidłowa wartość (.+)$/,'errValue','k'],[/^Nieprawidłowe urządzenie audio$/,'errAudioDevice'],[/^Nieprawidłowa rozdzielczość$/,'errResolution'],
 [/^Dozwolone pliki: ArmyOps\.ini, User\.ini$/,'errIniFiles'],[/^(.+) jest za duży \(maks\. 256 KB\)$/,'errIniTooBig','f'],[/^Zdjęcie: PNG, JPEG lub WebP do 200 KB$/,'errAvatar'],
 [/^Nazwę gracza można zmienić raz na 24 godziny\. Spróbuj ponownie za (.+)$/,'errRenameWait','t']];
function serverText(msg){for(const [re,k,v] of SERVER_TEXTS){const m=re.exec(String(msg));if(m)return t(k,v?{[v]:m[1]}:undefined);}return msg;}
// Less load on the VDS and less work next to the game (owner, 5 Nov: "it must be smooth"): the same GET asked twice at
// once (server list from the list, the scoreboard, the kill feed and the update-announcement poll) goes out once; the
// server list answer is reused for 1.5 s and every answer refreshes the announcement bar. A POST forgets both, so a GET
// asked after it always sees its result.
const apiGets=new Map();let serversCache=null,serversRtt=0;
// Ping of a regional node (docs/REGIONS.md): a HEAD to its /ping every 30 s; until measured the local round trip.
const regionRtts=new Map();
function regionRtt(relay){let o;try{o=new URL(relay);o.protocol=o.protocol==='wss:'?'https:':'http:';o.pathname='/ping';o.search='';}catch{return serversRtt;}
 const k=o.href,r=regionRtts.get(k);if(!r||Date.now()-r.at>30000){regionRtts.set(k,{at:Date.now(),ms:r?.ms});const t0=performance.now();fetch(k,{method:'HEAD',cache:'no-store',mode:'cors'}).then(()=>{regionRtts.set(k,{at:Date.now(),ms:Math.round(performance.now()-t0)});}).catch(()=>{});}
 return r?.ms??serversRtt;}
function api(path,body){if(body!==undefined){apiGets.clear();serversCache=null;return apiFetch(path,body);}
 if(path==='servers'&&serversCache&&Date.now()-serversCache.at<1500)return Promise.resolve(serversCache.d);
 let p=apiGets.get(path);if(p)return p;const t0=performance.now();
 p=apiFetch(path).then(d=>{if(path==='servers'){serversRtt=Math.round(performance.now()-t0);serversCache={at:Date.now(),d};try{showMaintenance(d.maintenance);}catch{}}return d;}).finally(()=>{if(apiGets.get(path)===p)apiGets.delete(path);});
 apiGets.set(path,p);return p;}
async function apiFetch(path,body){const r=await fetch('/api/'+path,body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({error:'HTTP '+r.status}));if(!r.ok)throw Object.assign(new Error(serverText(data.error||'HTTP '+r.status)),{status:r.status,data});return data;}
// Avatar: the uploaded picture, otherwise the first letter on olive (design).
// No picture of his own: everyone gets the default soldier avatar (owner, 4 Nov), not the first letter of the name.
// Someone else's picture by name only (DM list, thread head, staff card): the server answers with the image or the default.
function avatarByName(name,cls='dm-av'){const a=el('span',cls);a.setAttribute('aria-hidden','true');const i=document.createElement('img');i.alt='';i.loading='lazy';i.decoding='async';
 i.src=name&&me&&name.toLowerCase()===me.username.toLowerCase()?(me.avatar||'launcher/assets/img/default-avatar.jpg'):'api/avatar/'+encodeURIComponent(name);i.onerror=()=>{i.onerror=null;i.src='launcher/assets/img/default-avatar.jpg';};a.appendChild(i);return a;}
function paintAvatar(el,user){el.textContent='';const i=document.createElement('img');i.alt='';i.src=user?.avatar||'launcher/assets/img/default-avatar.jpg';el.appendChild(i);}
// Polish, Czech and Croatian need the genitive month ("od listopada 2026"): format with a day, then drop it.
const monthYear=ts=>/^(pl|cs|hr)$/.test(lang)?new Date(ts*1000).toLocaleDateString(loc(),{day:'numeric',month:'long',year:'numeric'}).replace(/^\d+\.?\s+/,''):new Date(ts*1000).toLocaleDateString(loc(),{month:'long',year:'numeric'});

// AAO285 Desktop (owner 4 Nov): sign in first, then every game file installed, then play. Only inside the desktop app
// (window.aao285Desktop with the gate); the browser launcher is unchanged.
// Phones: the landing copy starts under the top bar, whose height depends on how its buttons wrap (app.css --topbar-h).
{const tb=document.querySelector('.topbar');if(tb&&'ResizeObserver' in window)new ResizeObserver(()=>document.documentElement.style.setProperty('--topbar-h',tb.offsetHeight+'px')).observe(tb);}
const DESKTOP=typeof window.aao285Desktop?.gate==='function'?window.aao285Desktop:null;
// Music control (menu-music.mjs): the menu track in the Windows app only; the speaker controls every launcher music and
// shows in the browser too while one plays (matchmaking's match track).
try{window.aaoMusic=initMenuMusic({desktop:DESKTOP});}catch(e){console.warn('[music]',e.message);}
// Desktop app: its version under the side menu (owner, 4 Nov) and toasts while it updates itself in the background.
if(DESKTOP){DESKTOP.info?.().then(i=>{if(!i?.version)return;const p=document.createElement('p');p.className='hub-version hub-launcher-ver';p.textContent='Launcher v'+i.version;/* no build hash (owner, 4 Nov) */
  const v=document.querySelector('.hub-version');if(v)v.after(p);}).catch(()=>{});
 // Forced updates (owner, 5 Nov: "always force"): a downloaded update shows 'AAO285 <v> is required' with a 10 s countdown
 // and restarts the launcher by itself; never during a game, a native game or the matchmaking queue (4 Nov: a player in
 // the queue lost his launcher): then it waits and goes right after. Join is blocked while an update waits.
 const busyForUpdate=()=>{try{return gameRunning||running||nativeOn||!!mmUI?.state?.()?.queue;}catch{return true;}};// true until the whole page has loaded
 const updBar=v=>{let b=document.getElementById('updBar');if(!b){b=document.createElement('div');b.id='updBar';b.className='upd-bar';b.setAttribute('role','status');document.body.appendChild(b);}
  const txt=document.createElement('span');txt.textContent=t('updReady',{v});const go=document.createElement('button');go.type='button';go.className='btn btn-primary btn-small';go.textContent=t('updRestart');
  go.onclick=async()=>{if(gameRunning){toast(t('updAfterGame'));return;}go.disabled=true;if(!await DESKTOP.applyUpdate?.()){go.disabled=false;toast(t('updAfterGame'));}};
  b.replaceChildren(txt,go);window.aaUpdReady=v;
  if(!b.dataset.timer){let left=10;b.dataset.timer=String(setInterval(async()=>{if(busyForUpdate()){left=10;txt.textContent=t('updForcedWait',{v});return;}
   txt.textContent=t('updForced',{v,n:left});if(--left<0){clearInterval(Number(b.dataset.timer));go.disabled=true;if(!await DESKTOP.applyUpdate?.()){go.disabled=false;b.dataset.timer='';}}},1000));}};
 DESKTOP.updateStatus?.().then(s=>{if(s?.state==='ready')updBar(s.version);}).catch(()=>{});
 // older apps (0.1.2-0.1.7) have no bar of their own: the page (always the newest) compares latest.json with the app's
 // version every 10 minutes and offers the update (their own dialog / silent install)
 if(!DESKTOP.applyUpdate){const cmpV=(x,y)=>{const p=v=>String(v||'0').split('.').map(n=>parseInt(n,10)||0);const A=p(x),B=p(y);for(let i=0;i<3;i++)if((A[i]||0)!==(B[i]||0))return (A[i]||0)-(B[i]||0);return 0;};
  const chk=async()=>{try{const i=await DESKTOP.info();const j=await (await fetch('https://aao285.gg/downloads/latest.json',{cache:'no-store'})).json();
   const v=j[{win32:'winVersion',darwin:'macVersion',linux:'linuxVersion'}[i.platform]]||j.version;if(!v||cmpV(v,i.version)<=0||document.getElementById('updBar'))return;
   const b=document.createElement('div');b.id='updBar';b.className='upd-bar';b.setAttribute('role','status');const tx=document.createElement('span');tx.textContent=t('updNew',{v,c:i.version});
   const go=document.createElement('button');go.type='button';go.className='btn btn-primary btn-small';go.textContent=t('updNow');go.onclick=()=>{if(gameRunning){toast(t('updAfterGame'));return;}DESKTOP.update?.();};
   window.aaUpdNeeded=v;b.append(tx,go);document.body.appendChild(b);if(!busyForUpdate())DESKTOP.update?.();}catch{}};
  setTimeout(chk,15000);setInterval(chk,10*60*1000);}
 DESKTOP.onUpdate?.(s=>{if(!s?.version)return;if(s.state==='ready')updBar(s.version);else if(s.state==='downloading'&&!s.progress)toast(t('updDownloading',{v:s.version}));
  else if(s.state==='installing')toast(t('updInstalling',{v:s.version}));else if(s.state==='failed')toast(t('updFailed',{v:s.version}));});}
// Account review (owner, 4 Nov): a new account is active only once the staff approved it. Until then a bar says so;
// servers, matches and chat answer 403 with the same text. The bar offers to resend the confirmation link.
// Card (owner, 4 Nov: "too primitive, fewer words"): animated badge, a short line and three steps (account created,
// e-mail confirmed, approved by staff); it folds into a small pill (remembered for the tab session).
// Dev "view as player" (owner, 4 Nov): the developer account looks at another player's account read only - the Settings
// window (video, audio, controls, game, ini files) with that player's values, his profile and PAC status - to check
// for forbidden settings; nothing is saved and nobody plays as him. A bar on top says whose account it is and leads
// back. Server: GET /api/staff/view/<name> (owner only, audited).
let viewAs=null;
function paintViewAs(){let b=document.getElementById('viewAsBar');
 if(!viewAs){b?.remove();document.body.classList.remove('viewing-as');return;}
 if(!b){b=el('div','view-as-bar');b.id='viewAsBar';b.setAttribute('role','status');document.body.appendChild(b);}document.body.classList.add('viewing-as');
 const who=el('strong','',t('vaBanner',{n:viewAs.username}));if(viewAs.country)who.prepend(flagImg(viewAs.country));
 const pac=el('span','va-pac st-'+(viewAs.pacStatus||'clean'),t('vaPac',{s:viewAs.pacStatus||'-',d:viewAs.pac?.detections?.length||0}));
 const btn=(l,fn,cls='btn btn-outline btn-small')=>{const x=el('button',cls,l);x.type='button';x.onclick=fn;return x;};
 b.replaceChildren(who,pac,btn(t('vaSettings'),()=>open('settings')),btn(t('vaProfile'),()=>{closeAll();go('#/tracker/'+encodeURIComponent(viewAs.username));}),
  btn(t('vaReturn'),()=>{viewAs=null;paintViewAs();closeAll();toast(t('vaReturn'));},'btn btn-primary btn-small'));}
async function startViewAs(name){try{viewAs=await api('staff/view/'+encodeURIComponent(name));paintViewAs();open('settings');}catch(e){toast(e.message);}}
function viewAsPrompt(){let ov=$('#viewAsOverlay');
 if(!ov){ov=el('div','overlay hidden');ov.id='viewAsOverlay';const w=el('section','window w480 modal');w.id='viewAs';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');ov.append(w);document.body.append(ov);}
 const w=$('#viewAs');const f=el('form','va-form');const inp=el('input','input');inp.maxLength=19;inp.placeholder=t('player');inp.setAttribute('aria-label',t('vaPrompt'));
 const go_=el('button','btn btn-primary',t('vaGo'));go_.type='submit';const h=el('div','modal-head');const hw=el('div');hw.append(el('h2','',t('vaMenu')),el('p','sub',t('vaPrompt')));
 const cl=el('button','btn btn-outline',t('close'));cl.type='button';cl.dataset.close='';h.append(hw,cl);f.append(inp,go_);f.onsubmit=e=>{e.preventDefault();const n=inp.value.trim();if(n){closeAll();startViewAs(n);}};
 w.replaceChildren(h,f);open('viewAs');setTimeout(()=>inp.focus(),0);}
function paintViewAsMenu(){const grp=$('#staffMenuGroup');let b=$('#staffViewAsItem');const owner=me?.staff?.role==='owner';
 if(!owner){b?.remove();if(viewAs){viewAs=null;paintViewAs();}return;}if(!grp)return;
 if(!b){b=el('button','menu-item');b.type='button';b.id='staffViewAsItem';b.setAttribute('role','menuitem');b.innerHTML='<svg class="mi-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';b.append(el('span',''));b.onclick=()=>{$('#userMenu')?.classList.add('hidden');viewAsPrompt();};grp.append(b);}
 b.querySelector('span').textContent=t('vaMenu');grp.classList.remove('hidden');}
let reviewPoll=null;
function paintReview(){let b=document.getElementById('reviewBar');const st=me?.review;
 if(st==='pending'&&!reviewPoll){reviewPoll=setInterval(()=>{if(!document.hidden&&me?.review==='pending')refreshMe();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me?.review==='pending')refreshMe();});}
 if(st!=='pending'&&reviewPoll){clearInterval(reviewPoll);reviewPoll=null;if(st==='approved'||st==null)toast(t('rvNowApproved'));}
 if(st!=='pending'&&st!=='rejected'){if(b)b.remove();return;}
 if(!b){b=document.createElement('div');b.id='reviewBar';b.setAttribute('role','status');document.body.appendChild(b);}
 const rej=st==='rejected',mini=!rej&&sessionStorage.getItem('aaReviewMini')==='1';
 b.className='review-bar'+(rej?' rv-rej':'')+(mini?' rv-mini':'');
 const svg=p=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
 const ico=el('span','rv-badge');ico.innerHTML=rej?svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="m9.5 9.5 5 5M14.5 9.5l-5 5"/>')
  :svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="M12 8v4l2.5 1.5"/>');
 const title=el('strong','rv-title',t(rej?'rvRejectedT':'rvPendingT'));
 if(mini){b.replaceChildren(ico,title);b.title=t('rvPending');b.onclick=()=>{sessionStorage.removeItem('aaReviewMini');paintReview();};return;}
 b.onclick=null;b.removeAttribute('title');
 const main=el('div','rv-main');main.append(title,el('span','rv-sub',t(rej?'rvRejected':'rvPending')));
 if(!rej){const mailOk=!!me.emailState?.verified||!me.email;const steps=el('ol','rv-steps');
  for(const [k,s] of [['rvStep1','done'],['rvStep2',mailOk?'done':'now'],['rvStep3',mailOk?'now':'']]){const li=el('li',s);li.append(el('i'),el('span','',t(k)));steps.append(li);}
  main.append(steps);}
 const kids=[ico,main];
 if(!rej&&me.email&&!me.emailState?.verified){const r=el('button','rv-btn',t('rvResend'));r.type='button';
  r.onclick=async()=>{r.disabled=true;try{const x=await api('email/resend',{});toast(x.status==='queued'?t('psEmailResent'):t('mailUnavailable'));}catch(e){toast(e.message);r.disabled=false;}};kids.push(r);}
 if(!rej){const x=el('button','rv-x');x.type='button';x.setAttribute('aria-label',t('rvHide'));x.title=t('rvHide');x.innerHTML=svg('<path d="M6 15l6-6 6 6" transform="rotate(180 12 12)"/>');
  x.onclick=e=>{e.stopPropagation();sessionStorage.setItem('aaReviewMini','1');paintReview();};kids.push(x);}
 b.replaceChildren(...kids);}
async function refreshMe(){const priorUser=me?.username;try{me=await api('me');}catch{me=null;}
 if(priorUser!==me?.username)serverFavorites=new Set();
 paintReview();
 DESKTOP?.gate({signedIn:!!me,name:me?.username||''}).catch(()=>{});
 OFFLINE?.signedIn(!!me);// phones: Game files screen after sign-in (offline-files.mjs)
 clanUI?.refresh();bugUI?.refresh(false);claimUI?.refresh();ideasUI?.paint();paintViewAsMenu();
 if(me)try{const p=await api('stats/player/'+encodeURIComponent(me.username));me.stats={...me.stats,honor:p.stats.honor.level};me.rank=p.stats.rank;}catch{}
 if(me?.terms?.required&&!termsState.open)openTerms({required:true});
 if(me?.settings?.language&&me.settings.language!==lang&&LANGS[me.settings.language]){await loadPack(me.settings.language);lang=me.settings.language;localStorage.setItem('aaLang',lang);applyLanguage();}else renderMe();applyGate();}
// Sign-in screen (owner, 6 Nov 2026): signed out = the full-screen #gate with the sign-in / register form; signed in =
// straight to Servers (there is no start page any more). The #auth form itself moves between the gate and its window.
function applyGate(){const on=!me&&!pendingInfo&&!gameRunning&&!running;document.body.classList.toggle('gate',on);
 const a=$('#auth'),home=on?$('#gatePanel'):$('#authOverlay');if(a&&home&&a.parentNode!==home)home.appendChild(a);
 if(on){$('#authOverlay').classList.add('hidden');const pl=$('#gatePlatforms');if(pl&&!pl.childElementCount){const src=$('#home .platforms');if(src)pl.append(...src.cloneNode(true).childNodes);}}}
// Sign-in code for AAO285 Classic (desktop/xp; accounts.py new_login_code): one active code per account, shown in
// Edit profile and in Downloads with a 10-minute countdown and Copy. A new code replaces the old one on the server too.
var LC={code:null,exp:0,timer:0};
function paintLoginCodes(){if(!LC)return;if(!me&&LC.code){LC.code=null;LC.exp=0;}const left=Math.round(LC.exp-Date.now()/1000),live=!!LC.code&&left>0;
 for(const w of $$('[data-login-code]')){w.querySelector('.lc-show').classList.toggle('hidden',!live);w.querySelector('.lc-code').textContent=live?LC.code:'';
  const b=w.querySelector('.lc-new');b.dataset.i18n=LC.code?'lcAgain':'lcNew';b.textContent=t(b.dataset.i18n);
  w.querySelector('.lc-left').textContent=live?t('lcLeft',{t:Math.floor(left/60)+':'+String(left%60).padStart(2,'0')}):LC.code?t('lcExpired'):'';}
 $('#dlClassicCode')?.classList.toggle('hidden',!me);if(!live&&LC.timer){clearInterval(LC.timer);LC.timer=0;}}
async function newLoginCode(w){const err=w.querySelector('.lc-err');err.classList.add('hidden');
 try{const r=await api('login-code/new',{});LC.code=r.code;LC.exp=Date.now()/1000+r.ttl;if(!LC.timer)LC.timer=setInterval(paintLoginCodes,1000);}
 catch(e){err.textContent=e.message;err.classList.remove('hidden');}paintLoginCodes();}
for(const w of document.querySelectorAll('[data-login-code]')){w.querySelector('.lc-new').onclick=()=>newLoginCode(w);w.querySelector('.lc-copy').onclick=e=>{if(LC.code)copyText(e.currentTarget,LC.code);};}
function renderMe(){document.body.classList.toggle('signed-in',!!me);paintLoginCodes();$('#guest').classList.toggle('hidden',!!me);$('#account').classList.toggle('hidden',!me);if(!me)return $('#userMenu').classList.add('hidden');
 for(const el of [$('#userAvatar'),$('#menuAvatar')])paintAvatar(el,me);
 $('#userName').textContent=me.username;$('#menuName').textContent=me.username;$('#userHonor').textContent=t('honorN',{n:me.stats?.honor??10});
 $('#menuSince').textContent=t('memberSince',{d:monthYear(me.created)});renderChipRank();psCountryPick?.refresh();}
// Account chip: rank insignia and name next to the player name (honor decides the rank; Recruit until stats exist).
function renderChipRank(){const r=me?.rank||{name:'Recruit',abbr:'RCT',icon:'recruit'},ic=$('#userRankIcon');if(!ic)return;
 ic.src='launcher/assets/ranks/'+r.icon+'.svg';$('#userRankAbbr').textContent=r.abbr;$('#userRank').title=r.name;$('#userRank').setAttribute('aria-label',r.name);
 $('#userButton').setAttribute('aria-label',me.username+', '+r.name+', '+t('honorN',{n:me.stats?.honor??10}));}
let psCountryPick=null;// profile settings country picker (made with the profile settings window below)
// Server browser (design 05). Real servers come from /api/servers; the design's example servers follow, tagged Demo.
// Map pictures: the original 2.8.5 level shots (T_AA2_Maps.LevelShots, read through the engine's own package loader).
const MAP_THUMBS=new Set(["army-raid", "big-room", "border", "breakdown", "bridge", "bridge-crossing", "bridge-se", "bunker", "capitol-building", "collapsed-tunnel", "depot", "dusk", "es2-border", "es2-bridge", "es2-sf-courtyard", "es2-sf-extraction", "es2-sf-hospital", "es2-urban-assault", "esl-dusk", "fls", "fls-assault", "glass-killhouse", "headquarters-raid", "hq-raid", "insanity", "insurgent-camp", "interdiction", "jrtc-farm", "jrtc-farm-raid", "mountain-ambush", "mountain-pass", "mountain-pass-se", "mout-mckenna", "office-ambush", "pball", "pipeline", "pipeline-sf", "pool-day", "radio-tower", "residence-26p", "river-basin", "river-village", "rummage", "sf-arctic", "sf-blizzard", "sf-courtyard", "sf-csar", "sf-dockside", "sf-extraction", "sf-floodgate", "sf-hospital", "sf-hospital-se", "sf-oasis", "sf-old-town", "sf-pcr", "sf-pipeline", "sf-recon", "sf-refinery", "sf-sandstorm", "sf-snake-plain", "sf-taiga", "sf-village", "sf-water-treatment", "smu-gh-rivervillage", "smu-gh-sffloodgate", "smu-gh-sfoldtown", "smu-gh-sfrefinery", "steamroller", "swamp-raid", "tunnel", "urban-assault", "weapons-cache", "weapons-cache-se", "woodland-outpost"]);
// Training mission pictures by map file (original level shots named in tours.ini) and course patches.
const TRAINING_PICS=new Set(["BRM_range", "ES2McKenna", "Eagle_Tower", "JavelinTraining", "M24_Range", "M82_Range", "Medic_Field", "Medic_Training1", "Medic_Training2", "Medic_Training3", "ShootHouse", "Vehicle_Training_Driver", "Vehicle_Training_Gunner", "Weapons_Fam", "camp_mackall", "eande", "jump_tower", "live_jump"]);const slug=m=>m.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const PH_TONES=['#2b3138','#2a2f37','#352e23','#2b3440','#30332b','#2e2a33'];
const placeholder=m=>{const w=m.replace(/[^A-Za-z0-9 ]+/g,' ').trim().split(/\s+/).filter(x=>x&&x!=='SF');return (w.length>1?w[0][0]+w[1][0]:w[0].slice(0,2)).toUpperCase();};
const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(c.toUpperCase());}catch{return c.toUpperCase();}};
const sbFilter={favorites:false,q:'',map:'',country:'',hideEmpty:false,hideFull:false};
let serverFavorites=new Set(),favoriteBusy=false;
function favoriteEndpoint(s){
 if(!s||s.demo)return '';
 if(s.nativeAddress)return String(s.nativeAddress).toLowerCase();
 return s.publicPort>0?location.hostname.toLowerCase()+':'+s.publicPort:'';
}
async function refreshFavorites(){
 if(!me){serverFavorites=new Set();return;}
 const owner=me.username;
 const d=await api('server-favorites');if(me?.username===owner)serverFavorites=new Set(d.favorites||[]);
}
async function toggleServerFavorite(){
 const s=servers.find(x=>x.id===selectedServer),endpoint=favoriteEndpoint(s);
 if(!me||!endpoint||favoriteBusy)return;
 const owner=me.username;
 favoriteBusy=true;renderDetail();
 try{const d=await api('server-favorites',{endpoint,enabled:!serverFavorites.has(endpoint)});if(me?.username===owner)serverFavorites=new Set(d.favorites);}
 catch(e){toast(e.message);}
 finally{favoriteBusy=false;renderServers();}
}
// Order: by default the fullest servers first (then lower ping); Players and Ping headers switch the order, ↺ restores it.
const sbSort={key:'players',dir:'desc'};const sortDefault=()=>sbSort.key==='players'&&sbSort.dir==='desc';
function demoServers(){const real=new Set(servers.filter(s=>!s.demo).map(s=>s.name));
 // A sample is hidden when a real server carries its name (also as a prefix: "AAC Test #1 · Free roam").
 return (SAMPLES.servers||[]).filter(s=>!real.has(s.name)&&![...real].some(n=>n.startsWith(s.name+' '))).map(s=>{const d=SAMPLES.serverDetail?.server===s.name?SAMPLES.serverDetail:null;
  return {id:'demo:'+s.name,name:s.name,map:s.map,mode:s.mode,country:s.country,official:s.tags.includes('official'),test:s.tags.includes('test'),password:s.tags.includes('password'),
   players:s.players,maxPlayers:s.maxPlayers,ping:s.ping,thumb:mapThumbKey(s.map),demo:true,address:d?.address,round:d?.round,timeLeft:d?.timeLeft,playerList:d?.players,morePlayers:d?.morePlayers};});}
// Update announcement (maintenance.py, admin console Servers > Announce update): a bar with the countdown in every open
// launcher; the server list answer carries it, and a light poll keeps it fresh when the list is not refreshed.
let maint=null,maintTimer=0;
function showMaintenance(m){maint=m&&!m.done?{...m,until:Date.now()+m.secondsLeft*1000}:null;let b=document.getElementById('maintBar');
 if(!maint){if(b)b.remove();clearInterval(maintTimer);maintTimer=0;return;}
 if(!b){b=document.createElement('div');b.id='maintBar';b.className='maint-bar';b.setAttribute('role','status');document.body.appendChild(b);}
 const paint=()=>{if(!maint)return;const left=Math.max(0,Math.round((maint.until-Date.now())/1000));const mm=Math.floor(left/60),ss=String(left%60).padStart(2,'0');
  b.textContent=t(maint.restart?'maintRestart':'maintSoon',{t:mm+':'+ss})+(maint.note?' · '+maint.note:'');if(!left){clearInterval(maintTimer);maintTimer=0;}};
 paint();if(!maintTimer)maintTimer=setInterval(paint,1000);}
// skipped while any server list answer (list, scoreboard, kill feed) is under 40 s old: api() shows its announcement
setInterval(()=>{if(document.hidden||(serversCache&&Date.now()-serversCache.at<40000))return;api('servers').catch(()=>{});},45000);
let serversSig='';
async function refreshServers(){let real=[],sig='';
 try{await refreshFavorites();}catch{serverFavorites=new Set();}
 try{const d=await api('servers');const rtt=serversRtt;sig=JSON.stringify(d.servers)+'|'+Math.round(rtt/25)+'|'+d.online;real=d.servers.map(s=>({...s,ping:s.ping??(s.relay?regionRtt(s.relay):rtt),thumb:serverThumbKey(s)}));online=d.online;$('#onlineCount').textContent=d.online;$('#hubOnline').textContent=d.online;}catch{}
 // the same answer as last time (and the same ping to within 25 ms): the list is not rebuilt
 const same=!!sig&&sig===serversSig&&servers.length===real.length;serversSig=sig;
 servers=real;// only servers that really run (the design's sample servers are no longer listed)
 if(!servers.some(s=>s.id===selectedServer))selectedServer=servers[0]?.id??null;
 if(!same)renderServers();refreshFriendsInGame();}
// one profile request per friend: at most every 2 minutes unless the friend list changed
let friendsAt=0,friendsKey='';
async function refreshFriendsInGame(){if(!me?.friends?.length){friendsInGame=0;return renderHeader();}
 const k=me.friends.join('\n');if(k===friendsKey&&Date.now()-friendsAt<120000)return;friendsKey=k;friendsAt=Date.now();
 const ps=await Promise.all(me.friends.map(n=>api('profile/'+encodeURIComponent(n)).catch(()=>null)));friendsInGame=ps.filter(p=>p?.inGame).length;renderHeader();}
function renderHeader(){$('#sbFavoritesCount').textContent=serverFavorites.size;$('#sbFavorites').setAttribute('aria-pressed',String(sbFilter.favorites));$('#sbOnline').textContent=online;$('#sbServers').textContent=servers.length;$('#sbFriends').textContent=friendsInGame;
 // Players online: green when anyone is on, neutral otherwise. Servers and friends: green when there are some, red when none.
 const mark=(id,n,redWhenZero)=>{const el=$(id);el.classList.toggle('up',n>0);el.classList.toggle('down',redWhenZero&&!(n>0));};
 mark('#figOnline',online,false);mark('#figServers',servers.length,true);mark('#figFriends',friendsInGame,true);
 document.querySelector('.hub-online')?.classList.toggle('up',online>0);}
// the server's own place in the list (/api/servers order), else '#N' in its name (owner, 6 Nov 2026)
const listPlace=s=>Number.isInteger(s.order)?s.order:(+(/#(\d+)/.exec(s.name)||[])[1]||999);
function visibleServers(){const q=sbFilter.q.trim().toLowerCase();return servers.filter(s=>
 (!sbFilter.favorites||serverFavorites.has(favoriteEndpoint(s)))&&(!q||s.name.toLowerCase().includes(q)||s.map.toLowerCase().includes(q))&&
 (!sbFilter.map||s.map===sbFilter.map)&&(!sbFilter.country||s.country===sbFilter.country)&&!(sbFilter.hideEmpty&&s.players===0)&&!(sbFilter.hideFull&&s.players>=s.maxPlayers))
 // Servers you can actually join come before the design samples (DEMO), whatever the sort column.
 .sort((a,b)=>{if(!!a.demo!==!!b.demo)return a.demo?1:-1;const m=sbSort.dir==='desc'?-1:1;if(sbSort.key==='ping')return m*((a.ping??9999)-(b.ping??9999))||(b.players-a.players);
  return m*((a.players/a.maxPlayers)-(b.players/b.maxPlayers))||m*(a.players-b.players)||(listPlace(a)-listPlace(b))||String(a.name).localeCompare(String(b.name),undefined,{numeric:true})||((a.ping??9999)-(b.ping??9999));});}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function flagImg(c,alt=''){const i=el('img','flag');i.src='launcher/assets/flags/'+c+'.svg';i.alt=alt;return i;}
// Map picture for any map name (our servers, AATracker history): exact name first, then known aliases and variants
// (SE / SF editions, [mAAp] / [AA3] / SMU community versions use the picture of the map they are based on).
const MAP_ALIASES={'headquarters-raid':'hq-raid','jrtc-farm-raid':'jrtc-farm','fls-assault':'fls','sf-csar':'sf-csar','bridge-se':'bridge','bridge-crossing-se':'bridge-crossing',
 'mountain-pass-se':'mountain-pass','weapons-cache-se':'weapons-cache','urban-assault-se':'urban-assault','sf-hospital-se':'sf-hospital','sf-hospital-hostage-rescue':'sf-hospital','tunnel':'collapsed-tunnel'};
function mapThumbKey(name){if(!name)return null;let k=slug(name);if(MAP_THUMBS.has(k))return k;if(MAP_ALIASES[k]&&MAP_THUMBS.has(MAP_ALIASES[k]))return MAP_ALIASES[k];
 const base=slug(String(name).replace(/^\s*(\[[^\]]+\]|SMU GH|ESL)\s*/i,''));if(MAP_THUMBS.has(base))return base;if(MAP_ALIASES[base]&&MAP_THUMBS.has(MAP_ALIASES[base]))return MAP_ALIASES[base];
 const noSE=base.replace(/-se$/,'');return MAP_THUMBS.has(noSE)?noSE:null;}
const mapThumbEl=name=>thumbEl({map:name,thumb:mapThumbKey(name)});
// On the ES2 server a map with ES2 objects shows its ES2 picture (es2-<map>: the levelshot with the game's ES2 flag).
const serverThumbKey=s=>{const k=mapThumbKey(s.map);return s.kind==='es2'&&k&&!k.startsWith('es2-')&&MAP_THUMBS.has('es2-'+k)?'es2-'+k:k;};
function thumbEl(s){const th=el('span','thumb');th.setAttribute('aria-hidden','true');
 if(s.thumb){const i=el('img');i.src='launcher/assets/maps/'+s.thumb+'.jpg';i.alt='';th.appendChild(i);}
 else{th.style.background=PH_TONES[[...s.map].reduce((a,c)=>a+c.charCodeAt(0),0)%PH_TONES.length];th.appendChild(el('span','ph',placeholder(s.map)));}return th;}
const pingClass=p=>p<60?'good':p<150?'mid':'bad';
const LOCK_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9zm3 4a2 2 0 0 1 1 3.7V19h-2v-1.3A2 2 0 0 1 12 14z"/></svg>';
// Server classes (docs/SERVER-CLASSES.md, /api/servers 'class'): authorized and modded servers get their own tag.
// Server class label (owner, 4 Nov): our servers '(AAO285 Official Server) - Tracked', on maps with bots '- Non-tracked';
// registered third-party servers '(Authorized) - Tracked / Non-tracked'. Same words in every language.
Object.assign(EXTRA,{settingsUnsaved:{en:'Changes not saved',pl:'Zmiany nie są zapisane'}});
Object.assign(EXTRA,{menuMuteAll:{en:'All voice off: you hear nobody',pl:'Cały głos wyłączony: nikogo nie słyszysz'},menuUnmuteAll:{en:'Voice on again',pl:'Głos znów włączony'}});
Object.assign(EXTRA,{srvAuthorized:{en:'(Authorized) - Tracked',pl:'(Authorized) - Tracked'},srvAuthorizedNo:{en:'(Authorized) - Non-tracked',pl:'(Authorized) - Non-tracked'},
 srvOfficial:{en:'(AAO285 Official Server) - Tracked',pl:'(AAO285 Official Server) - Tracked'},srvOfficialNo:{en:'(AAO285 Official Server) - Non-tracked',pl:'(AAO285 Official Server) - Non-tracked'},srvModded:{en:'modded',pl:'zmodyfikowany'},srvAuthShort:{en:'Authorized',pl:'Autoryzowany'},srvTracked:{en:'Tracked',pl:'Tracked'},srvUntracked:{en:'Non-tracked',pl:'Non-tracked'},colStats:{en:'Stats',pl:'Statystyki'}});
// Owner (4 Nov): in the lists only the short class tag; whether stats count has its own column (trackTag).
const STAR_SVG='<svg class="tag-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>',
 GAUGE_SVG='<svg class="tag-ico gauge" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13.5l4-4.5"/><circle cx="12" cy="14" r="1.4"/></svg>';
// weak-fx (owner, 6 Nov 2026): no backdrop blur support, or a small machine (2 cores / 2 GB or less): glass effects that
// need the GPU are left out (the profile's top bar then has no background at all instead of the blur)
document.body.classList.toggle('weak-fx',!(window.CSS?.supports?.('backdrop-filter','blur(2px)')||window.CSS?.supports?.('-webkit-backdrop-filter','blur(2px)'))||(navigator.hardwareConcurrency||8)<=2||(navigator.deviceMemory||8)<=2);
function serverTags(s){const out=[];if(s.test)out.push(['tag-test','test']);if(s.official)out.push(['tag-official','official']);if(s.class==='authorized')out.push(['tag-official','srvAuthShort']);if(s.class==='modded')out.push(['tag-test','srvModded']);if(s.demo)out.push(['tag-demo','demo']);return out;}
function trackTag(s){const on=s.tracked!==false;const e=el('span','strack'),tg=el('span','tag '+(on?'tag-tracked':'tag-untracked'),t(on?'srvTracked':'srvUntracked'));e.appendChild(tg);return e;}
function renderServers(){const home=servers.find(s=>!s.demo);if(home){$('#homeServerMap').textContent=home.map;$('#homeServerName').textContent=home.name;{const lb=$('#homeServer .label');if(lb){delete lb.dataset.i18n;lb.textContent=String(home.name||'').split('|').pop().trim()||t('test_server');}$('#homeServer .tag-official')?.classList.toggle('hidden',!home.official);}$('#homeServerPlayers').textContent=home.players+' / '+home.maxPlayers;{const k=mapThumbKey(home.map);if(k)$('#homeServerShot').src='launcher/assets/maps/'+k+'.jpg';}}
 const box=$('#serverList');if(!box)return;renderHeader();renderMapOptions();box.innerHTML='';const list=visibleServers();
 if(!list.length)box.appendChild(el('div','empty',t(servers.length?'no_server_matches_the_filters':'noServer')));
 for(const s of list){const b=el('button','srow');b.type='button';b.setAttribute('role','row');b.setAttribute('aria-selected',String(s.id===selectedServer));
  const who=el('span','who'),line=el('span','line');line.appendChild(el('span','sname',s.name));
  if(s.password){const lk=el('span','lock');lk.innerHTML=LOCK_SVG;lk.title=t('passwordProtected');lk.setAttribute('role','img');lk.setAttribute('aria-label',t('passwordProtected'));line.appendChild(lk);}
  // tags (owner, 6 Nov 2026): ★ OFFICIAL, N TICK (the server's tick rate, /api/servers tickRate); under the name "map - mode"
  for(const [cls,k] of serverTags(s)){const tg=el('span','tag '+cls);if(cls==='tag-official'){tg.insertAdjacentHTML('beforeend',STAR_SVG);tg.title=t(k);}tg.append(el('span','tag-txt',t(k)));line.appendChild(tg);}
  const kind={mapvote:'kindMapvote',coop:'kindCoop',es2:'kindEs2',ffa:'kindFfa',test:'kindTest'}[s.kind];
  const sub=el('span','sub smapline');sub.append(el('span','smode',s.map+(kind?' - '+t(kind):'')));
  if(s.tickRate){const tk=el('span','tag tag-tick');tk.insertAdjacentHTML('beforeend',GAUGE_SVG);tk.append(s.tickRate+' TICK');tk.title=t('srvTickHint',{n:s.tickRate});sub.appendChild(tk);}
  who.append(line,sub);
  const full=s.players>=s.maxPlayers,fill=el('span','fill'),meter=el('span','meter'+(full?' full':'')),bar=el('span');
  bar.style.width=Math.round(Math.min(1,s.players/s.maxPlayers)*100)+'%';meter.appendChild(bar);fill.append(el('span','mono',s.players+' / '+s.maxPlayers),meter);
  // phones (owner, 9 Nov): the official star and the tick rate sit on the map picture's top-left corner instead of the
  // text lines, so name and "map - mode" line up (app.css shows .thumb-tags only on phones)
  const th=thumbEl(s),tt=el('span','thumb-tags');if(serverTags(s).some(([c])=>c==='tag-official')){const o=el('span','tt tt-official');o.insertAdjacentHTML('beforeend',STAR_SVG);tt.appendChild(o);}
  if(s.tickRate){const o=el('span','tt tt-tick');o.insertAdjacentHTML('beforeend',GAUGE_SVG);o.append(String(s.tickRate));tt.appendChild(o);}if(tt.childElementCount)th.appendChild(tt);
  b.append(th,flagImg(s.country,countryName(s.country)),who,el('span','smap',s.map),fill,trackTag(s),el('span','ping '+pingClass(s.ping),String(s.ping)));
  b.onclick=()=>{selectedServer=s.id;renderServers();};b.ondblclick=()=>{selectedServer=s.id;renderServers();if(!$('#playGo').disabled)$('#playGo').click();};
  box.appendChild(b);}
 renderDetail();}
// Map and country pickers: drop-downs with map pictures / flags and how many servers use each.
function renderMapOptions(){const maps=[...new Set(servers.map(s=>s.map))].sort();if(!maps.includes(sbFilter.map))sbFilter.map='';
 const count=m=>servers.filter(s=>s.map===m).length,mapThumb=m=>mapThumbEl(m);
 const btn=$('#sbMapBtn');btn.replaceChildren();if(sbFilter.map)btn.append(mapThumb(sbFilter.map),el('span','pk-t',sbFilter.map));else btn.append(el('span','pk-t',t('all_maps')));btn.append(el('i','pk-caret'));
 const pop=$('#sbMapPop');pop.replaceChildren();const opt=(value,kids,label)=>{const o=el('button','pk-opt'+(sbFilter.map===value?' on':''));o.type='button';o.setAttribute('role','option');o.setAttribute('aria-selected',String(sbFilter.map===value));o.append(...kids);o.onclick=()=>{sbFilter.map=value;closePicks();renderServers();};return o;};
 pop.append(opt('',[el('span','pk-all',t('all_maps')),el('span','pk-n',String(servers.length))]));
 for(const m of maps)pop.append(opt(m,[mapThumb(m),el('span','pk-name',m),el('span','pk-n',String(count(m)))]));
 const countries=[...new Set(servers.map(s=>s.country).filter(Boolean))].sort((a,b)=>countryName(a).localeCompare(countryName(b)));if(!countries.includes(sbFilter.country))sbFilter.country='';
 const cb=$('#sbCountryBtn');cb.replaceChildren();if(sbFilter.country)cb.append(flagImg(sbFilter.country,''),el('span','pk-t',countryName(sbFilter.country)));else cb.append(el('span','pk-t',t('allCountries')));cb.append(el('i','pk-caret'));
 const cp=$('#sbCountryPop');cp.replaceChildren();const copt=(value,kids)=>{const o=el('button','pk-opt'+(sbFilter.country===value?' on':''));o.type='button';o.setAttribute('role','option');o.append(...kids);o.onclick=()=>{sbFilter.country=value;closePicks();renderServers();};return o;};
 cp.append(copt('',[el('span','pk-all',t('allCountries')),el('span','pk-n',String(servers.length))]));
 for(const c of countries)cp.append(copt(c,[flagImg(c,''),el('span','pk-name',countryName(c)),el('span','pk-n',String(servers.filter(s=>s.country===c).length))]));
 for(const h of $$('#play .sort-h')){const on=h.dataset.sort===sbSort.key;h.classList.toggle('on',on);h.dataset.dir=on?sbSort.dir:'';h.setAttribute('aria-sort',on?(sbSort.dir==='desc'?'descending':'ascending'):'none');}
 $('#sortReset').classList.toggle('hidden',sortDefault());}
function closePicks(){for(const id of ['sbMap','sbCountry']){$('#'+id+'Pop').classList.add('hidden');$('#'+id+'Btn').setAttribute('aria-expanded','false');}}
for(const id of ['sbMap','sbCountry'])$('#'+id+'Btn').onclick=e=>{e.stopPropagation();const pop=$('#'+id+'Pop'),open=pop.classList.contains('hidden');closePicks();pop.classList.toggle('hidden',!open);$('#'+id+'Btn').setAttribute('aria-expanded',String(open));};
document.addEventListener('click',e=>{if(!e.target.closest('.pick'))closePicks();});
for(const h of $$('#play .sort-h'))h.onclick=()=>{const k=h.dataset.sort;if(sbSort.key===k)sbSort.dir=sbSort.dir==='desc'?'asc':'desc';else{sbSort.key=k;sbSort.dir=k==='ping'?'asc':'desc';}renderServers();};
$('#sortReset').onclick=()=>{sbSort.key='players';sbSort.dir='desc';renderServers();};
function renderDetail(){const s=servers.find(x=>x.id===selectedServer);$('#serverDetail').classList.toggle('hidden',!s);if(!s)return;
 const mapBox=$('#sdMap');mapBox.querySelector('img')?.remove();mapBox.style.background='';
 if(s.thumb){const i=el('img');i.src='launcher/assets/maps/'+s.thumb+'.jpg';i.alt=t('map_thumbnail')+' '+s.map;mapBox.prepend(i);}
 else mapBox.style.background=PH_TONES[[...s.map].reduce((a,c)=>a+c.charCodeAt(0),0)%PH_TONES.length];
 $('#sdMapName').textContent=s.map;const flag=$('#sdFlag');flag.src='launcher/assets/flags/'+s.country+'.svg';flag.alt=countryName(s.country);
 $('#sdName').textContent=s.name;
 // favourite: a heart (owner, 6 Nov 2026), filled while the server is a favourite
 {const b=$('#sdFavorite'),on=serverFavorites.has(favoriteEndpoint(s)),tip=t(!me?'favSignIn':on?'favRemove':'favAdd');
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',tip);b.title=tip;
  b.disabled=!me||!favoriteEndpoint(s)||favoriteBusy;b.classList.toggle('hidden',!favoriteEndpoint(s));}
 // address line: only the public game address (owner, 6 Nov 2026: no relay 10.88.x.x, no "PC game" label; the label is
 // the tooltip). Each server has its own public UDP port (/api/servers publicPort).
 const pc=s.address&&s.publicPort>0?(s.nativeAddress||location.hostname+':'+s.publicPort):'';
 $('#sdAddr').textContent=pc?'IP: '+pc:'';$('#sdAddr').title=pc?t('pcAddress'):'';$('#sdAddr').classList.toggle('hidden',!pc);
 $('#sdPlayers').textContent=s.players+' / '+s.maxPlayers;$('#sdRound').textContent=s.round||'-';$('#sdTime').textContent=s.timeLeft||'-';
 const full=s.players>=s.maxPlayers,st=$('#sdStatus');
 [st.textContent,st.className]=s.demo?[t('demoServer'),'detail-status info']:full?[t('server_full'),'detail-status bad']:s.password?[t('password_required'),'detail-status warn']:[t('ready_to_join'),'detail-status'];
 const pl=$('#sdPlayerList');pl.innerHTML='';
 if(s.playerList?.length){const h=el('div','prow head');h.setAttribute('aria-hidden','true');h.append(el('span'),el('span','label',t('player')),el('span','label r',t('honor')),el('span','label r',t('kills')),el('span','label r',t('kia')));pl.appendChild(h);
  for(const p of s.playerList){const r=el('div','prow');r.append(p.country?flagImg(p.country):el('span','flag'),el('span','pn',p.name),el('span','mono h',String(p.honor)),el('span','mono k',String(p.kills)),el('span','mono d',String(p.kia)));pl.appendChild(r);}
  if(s.morePlayers)pl.appendChild(el('span','more',t('and_x_more_players').replace('{{sel.more}}',s.morePlayers)));}
 else if(s.players===0)pl.appendChild(el('span','empty',t('server_is_empty_be_the_first_to_start_a_round')));
 $('#sdName').classList.toggle('locked',!!s.password);$('#sdPasswordField').classList.toggle('hidden',!s.password);
 // the password typed once for this server is filled in again (owner, 9 Nov 2026: "jak juz raz wpisze haslo do serwera to tez
 // powinno zapamietywac"); kept on this device only (localStorage aaSrvPw, by server name: its address changes on restart)
 {const pw=$('#srvPassword');if(s.password&&!pw.value)pw.value=savedSrvPw(s);}
 // Staff from Game Admin up are made server admin on join by our servers (server-control.mjs auto-admin).
 $('#sdAdminBox').classList.toggle('hidden',!(s.official&&!s.demo&&['game_admin','head_admin','owner'].includes(me?.staff?.role)));
 $('#playGo').disabled=s.demo||full||running;}
let running=false;
$('#sbFavorites').onclick=()=>{sbFilter.favorites=!sbFilter.favorites;renderServers();};
$('#sdFavorite').onclick=toggleServerFavorite;
// Logos (owner, 6 Nov 2026): signed out they open aao285.gg (the sign-in screen); signed in they go to the launcher's
// start page, Servers
document.addEventListener('click',e=>{const a=e.target.closest('.topbar .logo, #hubHome');if(!a||!me)return;e.preventDefault();if(location.hash)history.replaceState(null,'',location.pathname+location.search);closeAll();hidePages();open('play');});
// The browser (Chromium autofill / form restore) sometimes puts the account name into this box on the first start, which
// hides the whole list (owner, 7 Nov 2026): a value that was not typed here and equals the account name is thrown away.
for(const id of ['sbSearch','gifSearch','friendName'])guardSearch(document.getElementById(id));
// Server password (owner, 8 Nov 2026): a real type=password field on the servers screen made Chrome's password manager treat
// the search box before it as the login and type the saved player name into it. The field is a plain masked text field and
// becomes type=password only while the player types in it (and back when it is left empty), so the page has no login pair.
{const pw=document.getElementById('srvPassword');if(pw){pw.addEventListener('focus',()=>{pw.type='password';pw.autocomplete='new-password';});
 pw.addEventListener('blur',()=>{if(!pw.value){pw.type='text';pw.autocomplete='off';}});}}
let sbTyped=false;$('#sbSearch').addEventListener('keydown',()=>{sbTyped=true;});$('#sbSearch').addEventListener('paste',()=>{sbTyped=true;});
$('#sbSearch').oninput=e=>{let v=e.target.value;if(!sbTyped&&me&&v.trim().toLowerCase()===String(me.username||'').toLowerCase()){v='';e.target.value='';}sbFilter.q=v;renderServers();};
const sbGuard=()=>{const i=$('#sbSearch');if(i&&i.value!==sbFilter.q)i.value=sbFilter.q;};setTimeout(sbGuard,1500);setTimeout(sbGuard,4000);

$('#sbRefresh').onclick=async()=>{const b=$('#sbRefresh');if(b.classList.contains('spin'))return;b.classList.add('spin');const t=Date.now();try{await refreshServers();}finally{setTimeout(()=>b.classList.remove('spin'),Math.max(0,600-(Date.now()-t)));}};
$('#serverList').addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();const rows=$$('#serverList .srow');const i=rows.findIndex(r=>r===document.activeElement);
 const n=rows[Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)))];if(n){n.click();$$('#serverList .srow')[rows.indexOf(n)]?.focus();}});

// Countries for the profile: ISO codes with names in the current language; the default guess comes from the browser.
const NAME_RE=/^[A-Za-z0-9_.\-=\[\]{}()|^~!*+]{4,19}$/;
const NOT_COUNTRIES=new Set(['EU','EZ','UN','QO','XA','XB','ZZ','AC','CP','DG','EA','IC','TA','CQ']);
// Countries offered: the ones with a flag in launcher/assets/flags (current ISO 3166 codes, plus Kosovo).
const COUNTRY_CODES='ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws xk ye yt za zm zw'.split(' ');
function countryList(){let names;try{names=new Intl.DisplayNames([lang],{type:'region',fallback:'none'});}catch{return [];}
 const list=[];for(const c of COUNTRY_CODES){if(NOT_COUNTRIES.has(c.toUpperCase()))continue;let n;try{n=names.of(c.toUpperCase());}catch{}list.push([c,n&&n!==c.toUpperCase()?n:c.toUpperCase()]);}
 return list.sort((x,y)=>x[1].localeCompare(y[1],lang));}
function fillCountries(sel,value,required){const list=countryList();if(!list.length)return;const cur=value??sel.value;sel.innerHTML='';
 sel.appendChild(Object.assign(document.createElement('option'),{value:'',textContent:t('chooseCountry'),disabled:!!required}));
 for(const [c,n] of list)sel.appendChild(Object.assign(document.createElement('option'),{value:c,textContent:n}));sel.value=cur||'';}
const browserCountry=()=>(navigator.languages||[navigator.language]).map(l=>/-([A-Za-z]{2})$/.exec(l||'')?.[1]?.toLowerCase()).find(Boolean)||'';
const nameError=(err)=>err.status===409?t('nameTaken'):/Nazwa gracza/.test(err.message)?t('nameRule'):err.message;

// ---- Host a server (launcher.html #dlHost): the package from /api/host, the signed-in player's server keys ----
let hostInfo=null;
async function paintHost(){try{hostInfo=await api('host');}catch{hostInfo=null;}
 const p=hostInfo?.package||{};const a=$('#hostPackage');
 if(p.zip){a.href=p.zip;$('#hostPackageMeta').textContent=t('hostPkgMeta',{v:p.version,s:(p.size/1e6).toFixed(1),g:((p.game?.bytes||0)/1e9).toFixed(1)});}
 else{a.href='https://aao285.gg/downloads/';$('#hostPackageMeta').textContent='';}
 if(hostInfo?.guide)$('#hostGuide').href=hostInfo.guide;
 paintHostKeys();}
function paintHostKeys(){const c=$('#hostKeys');c.replaceChildren();
 if(!me){c.append(el('span','hint',t('hostSignIn')));return;}
 const keys=hostInfo?.keys||[];c.append(el('span','label',t('hostKeysTitle')));
 if(!keys.length)c.append(el('span','hint',t('hostNoKeys',{n:hostInfo?.maxKeys||3})));
 for(const k of keys){const row=el('div','host-key'+(k.revoked?' revoked':''));row.append(el('span','name',k.name),el('span','mono',k.id+' · '+dateStr(k.added)+(k.revoked?' · '+t('hostKeyRevoked'):'')));
  if(!k.revoked){const b=el('button','btn btn-outline',t('hostKeyRevoke'));b.type='button';b.onclick=async()=>{if(!confirm(t('hostKeyRevokeQ',{n:k.name})))return;b.disabled=true;try{const r=await api('host/keys/revoke',{id:k.id});hostInfo.keys=r.keys;paintHostKeys();}catch(err){toast(err.message);b.disabled=false;}};row.append(b);}
  c.append(row);}}
$('#hostNewKey').onclick=()=>{if(!me){afterAuth='downloads';open('auth');return;}
 const c=$('#hostKeys');if(c.querySelector('.host-new'))return;const box=el('form','host-new');box.noValidate=true;
 const name=el('input','input');name.placeholder=t('hostKeyName');name.maxLength=60;name.required=true;const go=el('button','btn btn-primary',t('hostKeyMake'));go.type='submit';const cancel=el('button','btn btn-ghost',t('cancel'));cancel.type='button';cancel.onclick=()=>box.remove();
 const acts=el('div','dlg-acts');acts.append(cancel,go);box.append(el('span','label',t('hostNewKey')),name,acts);c.prepend(box);name.focus();
 box.onsubmit=async e=>{e.preventDefault();if(name.value.trim().length<3){name.focus();return;}go.disabled=true;
  try{const r=await api('host/keys',{name:name.value.trim()});hostInfo.keys=r.keys;
   const out=el('output','mono',r.key);const copy=el('button','btn btn-outline',t('hostKeyCopy'));copy.type='button';copy.onclick=()=>{navigator.clipboard?.writeText(r.key).then(()=>toast(t('hostKeyCopied'))).catch(()=>{});};
   const done=el('button','btn btn-primary',t('hostDone'));done.type='button';done.onclick=()=>{box.remove();paintHostKeys();};
   const keyRow=el('div','key');keyRow.append(out,copy);box.replaceChildren(el('span','label',r.entry.name),keyRow,el('span','warn',t('hostKeyShown')),(()=>{const d=el('div','dlg-acts');d.append(done);return d;})());}
  catch(err){toast(err.message);go.disabled=false;}};};
// ---- Terms of Service Agreement (launcher.html #terms; accounts.TERMS_VERSION) ----
// Opened from the Register / profile setup checkboxes (accept = tick the box) and once at sign-in when the account has
// not accepted the current version (required = accept, or decline and sign out). The button unlocks at the end of the text.
const termsState={open:false,version:null,onAccept:null,required:false};
async function termsVersion(){if(!termsState.version)try{termsState.version=(await api('terms')).version;}catch{termsState.version='';}return termsState.version;}
function paintTermsChecks(){for(const id of ['authTermsLabel','setupTermsLabel']){const s=$('#'+id);if(!s)continue;const a=el('a','',t('termsCheckTerms'));a.href='#';const b=el('a','',t('termsCheckPrivacy'));b.href='#';
  const parts=t('termsCheck').split(/(\{terms\}|\{privacy\})/);s.replaceChildren(...parts.map(x=>x==='{terms}'?a:x==='{privacy}'?b:document.createTextNode(x)));
  const box=s.previousElementSibling;for(const l of [a,b])l.onclick=e=>{e.preventDefault();openTerms({onAccept:()=>{box.checked=true;box.closest('.terms-check').classList.remove('missing');box.closest('form').classList.remove('error');}});};}}
function renderTermsBody(){const box=$('#termsBox');box.replaceChildren();const lines=t('termsBody').split('\n');let last=null;
  for(const ln of lines){if(ln.startsWith('## ')){const txt=ln.slice(3);if(/^(\d+)\.\s/.test(txt))box.append(el('h3','',txt));else last=el('p','terms-end',txt);}else if(ln.trim())box.append(el('p','',ln));}
  if(last)box.append(last);}
function openTerms({onAccept=null,required=false}={}){termsState.open=true;termsState.onAccept=onAccept;termsState.required=required;renderTermsBody();
  const box=$('#termsBox'),ok=$('#termsAccept'),hint=$('#termsScrollHint');ok.disabled=true;hint.classList.remove('done');hint.textContent=required?t('termsAgain'):t('termsScrollHint');
  $('#termsDecline').textContent=required?t('sign_out'):t('termsDecline');
  const check=()=>{if(box.scrollTop+box.clientHeight>=box.scrollHeight-24){ok.disabled=false;hint.textContent=t('termsScrollDone');hint.classList.add('done');box.onscroll=null;}};box.onscroll=check;
  open('terms');box.scrollTop=0;setTimeout(check,50);box.focus();}
async function acceptTerms(){const ok=$('#termsAccept');if(ok.disabled)return;ok.disabled=true;
  try{if(termsState.required&&me){await api('terms/accept',{version:await termsVersion()});toast(t('termsAccepted'));await refreshMe();}
   termsState.open=false;const f=termsState.onAccept;termsState.onAccept=null;closeAll();if(f)f();}
  catch(err){$('#termsScrollHint').textContent=err.message;ok.disabled=false;}}
$('#termsAccept').onclick=acceptTerms;
$('#termsDecline').onclick=async()=>{termsState.open=false;termsState.onAccept=null;if(termsState.required&&me){await doLogout();toast(t('termsDeclined'));}else closeAll();};
// Google / Discord buttons under the sign-in form show only when the server has the keys (/api/oauth/providers).
async function showProviders(){try{const p=await api('oauth/providers');const any=!!(p.google||p.discord);$('#auth .providers').classList.toggle('hidden',!any);$('#authGoogle').classList.toggle('hidden',!p.google);$('#authDiscord').classList.toggle('hidden',!p.discord);}catch{}}
// Edit profile > Sign-in: Link / Unlink Discord and Google (link = the provider's own page, back with ?linked=; roles follow).
function paintLinkButtons(){const c=$('#psLinkBtns');if(!c||!me)return;c.replaceChildren();const linked=me.linked||[],on=me.oauth||{};
  for(const p of ['discord','google']){const P=p==='google'?'Google':'Discord';
   if(linked.includes(p)){const b=el('button','btn btn-outline',t(p==='google'?'unlinkGoogle':'unlinkDiscord'));b.type='button';b.onclick=async()=>{b.disabled=true;try{await api('oauth/unlink',{provider:p});await refreshMe();loadProfileSettings();toast(t('unlinkedDone',{p:P}));}catch(err){psMessage(false,err.message);b.disabled=false;}};c.append(b);}
   else if(on[p]){const a=el('a','btn btn-outline',t(p==='google'?'linkGoogle':'linkDiscord'));a.href='/api/oauth/'+p+'/start?link=1';c.append(a);}}
  if(on.discord&&!linked.includes('discord'))c.append(el('span','hint',t('linkHint')));}
// Sign in with Google / Discord: the server answers with a session (known account) or a pending sign-up,
// which opens the profile setup (player name + country) before anything else.
let pendingInfo=null;
async function checkOAuthReturn(){const q=new URLSearchParams(location.search);const err=q.get('oauth_error');
 const mr=q.get('mail');if(mr&&['verified','locked','expired'].includes(mr)){q.delete('mail');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);toast(t('mail_'+mr));if(mr==='verified')refreshMe();}
 const lk=q.get('linked');if(lk){q.delete('linked');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);toast(t('linkedDone',{p:lk==='google'?'Google':'Discord'}));refreshMe().then(()=>{if(me)open('profileSettings');});}
 if(err){history.replaceState(null,'',location.pathname);open('auth');
  $('#authAlert .t').textContent=t('sign_in_failed');$('#authError').textContent=t(['not_configured','cancelled','state','not_signed_in'].includes(err)?'oauth_'+err:'oauth_failed');$('#authAlert').classList.remove('hidden');return;}
 if(me)return;try{pendingInfo=await api('oauth/pending');}catch{pendingInfo=null;return;}openSetup();}
function openSetup(){if(!pendingInfo)return;open('setup');const p=pendingInfo.provider==='google'?'Google':'Discord';
 $('#setupLink').classList.toggle('hidden',!pendingInfo.link);if(pendingInfo.link)$('#setupLinkNote').textContent=t('setupLinkNote',{u:pendingInfo.link.username,p});
 $('#setupNote').textContent=t('setupNote',{p,e:pendingInfo.email?' ('+pendingInfo.email+')':''});
 const f=$('#setupForm');if(!f.username.value)f.username.value=pendingInfo.suggestedName||'';fillCountries(f.country,f.country.value||browserCountry(),true);
 $('#setupAlert').classList.add('hidden');f.classList.remove('error');f.username.focus();}
$('#setupLink').onsubmit=async e=>{e.preventDefault();const code=$('#setupCode').value.replace(/\D/g,'');if(code.length!==6)return;
 try{await api('oauth/link',{code});pendingInfo=null;await refreshMe();toast(t('setupLinkDone'));open('play');refreshServers();}
 catch(err){$('#setupError').textContent=err.message;$('#setupAlert').classList.remove('hidden');}};
$('#setupForm').onsubmit=async e=>{e.preventDefault();const f=e.target,fail=m=>{$('#setupError').textContent=m;$('#setupAlert').classList.remove('hidden');f.classList.add('error');};
 const name=f.username.value.trim();if(!NAME_RE.test(name))return fail(t('nameRule'));if(!f.country.value)return fail(t('countryRequired'));
 if(!$('#setupTerms').checked){f.classList.add('error');$('#setupForm .terms-check').classList.add('missing');openTerms({onAccept:()=>{$('#setupTerms').checked=true;$('#setupForm .terms-check').classList.remove('missing');f.classList.remove('error');}});return;}
 try{await api('oauth/complete',{username:name,country:f.country.value,terms:await termsVersion()});await api('settings',{language:lang}).catch(()=>{});pendingInfo=null;await refreshMe();open('play');refreshServers();}
 catch(err){fail(err.status===401?t('oauth_state'):nameError(err));}};
$('#setupCancel').onclick=()=>{pendingInfo=null;closeAll();};

// Modals: each window sits in an overlay with id <window>Overlay; the photo is dimmed while one is open.
const overlays=()=>$$('.overlay');
// After sign-in the launcher is a menu like the original AA2 one: sections on the left (Servers, Settings, Tracker,
// Support, Help, Discord), the open section on the right. Small windows (friends, profile settings) open over it.
const HUB_SECTIONS=['profile','play','ranked','training','downloads','friends','chat','settings','tracker','supportModal','helpModal','discordModal'];let hubOn=false,hubSection=null;
// Every menu section has its own address (owner 4 Nov: the address stayed #/ranked on every tab). Windows over the menu
// push #/<slug>, so Back/Forward and a reload or a shared link land on the same section. Pages (ranked, tracker, clan,
// jacket) already use go('#/...').
const ROUTES={play:'servers',training:'training',chat:'chat',settings:'settings',downloads:'downloads',friends:'friends',helpModal:'help',supportModal:'donate',discordModal:'discord',profileSettings:'account'};
const ROUTE_IDS=Object.fromEntries(Object.entries(ROUTES).map(([k,v])=>[v,k]));
function setRoute(id){const s=ROUTES[id];if(!s||!hubOn)return;const h='#/'+s;if(location.hash!==h)history.pushState(null,'',location.pathname+location.search+h);}
function setHub(on){if(on!==hubOn)(on?hubIntro:hubOutro)();hubOn=on;document.body.classList.toggle('hub',on);$('#hubNav').classList.toggle('hidden',!on);$('#hubDock')?.classList.toggle('hidden',!on);if(on)document.body.classList.add('dimmed');}
function markHub(id){if(HUB_SECTIONS.includes(id)){if(id!==hubSection)hubSwitch();hubSection=id;}$$('#hubNav [data-hub],#hubDock [data-hub]').forEach(b=>{if(b.dataset.hub===hubSection)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});hubStripShow();}
// Phones: the bottom menu is a sideways strip. Edge fades say there is more (fade-l / fade-r on .hub-items, app.css) and
// the open section's button scrolls into view (owner's iPhone: "PERSONNEL JA..." cut at the edge, nothing hinted at more).
function hubStripFade(){const x=$('#hubNav .hub-items');if(!x)return;const max=x.scrollWidth-x.clientWidth;x.classList.toggle('fade-l',x.scrollLeft>2);x.classList.toggle('fade-r',max>2&&x.scrollLeft<max-2);}
function hubStripShow(){const x=$('#hubNav .hub-items'),b=x?.querySelector('[aria-current="page"]');if(!x)return;
 if(b&&x.scrollWidth>x.clientWidth+2){const l=b.getBoundingClientRect().left-x.getBoundingClientRect().left+x.scrollLeft,r=l+b.offsetWidth;if(l<x.scrollLeft||r>x.scrollLeft+x.clientWidth)x.scrollTo({left:Math.max(0,l-24),behavior:'smooth'});}requestAnimationFrame(hubStripFade);}
$('#hubNav .hub-items')?.addEventListener('scroll',hubStripFade,{passive:true});addEventListener('resize',hubStripFade);
const hideOverlays=()=>{overlays().forEach(m=>m.classList.add('hidden'));if(typeof termsState!=='undefined'&&termsState.open&&termsState.required&&me)$('#termsOverlay').classList.remove('hidden');};  // a required Terms agreement stays on top
function open(id){if(id==='auth'&&document.body.classList.contains('gate')){hideOverlays();document.body.classList.remove('dimmed');if(!TOUCH)$('#authName')?.focus();return;}
 if(id==='supportModal'&&!DONATE_ENABLED)return;if(id==='supportModal'&&!me)id='auth';// Donate is for signed-in players: a guest gets the sign-in window
 if(me&&(HUB_SECTIONS.includes(id)||hubOn)){setHub(true);markHub(id);}
 if(PAGES[id])return go(id==='profile'?'#/tracker/'+encodeURIComponent(me.username):id==='ranked'?'#/matchmaking':'#/'+id);
 if(hubOn&&!$('#pageView').classList.contains('hidden')){$('#pageView').classList.add('hidden');document.body.classList.remove('paging');}
 hideOverlays();$('#userMenu').classList.add('hidden');const m=$('#'+id+'Overlay');if(!m)return;
 if(id==='profileSettings')loadProfileSettings();if(id==='chat')startChat();else stopChat();if(id==='training')renderTraining();
 if(id==='settings')loadSettingsForm();if(id==='friends'){$('#friendError').classList.add('hidden');$('#friendForm').classList.remove('error');renderFriends();}if(id==='supportModal')setDonate(Number($('#donateRange')?.value||13));if(id==='supportModal'||id==='discordModal'||id==='downloads')renderLinks();if(id==='auth')resetAuthError();
 bugUI?.onOpen(id);ideasUI?.onOpen(id);claimUI?.onOpen(id);// bug report and suggestion windows build their content first
 m.classList.remove('hidden');document.body.classList.add('dimmed');setRoute(id);autoFocus(m);}
// Focus when a window opens (owner, 8 Nov 2026): keyboard users land on the first field, but never on a search field, and on
// touch screens never on a text field (that pops the keyboard); the player decides when to type.
const TOUCH=matchMedia('(pointer:coarse)').matches;
function autoFocus(m){const field=TOUCH?null:m.querySelector('input:not([type=checkbox]):not([type=file]):not([type=search]):not([type=range]),select,textarea');
 (field||m.querySelector('button:not([disabled])'))?.focus({preventScroll:true});}
// Closing a window inside the menu goes back to Servers; closing Servers (Back) leaves the menu for the start page.
function closeAll(){
 if(termsState.open&&termsState.required&&me)return;  // the Terms must be accepted (or Decline = sign out): no click-away
 // Desktop app: nothing but the sign-in window until the player is signed in (Esc, Back and a click outside keep it).
 // A Google/Discord sign-up still choosing its name keeps that window.
 if(DESKTOP&&!me&&!gameRunning&&!running){hideOverlays();return pendingInfo?openSetup():open('auth');}
 if(document.body.classList.contains('gate')&&!gameRunning&&!running){hideOverlays();document.body.classList.remove('dimmed');return;}
 // The report window can sit over the chat: closing it leaves the chat open.
 if(!$('#reportModalOverlay').classList.contains('hidden')&&!$('#chatOverlay').classList.contains('hidden')){$('#reportModalOverlay').classList.add('hidden');return;}
 const shown=overlays().find(o=>!o.classList.contains('hidden'));const id=shown?shown.id.replace(/Overlay$/,''):null;hideOverlays();
 if(id==='reportModal'){document.body.classList.remove('dimmed');return;}
 if(hubOn&&!gameRunning){if(id&&!HUB_SECTIONS.includes(id))return open(hubSection||'play');if(id&&id!=='play')return open('play');return;}
 document.body.classList.remove('dimmed');}
function leaveHub(){stopChat();setHub(false);hubSection=null;hideOverlays();$('#pageView').classList.add('hidden');document.body.classList.remove('paging','dimmed');if(location.hash.startsWith('#/'))history.replaceState(null,'',location.pathname+location.search);if(!running)$('#home').classList.remove('hidden');}
// Hub entry animation (owner 3 Nov): a gold scan line wipes the screen, the AAO285 stamp flickers in, then the top bar,
// the left menu items one by one and the open section come in; a short slide when switching sections; a pull-back
// when leaving for the start page. Classes on <body> drive app.css (transforms and opacity only, prefers-reduced-motion:
// a quick fade). The #hubFx layer never takes clicks, a click or Esc ends the intro at once, and nothing waits for it:
// it never runs while the game downloads or runs.
const hubFx={timer:0,kind:'',layer:null};
function hubFxLayer(){if(hubFx.layer)return hubFx.layer;const d=document.createElement('div');d.id='hubFx';d.setAttribute('aria-hidden','true');
 d.innerHTML='<i class="hfx-veil"></i><i class="hfx-lines"></i><i class="hfx-scan"></i><i class="hfx-corner tl"></i><i class="hfx-corner tr"></i><i class="hfx-corner bl"></i><i class="hfx-corner br"></i><div class="hfx-stamp"><span class="hfx-logo"><img src="launcher/assets/img/aao285-logo.png" alt=""><img class="g1" src="launcher/assets/img/aao285-logo.png" alt=""><img class="g2" src="launcher/assets/img/aao285-logo.png" alt=""></span><span class="hfx-who"></span></div><i class="hfx-bar"></i>';
 document.body.appendChild(d);return hubFx.layer=d;}
function hubFxStop(){clearTimeout(hubFx.timer);if(hubFx.kind)document.body.classList.remove('hfx-'+hubFx.kind);hubFx.kind='';}
function hubFxRun(kind,ms){hubFxStop();hubFxLayer();void document.body.offsetWidth;// restarts the CSS animations when the same kind runs again
 hubFx.kind=kind;document.body.classList.add('hfx-'+kind);hubFx.timer=setTimeout(hubFxStop,matchMedia('(prefers-reduced-motion: reduce)').matches?240:ms);}
function hubIntro(){if(gameRunning||running)return;hubFxLayer().querySelector('.hfx-who').textContent=me?.username||'';
 $$('#hubNav .hub-logo,#hubNav .hub-mm,#hubNav .hub-item,#hubNav .hub-bottom').forEach((el,i)=>el.style.setProperty('--hfx-i',i));hubFxRun('intro',1050);}
function hubSwitch(){if(!hubOn||hubFx.kind==='intro'||gameRunning||running)return;hubFxRun('switch',300);}
function hubOutro(){if(gameRunning||running)return;hubFxRun('outro',540);}
document.addEventListener('pointerdown',()=>{if(hubFx.kind==='intro')hubFxStop();},true);// the click itself still goes through
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&hubFx.kind==='intro'){hubFxStop();e.stopImmediatePropagation();e.preventDefault();}},true);// Esc only skips
document.addEventListener('click',e=>{if(e.target.closest('#hubSignOut')){e.preventDefault();leaveHub();doLogout();return;}
 const hb=e.target.closest('[data-hub]');if(hb){e.preventDefault();
  // Discord opens our server straight away once the invite link is set; until then the Discord window explains it.
  if(hb.dataset.hub==='discordModal'&&!isPlaceholder(PROJECT_LINKS.discordInvite)){const u=PROJECT_LINKS.discordInvite;window.open(/^https?:/.test(u)?u:'https://'+u,'_blank','noopener');return;}
  open(hb.dataset.hub);return;}
 const o=e.target.closest('[data-open]');if(o){e.preventDefault();if(['profile','friends','settings','myBugs','bugInbox','chat','honorClaim'].includes(o.dataset.open)&&!me){afterAuth=o.dataset.open;return open('auth');}open(o.dataset.open);return;}
 if(e.target.closest('[data-close]'))closeAll();if(e.target.classList.contains('overlay')&&!gameRunning&&!(hubOn&&HUB_SECTIONS.includes(e.target.id.replace(/Overlay$/,''))))closeAll();
 if(!e.target.closest('#userMenu')&&!e.target.closest('#userButton'))$('#userMenu').classList.add('hidden');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!gameRunning){if(hubOn&&hubSection==='play'&&overlays().every(o=>o.classList.contains('hidden')||o.id==='playOverlay'))return;closeAll();$('#userMenu').classList.add('hidden');}});
$('#userButton').onclick=()=>{const m=$('#userMenu');m.classList.toggle('hidden');$('#userButton').setAttribute('aria-expanded',String(!m.classList.contains('hidden')));};
// Language picker: one button with the current language (flag + name), a small menu with every language in LANGS.
{const btn=$('#langCurrent'),menu=$('#language .lang-menu');const close=()=>{menu.classList.add('hidden');btn.setAttribute('aria-expanded','false');};
 btn.onclick=e=>{e.stopPropagation();const open=menu.classList.toggle('hidden')===false;btn.setAttribute('aria-expanded',String(open));};
 document.addEventListener('click',e=>{if(!e.target.closest('#language'))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 menu.addEventListener('click',e=>{if(e.target.closest('[data-lang]'))close();});}
$$('#language [data-lang]').forEach(b=>b.onclick=async()=>{await loadPack(b.dataset.lang);lang=b.dataset.lang;localStorage.setItem('aaLang',lang);applyLanguage();if(me)api('settings',{language:lang}).catch(()=>{});});
$('#homeServer').onclick=()=>$('#playOnline').click();

// Auth (design 02 register, 03 sign-in error)
let authMode='login',afterAuth=null;
function setAuthMode(mode){const was=authMode;authMode=mode;$$('#auth [role=tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===mode)));
 // On the sign-in screen the switch is animated (owner, 6 Nov 2026: "dziwnie przeskakuje"): the window grows / shrinks from
 // its old height to the new one and the new fields fade in, so the centred column moves smoothly instead of jumping.
 const box=$('#auth'),anim=was!==mode&&!!box?.closest('.gate-panel')&&!!box.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches,h0=anim?box.getBoundingClientRect().height:0;
 $$('#auth .reg-only').forEach(el=>el.classList.toggle('hidden',mode!=='register'));$$('#auth .login-only').forEach(el=>el.classList.toggle('hidden',mode==='register'));
 if(anim&&h0){const h1=box.getBoundingClientRect().height;if(Math.abs(h1-h0)>2){box.getAnimations().forEach(a=>a.cancel());box.animate([{height:h0+'px',overflow:'hidden'},{height:h1+'px',overflow:'hidden'}],{duration:360,easing:'cubic-bezier(.2,.8,.2,1)'});
  for(const el of $$(mode==='register'?'#auth .reg-only:not(.hidden)':'#auth .login-only:not(.hidden)'))el.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:280,delay:110,easing:'ease-out',fill:'backwards'});}}
 $('#authTitle').textContent=t(mode==='login'?'sign_in_to_play':'create_a_player_account');$('#authSubmit').textContent=t(mode==='login'?'sign_in_and_play':'create_account_and_play');
 $('#authPass').autocomplete=mode==='login'?'current-password':'new-password';$('#authPass').placeholder=mode==='register'?t('at_least_8_characters'):'';
 $('#authName').placeholder=mode==='register'?t('e_g_sierra_7'):'';
 // country: a flag picker, filled in by itself from the time zone (server: /api/geo) or the browser language; the
 // player can still pick another one (owner, 4 Nov)
 if(mode==='register'){if(!authCountryPick)authCountryPick=countryPicker($('#authCountryPick'),'authCountryLabel');if(!authCountryPick.value)geoCountry().then(c=>{if(c&&!authCountryPick.value)authCountryPick.value=c;});}}
let authCountryPick=null,geoCached=null;
// the player's country without asking: the browser's time zone (Europe/Warsaw -> pl, server zone.tab), else the language
function geoCountry(){if(!geoCached)geoCached=(async()=>{let tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch{}
  try{const d=await api('geo?tz='+encodeURIComponent(tz));if(d?.country)return d.country;}catch{}return browserCountry();})();return geoCached;}
function resetAuthError(){$('#authAlert').classList.add('hidden');$('#authForm').classList.remove('error');}
$$('#auth [role=tab]').forEach(b=>b.onclick=()=>{setAuthMode(b.dataset.tab);resetAuthError();});
$('#authForm').onsubmit=async e=>{e.preventDefault();const f=e.target;resetAuthError();
 if(authMode==='register'&&!NAME_RE.test(f.username.value.trim())){$('#authAlert .t').textContent=t('registerFailed');$('#authError').textContent=t('nameRule');$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');return;}
 if(authMode==='register'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())){$('#authAlert .t').textContent=t('registerFailed');$('#authError').textContent=t('emailRequired');$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');f.email.focus();return;}
 if(authMode==='register'&&!$('#authTerms').checked){$('#authForm').classList.add('error');$('#authForm .terms-check').classList.add('missing');openTerms({onAccept:()=>{$('#authTerms').checked=true;$('#authForm .terms-check').classList.remove('missing');$('#authForm').classList.remove('error');}});return;}
 try{await api(authMode,{remember:authMode!=='login'||!f.remember||f.remember.checked,username:f.username.value.trim(),password:f.password.value,email:f.email.value.trim(),country:(authMode==='register'?authCountryPick?.value||await geoCountry():undefined)||undefined,terms:authMode==='register'?await termsVersion():undefined});f.password.value='';
  if(authMode==='register')await api('settings',{language:lang}).catch(()=>{});// a new account keeps the language picked in the launcher
  await refreshMe();const next=afterAuth;afterAuth=null;
  if(next&&next.startsWith('report:')){closeAll();await renderJacket(next.slice(7));openReport(next.slice(7));}else open(next||'play');refreshServers();
  // an account without a country (older sign-ups) gets the detected one at sign-in; Edit profile changes it
  if(me&&!me.country)geoCountry().then(c=>c&&api('country',{country:c}).then(refreshMe)).catch(()=>{});}
 catch(err){$('#authAlert .t').textContent=t(authMode==='login'?'sign_in_failed':'registerFailed');
  $('#authError').textContent=err.status===401?t('wrong_player_name_or_password_check_your_details'):authMode==='register'?nameError(err):err.message;$('#authAlert').classList.remove('hidden');$('#authForm').classList.add('error');}};
async function doLogout(){await api('logout',{}).catch(()=>{});me=null;await refreshMe();closeAll();}
$('#logout').onclick=doLogout;$('#playLogout').onclick=doLogout;

// Avatar
$('#avatarPick').onclick=()=>{$('#userMenu').classList.add('hidden');$('#avatarFile').click();};
// Owner 9 Nov 2026 ("zmiana avatara z edit profile nie dziala"): the upload was saved, but Edit profile kept its old
// preview, said nothing and kept Remove disabled, so it looked broken (and Remove got clicked). Now the preview, Remove
// and a Saved / error line follow every upload; an unreadable file (e.g. HEIC) says so instead of failing silently.
$('#avatarFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 const inPs=()=>!$('#profileSettingsOverlay').classList.contains('hidden');
 let data;try{const img=await createImageBitmap(file);const c=document.createElement('canvas');c.width=c.height=256;const s=Math.min(img.width,img.height);c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,256,256);data=c.toDataURL('image/jpeg',.85);}
 catch(err){console.warn(err);if(inPs())psMessage(false,t('avatarUnreadable'));return;}
 if(inPs())paintAvatar($('#psAvatar'),{avatar:data});  // show the new picture at once, before the round trip
 try{await api('avatar',{avatar:data});await refreshMe();if(inPs()){loadProfileSettings();psMessage(true,t('saved'));}}
 catch(err){console.warn(err);if(inPs()){loadProfileSettings();psMessage(false,err.message);}}};

// Friends, help, support, Discord
const isPlaceholder=v=>/\[[A-Z_]+\]/.test(v);
// Donate: one slider from $1 to $1000 on a stepped scale (fine steps at the bottom, big ones at the top), quick picks,
// name-in-chat switch and a short message. Payments are not connected yet: the button stays off with a note.
// Donate is hidden for now (owner's decision 2026-11-03); set DONATE_ENABLED=true to bring back the button, the panel and the slider.
const DONATE_STEPS=[1,2,3,4,5,6,7,8,9,10,12,15,20,25,30,35,40,45,50,60,70,75,80,90,100,125,150,175,200,250,300,350,400,450,500,600,700,750,800,900,1000];
function setDonate(i){const r=$('#donateRange');if(!r)return;i=Math.max(0,Math.min(DONATE_STEPS.length-1,i));r.value=String(i);const a=DONATE_STEPS[i];
 $('#donateValue').textContent='$'+a.toLocaleString('en-US');r.style.setProperty('--fill',(100*i/(DONATE_STEPS.length-1))+'%');
 $('#donateGo').querySelector('span').textContent=t('donateBtnAmount',{a:'$'+a.toLocaleString('en-US')});
 for(const b of document.querySelectorAll('[data-donate]'))b.classList.toggle('active',Number(b.dataset.donate)===a);}
document.addEventListener('input',e=>{if(e.target.id==='donateRange')setDonate(Number(e.target.value));});
document.addEventListener('click',e=>{const b=e.target.closest('[data-donate]');if(b)setDonate(DONATE_STEPS.indexOf(Number(b.dataset.donate)));});
// Downloads: the button for the visitor's system is highlighted ("for your computer").
const visitorOs=()=>{const p=(navigator.userAgentData?.platform||navigator.platform||'').toLowerCase();return /mac/.test(p)?'mac':/win/.test(p)?'win':/linux|x11|cros/.test(p)?'linux':'';};
// One macOS button: Intel Macs get the x64 zip (Chromium tells the architecture; Safari does not: Apple silicon, the
// note under the buttons links the Intel zip).
const macForIntel=()=>navigator.userAgentData?.getHighEntropyValues?.(['architecture']).then(v=>{if(v.architecture==='x86'&&!isPlaceholder(PROJECT_LINKS.desktopLauncherMacIntel)){const a=$('#dlDesktopMac');if(a)a.href=PROJECT_LINKS.desktopLauncherMacIntel;}}).catch(()=>{});
let downloadMetaCache=null;
async function liveDownloadMeta(){if(downloadMetaCache)return downloadMetaCache;
 const get=u=>fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 const [j,st]=await Promise.all([get(PROJECT_LINKS.appFeed),get('https://aao285.gg/downloads/stable.json')]);if(!j)return '';
 const mb=n=>n>=1e6?Math.round(n/1048576)+' MB':'';
 const part=(os,v,size)=>v?os+' v'+v+(size?' '+size:''):'';
 const txt=[part('Windows',j.winVersion,mb(st?.launcherZip?.size)),part('macOS',j.macVersion,mb(st?.mac?.size)),part('Linux',j.linuxVersion,mb(st?.linux?.size))].filter(Boolean).join(' · ');
 downloadMetaCache=txt;return txt;}
function renderLinks(){$$('.dl-os').forEach(a=>a.classList.toggle('yours',a.dataset.os===visitorOs()));setTimeout(macForIntel,0);{const i=$('#dlMacIntelLink');if(i&&!isPlaceholder(PROJECT_LINKS.desktopLauncherMacIntel))i.href=PROJECT_LINKS.desktopLauncherMacIntel;}$('#supportGoal').textContent=PROJECT_LINKS.supportGoal;$('#vipPrice').textContent=PROJECT_LINKS.vipPrice;
 const vs=$('#vipStatus');vs.classList.toggle('hidden',!me?.vip);if(me?.vip)vs.textContent=t('vipActive',{d:dateStr(me.vipUntil)});$('#discordInvite').textContent=PROJECT_LINKS.discordInvite;
 $('#dlSoon').classList.toggle('hidden',!isPlaceholder(PROJECT_LINKS.desktopLauncher));$('#dlDesktopMeta').textContent=PROJECT_LINKS.desktopLauncherMeta||'';
 // the versions and sizes come from latest.json + stable.json (7 Nov 2026: the stable names never change, the text did by hand)
 liveDownloadMeta().then(txt=>{if(txt)$('#dlDesktopMeta').textContent=txt;}).catch(()=>{});paintHost();
 for(const [id,url] of [['#supportLink',PROJECT_LINKS.supportUrl],['#discordLink',PROJECT_LINKS.discordInvite],['#dlDesktopLink',PROJECT_LINKS.desktopLauncher],['#dlDesktopMac',PROJECT_LINKS.desktopLauncherMac],['#dlDesktopLinux',PROJECT_LINKS.desktopLauncherLinux]]){const a=$(id),off=isPlaceholder(url);if(!a)continue;
  if(off){a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.title=t('notSetUp');}else{a.href=/^https?:/.test(url)?url:'https://'+url;a.removeAttribute('aria-disabled');a.title='';}}}
const vipBadge=(cls='')=>{const b=el('span','vip-badge'+(cls?' '+cls:''),'\u2605 VIP');b.title='VIP';return b;};
// Report a player: opened over the Personnel Jacket (the page stays behind it); reasons and cheat types match reports.py.
let reportTarget=null,reportRef=null;
// ref: {chatId} or {dmId} when a message is reported; a copy of that message goes with the report for the staff.
function openReport(name,ref=null){reportTarget=name;reportRef=ref;const f=$('#reportForm');f.reset();$('#reportRefNote').classList.toggle('hidden',!ref);$('#reportName').textContent=name;$('#reportKinds').classList.add('hidden');
 for(const id of ['#reportError','#reportOk'])$(id).classList.add('hidden');$('#reportSubmit').disabled=false;
 $('#reportModalOverlay').classList.remove('hidden');document.body.classList.add('dimmed');f.querySelector('input').focus();}
$('#reportForm').addEventListener('change',e=>{if(e.target.name==='category')$('#reportKinds').classList.toggle('hidden',e.target.value!=='cheating');});
$('#reportForm').onsubmit=async e=>{e.preventDefault();const f=e.target,err=$('#reportError'),category=f.category.value,kind=f.kind.value,details=f.details.value.trim();
 const fail=k=>{err.textContent=k;err.classList.remove('hidden');};err.classList.add('hidden');
 if(!category)return fail(t('reportPickReason'));if(category==='cheating'&&!kind)return fail(t('reportPickKind'));if(category==='other'&&!details)return fail(t('reportNeedDetails'));
 $('#reportSubmit').disabled=true;
 try{await api('report',{player:reportTarget,category,kind:category==='cheating'?kind:null,details,...(reportRef||{})});$('#reportOk').classList.remove('hidden');setTimeout(()=>{if(!$('#reportModalOverlay').classList.contains('hidden'))closeAll();},1800);}
 catch(x){$('#reportSubmit').disabled=false;fail(x.status===429?t(/today/.test(x.message)?'reportAgain':'reportTooMany'):x.message);}};
Object.assign(EXTRA,{frPending:{en:"Pending",pl:"Oczekuje"},frPendingTip:{en:"Invitation sent, waiting for {n} to accept. Click to cancel.",pl:"Zaproszenie wysłane, czekamy aż {n} zaakceptuje. Kliknij, aby anulować."},frIsFriend:{en:"Friends",pl:"Znajomi"},frAcceptInvite:{en:"Accept invitation",pl:"Akceptuj zaproszenie"},frCancel:{en:"Cancel invitation",pl:"Anuluj zaproszenie"},frCancelTitle:{en:"Cancel the invitation to {n}?",pl:"Anulować zaproszenie do {n}?"},frCancelSub:{en:"The request disappears from their list. You can invite them again later.",pl:"Zaproszenie zniknie z jego listy. Możesz zaprosić ponownie później."},frCancelled:{en:"Invitation to {n} cancelled",pl:"Anulowano zaproszenie do {n}"},frSentRow:{en:"invitation sent, waiting for acceptance",pl:"zaproszenie wysłane, oczekuje na akceptację"},frAlreadySent:{en:"You already invited {n}, waiting for acceptance",pl:"Już zaprosiłeś {n}, czekamy na akceptację"}});
// Friend button in the jacket (owner, 8 Nov 2026), the Steam / Facebook / Discord pattern: Add friend -> Pending (greyed,
// click offers Cancel invitation) -> Friends; when he already invited you it reads Accept invitation. The state is the
// account's (me.friendRequestsSent / friendRequests / friends), so it is remembered everywhere, and it flips on the click
// itself (optimistic), going back if the server refuses.
const lc=s=>String(s||'').toLowerCase(),hasName=(list,n)=>(list||[]).some(x=>lc(x)===lc(n));
function friendState(n){return hasName(me?.friends,n)?'friends':hasName(me?.friendRequestsSent,n)?'pending':hasName(me?.friendRequests,n)?'incoming':'none';}
const FR_SVG={clock:'<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7z"/>',
 check:'<path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>'};
function frIcon(k){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=FR_SVG[k];return s;}
function setSent(n,on){if(!me)return;const l=(me.friendRequestsSent||[]).filter(x=>lc(x)!==lc(n));if(on)l.push(n);me.friendRequestsSent=l;}
function friendButton(n,iconBtn){const slot=el('span','fr-slot');slot.dataset.frOf=n;slot._ib=iconBtn;paintFriendSlot(slot);return slot;}
function repaintFriend(n){document.querySelectorAll('.fr-slot').forEach(x=>{if(lc(x.dataset.frOf)===lc(n))paintFriendSlot(x);});}
function paintFriendSlot(slot){const n=slot.dataset.frOf,iconBtn=slot._ib,st=friendState(n);let b;
 if(st==='friends'){b=el('button','btn btn-outline icon-btn fr-state fr-friends');b.type='button';b.disabled=true;b.append(frIcon('check'),el('span','',t('frIsFriend')));b.title=t('frIsFriend');}
 else if(st==='pending'){b=el('button','btn btn-outline icon-btn fr-state fr-pending');b.type='button';b.append(frIcon('clock'),el('span','',t('frPending')));
  b.title=t('frPendingTip',{n});b.setAttribute('aria-label',t('frPendingTip',{n}));b.onclick=()=>confirmCancelFriend(n);}
 else if(st==='incoming'){b=iconBtn('btn-primary','friend',t('frAcceptInvite'),async()=>{b.disabled=true;
   try{await api('friends/accept',{username:n});me.friends=[...me.friends,n];me.friendRequests=(me.friendRequests||[]).filter(x=>lc(x)!==lc(n));toast(t('friendAdded'));}
   catch(err){toast(err.message);}repaintFriend(n);refreshMe().then(()=>repaintFriend(n)).catch(()=>{});});b.title=t('frAcceptInvite');}
 else{b=iconBtn('btn-outline icon-only','friend',t('add_friend'),async()=>{setSent(n,true);repaintFriend(n);   // Pending at once
   try{const r=await api('friends/add',{username:n});if(r.status==='friends'){setSent(n,false);me.friends=[...me.friends,n];toast(t('friendAdded'));}else toast(t('frSent',{n}));}
   catch(err){setSent(n,false);toast(err.message);}repaintFriend(n);refreshMe().then(()=>repaintFriend(n)).catch(()=>{});});b.title=t('add_friend');}
 slot.replaceChildren(b);}
function confirmCancelFriend(n){dialog({title:t('frCancelTitle',{n}),sub:t('frCancelSub'),confirm:t('frCancel'),danger:true,
 onSubmit:async()=>{await api('friends/cancel',{username:n});setSent(n,false);toast(t('frCancelled',{n}));repaintFriend(n);if(!$('#friendsOverlay')?.classList.contains('hidden'))renderFriends();refreshMe().then(()=>repaintFriend(n)).catch(()=>{});}});}
// Friends (design modal-friends): state from /api/profile/<name> (online, inGame, lastSeen); Join opens the server browser.
const ago=ts=>{const s=Math.max(0,Date.now()/1000-ts),rtf=new Intl.RelativeTimeFormat(lang,{numeric:'auto',style:'short'});
 return s<3600?rtf.format(-Math.max(1,Math.round(s/60)),'minute'):s<86400?rtf.format(-Math.round(s/3600),'hour'):rtf.format(-Math.round(s/86400),'day');};
async function renderFriends(){const list=$('#friendList');if(!me)return;
 // incoming friend requests first (the 'friend-request' mail links here): Accept, Decline, Block
 const reqs=(me.friendRequests||[]).map(n=>{const row=el('div','friend req');const av=el('span','avatar');av.setAttribute('aria-hidden','true');paintAvatar(av,{username:n});
  const who=el('div','who');who.append(el('span','n',n),el('span','s',t('frWants')));row.append(av,who);
  const act=(path,extra)=>async()=>{row.querySelectorAll('button').forEach(b=>b.disabled=true);await api('friends/'+path,{username:n,...extra}).catch(()=>{});await refreshMe();renderFriends();};
  const ok=el('button','btn btn-primary btn-small',t('frAccept'));ok.type='button';ok.onclick=act('accept');
  const no=el('button','btn btn-outline btn-small',t('frDecline'));no.type='button';no.onclick=act('decline');
  const bl=el('button','btn btn-ghost btn-small',t('frBlock'));bl.type='button';bl.onclick=act('decline',{block:true});row.append(ok,no,bl);return row;});
 // invitations I sent that wait for an answer (owner, 8 Nov): Pending + Cancel, so nobody wonders whom he already invited
 const sent=(me.friendRequestsSent||[]).map(n=>{const row=el('div','friend sent');const av=el('span','avatar');av.setAttribute('aria-hidden','true');paintAvatar(av,{username:n,avatar:'api/avatar/'+encodeURIComponent(n)});
  const who=el('div','who');const st=el('span','s fr-wait');st.append(frIcon('clock'),' ',t('frSentRow'));who.append(el('span','n',n),st);row.append(av,who);
  const c=el('button','btn btn-outline btn-small',t('frCancel'));c.type='button';c.onclick=()=>confirmCancelFriend(n);row.append(c);return row;});
 reqs.push(...sent);
 if(!me.friends.length){list.replaceChildren(...reqs,el('p','empty-state',t('noFriends')));$('#friendCount').textContent='';return;}
 const ps=await Promise.all(me.friends.map(n=>api('profile/'+encodeURIComponent(n)).catch(()=>({username:n}))));
 $('#friendCount').textContent=t('friendsOnline',{n:ps.filter(p=>p.online).length,total:ps.length});
 // Online first (in game, then launcher), then by name.
 ps.sort((a,b)=>(+!!b.inGame-+!!a.inGame)||(+!!b.online-+!!a.online)||a.username.localeCompare(b.username));
 list.replaceChildren(...ps.map(p=>{const row=el('div','friend'+(p.inGame?' game':p.online?' on':''));const av=el('span','avatar');av.setAttribute('aria-hidden','true');paintAvatar(av,p);
  const who=el('div','who');who.append(el('span','n',p.username),el('span','s',p.inGame?t('onlineInGame'):p.online?t('onlineLauncher'):p.lastSeen?t('lastSeen',{t:ago(p.lastSeen)}):t('offline')));
  row.append(av,who);
  if(p.inGame){const j=el('button','btn btn-row',t('join'));j.type='button';j.onclick=()=>{open('play');refreshServers();};row.appendChild(j);}
  const rm=el('button','btn btn-outline',t('remove'));rm.type='button';rm.setAttribute('aria-label',t('remove_x_from_friends').replace('{{f.name}}',p.username));
  rm.onclick=async()=>{rm.disabled=true;await api('friends/remove',{username:p.username}).catch(()=>{});await refreshMe();renderFriends();};row.appendChild(rm);return row;}));list.prepend(...reqs);}
$('#friendForm').onsubmit=async e=>{e.preventDefault();const f=e.target,err=$('#friendError'),name=f.username.value.trim();err.classList.add('hidden');f.classList.remove('error');if(!name)return f.username.focus();
 const fail=m=>{err.textContent=m;err.classList.remove('hidden');f.classList.add('error');};
 if(me.friends.some(x=>x.toLowerCase()===name.toLowerCase()))return fail(t('alreadyFriend'));
 if(hasName(me.friendRequestsSent,name))return fail(t('frAlreadySent',{n:name}));
 try{const r=await api('friends/add',{username:name});f.reset();await refreshMe();renderFriends();if(r?.status==='requested')toast(t('frSent',{n:name}));}catch(x){fail(x.status===404?t('noSuchPlayer'):x.status===400?t('cantAddSelf'):x.message);}};

// Settings (design settings-*.html, README section 6). Saved to the account (POST /api/settings) and handed to the game
// through iniOverrides(). Only options the original game or the browser can really apply are shown.
// Resolutions: 4:3, 5:4, 16:10, 16:9 and 21:9 up to 4K, plus the screen this launcher runs on (its real pixels).
// Up to Full HD only (owner, 14 Nov 2026: "ostatnia powinna byc 1920x1080 i juz"), smallest first, 1920x1080 last.
const MAX_RES=[1920,1080];const fitsFHD=v=>{const [w,h]=String(v||'').split('x').map(Number);return w>0&&h>0&&w<=MAX_RES[0]&&h<=MAX_RES[1];};
const RESOLUTIONS=['800x600','1024x768','1152x864','1280x720','1280x800','1280x960','1280x1024','1366x768','1440x900','1600x900','1680x1050','1920x1080'];
// Automatic resolution (owner, 4 Nov): the player's screen, at most Full HD (fitted into 1920x1080, aspect kept).
// Automatic display mode: full screen in the desktop app (original game), a window in the browser.
const autoRes=()=>{const r=Math.max(1,window.devicePixelRatio||1);let w=Math.round(window.screen.width*r),h=Math.round(window.screen.height*r);if(!(w>=640&&h>=480))return '1920x1080';
 const k=Math.min(1,1920/w,1080/h);w=Math.round(w*k/2)*2;h=Math.round(h*k/2)*2;return w+'x'+h;};
const resolveRes=v=>!v||v==='auto'||(/^\d+x\d+$/.test(v)&&!fitsFHD(v))?autoRes():v;   // an old pick above Full HD -> auto
const resolveMode=v=>!v||v==='auto'?(typeof NATIVE_SET!=='undefined'&&NATIVE_SET?'fullscreen':'window'):v;
const screenRes=()=>{const r=Math.max(1,window.devicePixelRatio||1);const w=Math.round(window.screen.width*r),h=Math.round(window.screen.height*r);return w>=640&&h>=480?w+'x'+h:'';};
// Refresh rates the original game can ask for (D3D9Drv DesiredRefreshRate); rates above the display's own (the app reports
// it) are left out. The real list of the display's modes is the Windows helper's job (OWNER-TASKS 33).
const DISPLAY_MODES=typeof DESKTOP!=='undefined'&&DESKTOP&&typeof DESKTOP.displayModes==='function'?await DESKTOP.displayModes().catch(()=>null):null;   // Windows app: aao285-run.exe --modes
// Refresh rate + frame limit of the original game (owner, 14 Nov 2026: "automatycznie wykrywalo ile hercow ma dany
// gracz ... max FPS = Hz ... zeby gracze mieli wybor zeby wrocic do ustawien z ini"). auto = the monitor's Hz (FPS: the
// refresh rate in use); ini = the launcher writes nothing; orig = the player's own values from before the launcher first
// changed them (aaIniOriginal, read from his ArmyOps.ini); game = the 2.8.5 defaults (60 Hz without forcing, 90 FPS).
const monitorHz=()=>Math.round(Number(window.aao285Desktop?.displayHz||0)||Number((DISPLAY_MODES?.current||'').split('@')[1]||0)||0);
const GAME_DEFAULTS={hz:'60',fps:'90'};
const RATE_STEPS=['60','90','100','120','144','165','240','360'];
const iniValue=(text,section,key)=>{const head=new RegExp('^\\['+section.replace(/[.\\[\]]/g,'\\$&')+'\\]\\s*$','mi'),m=head.exec(String(text||''));if(!m)return null;
 const start=m.index+m[0].length,rest=String(text).slice(start),next=rest.search(/^\[/m),body=next<0?rest:rest.slice(0,next);
 const v=new RegExp('^'+key+'\\s*=\\s*(.*?)\\s*$','mi').exec(body);return v?v[1]:null;};
const iniOriginal=()=>{try{return JSON.parse(localStorage.getItem('aaIniOriginal')||'null');}catch{return null;}};
// once, before the first forced write: what the player's own ArmyOps.ini had
function rememberIniOriginal(armyops){if(iniOriginal()||!armyops)return;
 const hz=iniValue(armyops,'D3D9Drv.D3D9RenderDevice','DesiredRefreshRate'),ov=iniValue(armyops,'D3D9Drv.D3D9RenderDevice','OverrideDesktopRefreshRate'),fps=iniValue(armyops,'Engine.LevelInfo','MaxClientFrameRate');
 const n=v=>{const x=Math.round(Number(String(v??'').replace('+','')));return x>0&&x<1000?String(x):null;};
 localStorage.setItem('aaIniOriginal',JSON.stringify({hz:n(hz),override:/^true$/i.test(String(ov||'')),fps:n(fps),at:Date.now()}));}
function refreshOpts(){const hz=monitorHz(),o=iniOriginal();
 // one fixed list for Hz and FPS (owner, 14 Nov 2026: "60 90 100 120 144 165 240 360"); a rate the screen lacks at the
 // full-screen size is lowered when written (hzForSize)
 const list=RATE_STEPS;
 return [['auto',t('hzMonitor')+(hz?' · '+hz+' Hz':'')],['ini','hzKeepIni'],...(o?.hz?[['orig',t('hzOriginal',{v:o.hz+' Hz'})]]:[]),['game',t('hzGame',{v:'60 Hz'})],...list.map(r=>[r,r+' Hz'])];}
function fpsOpts(){const o=iniOriginal();
 return [['auto','fpsMatchHz'],['ini','hzKeepIni'],...(o?.fps?[['orig',t('hzOriginal',{v:o.fps+' FPS'})]]:[]),['game',t('hzGame',{v:'90 FPS'})],
  ...RATE_STEPS.map(v=>[v,v+' FPS'])];}
// What goes into ArmyOps.ini: {hz, override} / fps, or null = leave the file alone
// A rate the screen offers at the full-screen size (Windows mode list): an unsupported one makes the full-screen switch
// fail, so it falls back to the highest rate at that size that is not above the wish (60 when nothing is known).
function hzForSize(hz,size){const modes=DISPLAY_MODES?.modes||[];const [w,h]=String(size||'').split('x').map(Number);
 if(!modes.length||!w||!h)return String(hz);const at=modes.filter(m=>m.w===w&&m.h===h).map(m=>m.hz);
 if(!at.length||at.includes(Number(hz)))return String(hz);const ok=at.filter(r=>r<=Number(hz)).sort((a,b)=>b-a)[0];return String(ok||Math.min(...at));}
function nativeHz(s){const v=String(s.refreshRate||'auto'),o=iniOriginal();
 const size=s.resolution&&s.resolution!=='auto'&&s.resolution!=='ini'?s.resolution:String(DISPLAY_MODES?.current||'').split('@')[0];
 // the ini's own rate stays, unless the monitor has no such rate at the size the game starts in (owner, 15 Nov 2026: an
 // old ini with 75 Hz, then Full HD from the launcher -> the game fell back and hid 1920x1080): then the nearest one below
 if(v==='ini'){const A=s.ini?.['ArmyOps.ini']||'',hz=Number(iniValue(A,'D3D9Drv.D3D9RenderDevice','DesiredRefreshRate'));if(!(hz>0))return null;
  const fx=iniValue(A,'WinDrv.WindowsClient','FullscreenViewportX'),fy=iniValue(A,'WinDrv.WindowsClient','FullscreenViewportY');
  const at=s.resolution&&s.resolution!=='auto'&&s.resolution!=='ini'?resolveRes(s.resolution):fx&&fy?Math.round(fx)+'x'+Math.round(fy):'';
  const fit=hzForSize(Math.round(hz),at);return fit!==String(Math.round(hz))?{hz:fit,override:true}:null;}if(v==='game')return {hz:GAME_DEFAULTS.hz,override:false};
 if(v==='orig')return o?.hz?{hz:hzForSize(o.hz,size),override:!!o.override}:null;
 if(v==='auto'){const m=monitorHz();return m>=50?{hz:hzForSize(m,size),override:true}:null;}
 return /^\d{2,3}$/.test(v)?{hz:hzForSize(v,size),override:true}:null;}
function nativeFps(s,hz){const v=String(s.nativeFps||'auto'),o=iniOriginal();
 if(v==='ini')return null;if(v==='game')return GAME_DEFAULTS.fps;if(v==='orig')return o?.fps||null;
 if(v==='auto'){const h=Number(hz?.hz)||monitorHz();return h>=50?String(h):null;}
 return /^\d{2,3}$/.test(v)?v:null;}
// Short labels (owner, 14 Nov 2026: "za duzo napisow ... po prostu rozdzielczosc ... 16:9, 16:10, 4:3"): the size and its
// aspect ratio in an aligned column, nothing else. Auto shows the size it picks.
const ASPECTS=[[4/3,'4:3'],[5/4,'5:4'],[16/10,'16:10'],[16/9,'16:9'],[21/9,'21:9']];
const aspectOf=v=>{const [w,h]=String(v).split('x').map(Number);if(!(w>0&&h>0))return '';const r=w/h;return ASPECTS.reduce((a,b)=>Math.abs(b[0]-r)<Math.abs(a[0]-r)?b:a)[1];};
const resLabel=v=>{const [w,h]=String(v).split('x');return (w+' × '+h).padEnd(12,'\u00a0')+'·\u00a0'+aspectOf(v);};   // the select uses a fixed-width face (.res-select) so the ratios line up
function resolutionOpts(){const own=screenRes();
 return [['auto','Auto · '+resLabel(autoRes())],...(own&&fitsFHD(own)&&!RESOLUTIONS.includes(own)?[[own,resLabel(own)]]:[]),...RESOLUTIONS.map(v=>[v,resLabel(v)]),['ini','from_armyops_ini']];}
const DEFAULTS={hudOpacity:1,hudAmmo:true,hudWeapon:true,hudGrenades:true,hudHealth:true,hudMedical:true,hudCompass:true,hudRadar:true,hudTimer:true,hudObjectives:true,renderer:'auto',refreshRate:'auto',nativeFps:'auto',keyBinds:{},resolution:'auto',displayMode:'auto',fpsLimit:'auto',textureQuality:'high',brightness:1,contrast:1,gamma:1,
 audioDevice:'',soundSystem:'new',soundOutput:'headphones',speakerLayout:'stereo',sampleRate:'auto',audioLatency:'balanced',masterVolume:1,effectsVolume:1,musicVolume:1,muteInBackground:true,voiceMode:'off',voiceMic:'',voiceKey:DEFAULT_PTT,
 mouseSensitivity:3,invertMouse:false,rawMouse:true,lockKeys:true,serverRefresh:'1',fpsBar:true,fpsOverlay:true,menuSkin:'original',networkSpeed:'standard',
 graphicsPreset:'balanced',renderScale:0.7,mobileSetup:false};
// Phones and tablets (owner 4 Nov): a mobile performance profile and a trimmed Settings panel; desktop is unchanged.
// - First run picks a preset from the device (deviceMemory, CPU cores, the WebGPU adapter): Battery on weak phones,
//   Balanced otherwise (60 fps only on strong devices). Quality is the player's choice.
// - Render scale: the game renders at that share of the screen (CSS px x up to 2x density, capped at 1280x720) as a
//   fullscreen mode of the screen's shape (direct3d9.mjs extraModes); the canvas is upscaled.
// - Battery / Balanced switch off decals, coronas, projectors (projected shadows) and detail textures / high-detail
//   actors. DecoLayers and WeatherEffects stay on: PAC bans turning them off (settings_policy.py).
// - The game ticks at 5 fps while the page is hidden (gpu-init-worker.mjs {kind:'background'}).
const MOBILE=isMobileDevice();document.body.classList.toggle('mobile-profile',MOBILE);
const MOBILE_KEYS=new Set(['graphicsPreset','renderScale','fpsLimit','uiLanguage','masterVolume','effectsVolume','musicVolume','touchLayoutEdit','touchLook','touchAim','touchGyro','touchGyroSens']);
const GFX_PRESETS={battery:{fpsLimit:'30',renderScale:0.6,textureQuality:'low'},balanced:{fpsLimit:'30',renderScale:0.7,textureQuality:'medium'},quality:{fpsLimit:'60',renderScale:0.85,textureQuality:'high'}};
async function deviceTier(){const mem=Number(navigator.deviceMemory||0),cores=Number(navigator.hardwareConcurrency||4);let gpu='';
 try{const a=await navigator.gpu?.requestAdapter?.();const i=a?.info||{};gpu=[i.vendor,i.architecture,i.description].filter(Boolean).join(' ');}catch{}
 const weakGpu=/mali-g(5|6[0-8]|7[0-2])|adreno[^\d]*(5|6[0-4])\d\d|powervr|swiftshader/i.test(gpu);
 const tier=(mem&&mem<4)||cores<6||weakGpu?'low':(mem>=8||(!mem&&cores>=8))&&!weakGpu?'high':'mid';return {tier,mem,cores,gpu};}
function presetSettings(name,tier){const p={...GFX_PRESETS[name]};if(name==='balanced'&&tier==='high')p.fpsLimit='60';return p;}
async function mobileFirstRun(){if(!MOBILE||localSettings().mobileSetup)return;const d=await deviceTier();const name=d.tier==='low'?'battery':'balanced';
 const s={...presetSettings(name,d.tier),graphicsPreset:name,mobileSetup:true};window.aaDeviceTier=d;
 try{if(me){await api('settings',s);await refreshMe();}else localStorage.setItem('aaSettings',JSON.stringify({...JSON.parse(localStorage.getItem('aaSettings')||'{}'),...s}));}catch(e){console.warn('mobile preset not saved',e.message);}}
// Internal resolution on phones: the screen in CSS px x min(2, devicePixelRatio) x render scale, capped at 1280x720, even numbers.
function mobileResolution(scale){const dpr=Math.min(2,window.devicePixelRatio||1),// scale is of a 2x screen: 3x phones would hit the cap at every setting
 vw=innerWidth||screen.width,vh=innerHeight||screen.height,long=Math.max(vw,vh)*dpr,short=Math.min(vw,vh)*dpr;
 const k=Math.min(1,Math.max(0.5,Number(scale)||0.7)),cap=Math.min(1,1280/(long*k),720/(short*k));
 return Math.max(640,Math.round(long*k*cap/2)*2)+'x'+Math.max(300,Math.round(short*k*cap/2)*2);}

const LAUNCHER_VERSION='0.1';
const CAN_SINK=typeof AudioContext!=='undefined'&&'setSinkId' in AudioContext.prototype;
const CAN_KB_LOCK=!!navigator.keyboard?.lock;
const fix=(d)=>v=>Number(v).toFixed(d),pct=v=>Math.round(v*100)+'%';
// Row types: select, seg (segmented buttons), range, check, info, device (sound card picker). Labels are strings.json/EXTRA keys.
// Windows app (owner, 4 Nov): games run as the original ArmyOps.exe, so Settings show only what that game reads
// (rows with web:true are browser-engine only and hidden there); the values go into its ini files (nativeSettings).
const NATIVE_SET=!!(typeof DESKTOP!=='undefined'&&DESKTOP&&DESKTOP.native);
// Sound system of the original game (owner, 12 Nov 2026; desktop/src/sound-system.js): Classic = the game's own OpenAL
// library, New = OpenAL Soft. Only in a desktop app that can swap the library (soundSwitch); XP Classic and the browser
// engine have one system each. Default New (owner: every Windows after XP gets OpenAL Soft, no fuss); Classic stays in
// Settings as the way back when the new sound makes trouble on some computer.
const SOUND_SWITCH=NATIVE_SET&&!!DESKTOP.soundSwitch;
Object.assign(EXTRA,{soundSystemLabel:{en:"Sound system",pl:"System dźwięku"},soundSystemHint:{en:"New: positions, 3D sound for headphones and muffling behind walls are computed by the game itself, the same on every sound card. Classic: the game's original sound library, for players who prefer the old sound, for example with Creative X-Fi or Audigy cards. Used at the next game start.",pl:"Nowy: pozycje dźwięków, dźwięk 3D na słuchawki i tłumienie zza ściany liczy sama gra, tak samo na każdej karcie dźwiękowej. Classic: oryginalna biblioteka dźwięku gry, dla graczy, którzy wolą stary dźwięk, na przykład z kartami Creative X-Fi lub Audigy. Działa od następnego uruchomienia gry."},soundClassic:{en:"Classic",pl:"Classic"},soundNew:{en:"New (recommended)",pl:"Nowy (zalecany)"},soundOutLabel:{en:"Sound output",pl:"Wyjście dźwięku"},soundOutHint:{en:"For the New sound system. Headphones: 3D sound made for headphones. Speakers: plain stereo.",pl:"Dla Nowego systemu dźwięku. Słuchawki: dźwięk 3D przygotowany pod słuchawki. Głośniki: zwykłe stereo."},soundPhones:{en:"Headphones",pl:"Słuchawki"},soundSpeakers:{en:"Speakers",pl:"Głośniki"}});
Object.assign(EXTRA,{kbH:{en:'Keys',pl:'Klawisze'},kbTitle:{en:'Game keys',pl:'Klawisze w grze'},kbHint:{en:'Click an action, then press a key or a mouse button. Esc cancels, Delete clears. Written into the game\'s User.ini at the next start.',pl:'Kliknij czynność, potem wciśnij klawisz albo przycisk myszy. Esc anuluje, Delete czyści. Zapisywane w User.ini gry przy następnym starcie.'},kbClick:{en:'Click and press a key',pl:'Kliknij i wciśnij klawisz'},kbReset:{en:'Game defaults',pl:'Domyślne gry'},kbNote:{en:'Keys changed in the game\'s own menu come back here after the game.',pl:'Klawisze zmienione w menu gry wrócą tu po wyjściu z gry.'},qCustom:{en:'Custom',pl:'Custom'},iniApplied:{en:'Settings taken from your ini files',pl:'Ustawienia przejęte z Twoich plików ini'},iniFindPh:{en:'Find',pl:'Szukaj'},iniReplacePh:{en:'Replace with',pl:'Zamień na'},iniReplace:{en:'Replace',pl:'Zamień'},iniReplaceAll:{en:'All',pl:'Wszystkie'},iniReplaced:{en:'Replaced',pl:'Zamieniono'},iniFindNext:{en:'Next (Enter, F3)',pl:'Następny (Enter, F3)'},iniFindPrev:{en:'Previous (Shift+Enter)',pl:'Poprzedni (Shift+Enter)'},
 refreshRateLabel:{en:'Refresh rate (Hz)',pl:'Odświeżanie (Hz)'},refreshRateHint:{en:'Monitor: the game asks for your screen\'s own refresh rate in full screen. "Keep my ArmyOps.ini" changes nothing.',pl:'Monitor: gra prosi o odświeżanie Twojego ekranu na pełnym ekranie. „Zostaw mój ArmyOps.ini” niczego nie zmienia.'},
 hzMonitor:{en:'Monitor',pl:'Monitor'},hzKeepIni:{en:'Keep my ArmyOps.ini',pl:'Zostaw mój ArmyOps.ini'},hzOriginal:{en:'Mine before the launcher ({v})',pl:'Moje sprzed launchera ({v})'},hzGame:{en:'Game default ({v})',pl:'Domyślne gry ({v})'},
 nativeFpsLabel:{en:'Frame limit (FPS)',pl:'Limit klatek (FPS)'},nativeFpsHint:{en:'Most frames the game draws online (MaxClientFrameRate). "As refresh rate" matches your Hz: 144 Hz = 144 FPS. The original game stops at 90.',pl:'Ile najwięcej klatek gra rysuje online (MaxClientFrameRate). „Jak odświeżanie” = tyle co Hz: 144 Hz = 144 FPS. Oryginalna gra zatrzymuje się na 90.'},fpsMatchHz:{en:'As refresh rate',pl:'Jak odświeżanie'},refreshAuto:{en:'Auto (as in ArmyOps.ini)',pl:'Auto (jak w ArmyOps.ini)'},
 nativeResLabel:{en:'Game resolution (ArmyOps.exe)',pl:'Rozdzielczość gry (ArmyOps.exe)'},
 nativeResHint:{en:'The original game starts in this resolution, in a window or full screen. "From ArmyOps.ini" keeps what you set in the game itself.',pl:'Oryginalna gra startuje w tej rozdzielczości, w oknie lub na pełnym ekranie. „Z ArmyOps.ini” zostawia to, co ustawisz w samej grze.'},
 nativeDisplayHint:{en:'Full screen, resolution and refresh rate are kept in ArmyOps.ini on this computer, like in the original game: what you set in the game stays. A choice here is written once at the next start.',pl:'Pełny ekran, rozdzielczość i odświeżanie są zapamiętywane w ArmyOps.ini na tym komputerze, jak w oryginalnej grze: to, co ustawisz w grze, zostaje. Wybór tutaj zapisuje się raz przy następnym starcie.'},
 nativeBrightHint:{en:'Brightness, contrast and gamma of the game (WinDrv settings of ArmyOps.ini).',pl:'Jasność, kontrast i gamma gry (ustawienia WinDrv w ArmyOps.ini).'}});
const SETTINGS_TABS=[
 {id:'video',label:'video',groups:[
  {h:'tcGraphicsH',rows:[
   {k:'graphicsPreset',mob:true,type:'seg',label:'tcPreset',hint:'tcPresetHint',opts:[['battery','tcBattery'],['balanced','tcBalanced'],['quality','tcQuality']],
    onpick:v=>{const p=presetSettings(v,window.aaDeviceTier?.tier);setField('fpsLimit',p.fpsLimit);setField('renderScale',p.renderScale);}},
   {k:'renderScale',mob:true,type:'range',label:'tcRenderScale',hint:'tcRenderScaleHint',min:.5,max:1,step:.05,fmt:pct}]},
  {h:'tcLanguageH',rows:[{k:'uiLanguage',mob:true,type:'select',raw:true,label:'tcLanguage',hint:'tcLanguageHint',opts:Object.entries(LANGS).map(([k,[n]])=>[k,n]),
    onpick:v=>$(`#language [data-lang="${v}"]`)?.click()}]},
  {h:'display',rows:[
   {k:'renderer',web:true,type:'select',label:'graphics_engine',hint:'rendererInfo',opts:[['auto','auto_renderer'],['webgpu','WebGPU'],['webgl','WebGL2']]},
   {k:'displayMode',type:'seg',label:'display_mode',hint:NATIVE_SET?'nativeDisplayHint':'fullscreen_turns_on_when_you_click_play_the_brow',opts:[['auto','modeAuto'],['window','window'],['fullscreen','fullscreen']]},   // three modes only (owner, 15 Nov 2026)
   {k:'resolution',type:'select',label:NATIVE_SET?'nativeResLabel':'render_resolution',hint:NATIVE_SET?'nativeResHint':'resolutionHint',opts:resolutionOpts()},
   ...(NATIVE_SET?[{k:'refreshRate',type:'select',label:'refreshRateLabel',hint:'refreshRateHint',opts:refreshOpts()},
    {k:'nativeFps',type:'select',label:'nativeFpsLabel',hint:'nativeFpsHint',opts:fpsOpts()}]:[]),
   {k:'fpsLimit',web:true,type:'select',label:'frame_limit',hint:'the_browser_can_t_show_more_frames_than_your_mon',opts:[['auto','match_display_default'],['30','30 FPS'],['60','60 FPS'],['90','90 FPS'],['120','120 FPS'],['144','144 FPS']]}]},
  {h:'quality',rows:[
   {k:'textureQuality',type:'seg',label:'texture_quality',hint:'low_and_medium_load_smaller_textures_which_saves',opts:[['low','low'],['medium','medium'],['high','high'],['custom','qCustom']]}]},   // Custom = the game's / pasted ini levels (owner, 15 Nov 2026)
  {h:'video',rows:[
   {k:'brightness',type:'range',label:'brightness',hint:NATIVE_SET?'nativeBrightHint':'helps_on_dark_maps_and_night_missions',min:.5,max:1.5,step:.05,fmt:fix(2)},
   {k:'contrast',type:'range',label:'contrast',hint:'how_punchy_the_in_game_image_looks',min:.5,max:1.5,step:.05,fmt:fix(2)},
   {k:'gamma',type:'range',label:'gammaLabel',hint:'only_affects_the_game_window_not_your_monitor_se',min:.5,max:2.5,step:.05,fmt:fix(2)}]}]},
 {id:'audio',label:'audio',groups:[
  {h:'device',rows:[
   // New only on Windows 10/11 (owner, 15 Nov 2026 evening: Classic is distorted there - no hardware DirectSound3D since
   // Vista); the XP launcher (no switch) keeps the original Classic library, which works there on the sound card
   ...(SOUND_SWITCH?[{k:'soundOutput',type:'seg',label:'soundOutLabel',hint:'soundOutHint',opts:[['headphones','soundPhones'],['speakers','soundSpeakers']]}]:[]),
   ...(CAN_SINK&&!NATIVE_SET?[{k:'audioDevice',type:'device',label:'sound_card',hint:'pick_the_device_the_game_plays_on_the_list_needs',chrome:true}]:[]),
   {k:'speakerLayout',web:true,type:'seg',label:'speaker_layout',hint:'4_0_and_5_1_work_when_the_card_reports_that_many',opts:[['stereo','Stereo'],['hrtf','3d_phones'],['quad','4.0'],['surround51','5.1']]},
   {k:'sampleRate',web:true,type:'select',label:'sample_rate',hint:'change_only_if_you_hear_crackling_or_sound_plays',opts:[['auto','sampleRateAuto'],['44100','44,100 Hz'],['48000','48,000 Hz']]},
   {k:'audioLatency',web:true,type:'seg',label:'audio_latency',hint:'low_reacts_faster_but_may_crackle_on_weaker_hard',opts:[['low','low'],['balanced','balanced']]}]},
  // Team voice (voice.mjs, docs/VOICE-PLAN.md): off until the player turns it on; push-to-talk V or an open mic.
  {h:'voiceGroup',rows:[
   {k:'voiceMode',type:'seg',label:'voiceLabel',hint:'voiceHint',opts:[['off','off'],['ptt','voicePtt'],['open','voiceOpen']],onpick:v=>{if(v!=='off')listMics(getField('voiceMic'));}},
   // push-to-talk key (owner, 8 Nov 2026): click, then press any key or a mouse button; Save stores it (default Ctrl)
   {k:'voiceKey',type:'key',label:'voiceKeyLabel',hint:'voiceKeyHint'},
   {k:'voiceMic',type:'select',label:'voiceMic',hint:'voiceMicHint',opts:[['','system_default']]}]},
  {h:'volume',rows:[
   {k:'masterVolume',type:'range',label:'master_volume',hint:'above_1_0_sound_is_amplified_like_in_the_old_lau',min:0,max:2,step:.1,fmt:fix(1)},
   {k:'effectsVolume',type:'range',label:'effects_and_weapons',hint:'shots_footsteps_explosions_and_radio_calls',min:0,max:1,step:.05,fmt:pct},
   {k:'musicVolume',type:'range',label:'music',hint:'music_in_menus_and_loading_screens',min:0,max:1,step:.05,fmt:pct},
   {k:'muteInBackground',web:true,type:'check',label:'mute_in_background',hint:'when_you_switch_browser_tabs_or_minimize_the_win'}]}]},
 {id:'controls',label:'controls',groups:[
  {h:'mouse',rows:[
   {k:'mouseSensitivity',type:'range',label:'mouse_sensitivity',hint:'the_mousesensitivity_value_from_user_ini',min:.5,max:10,step:.1,fmt:fix(1)},
   {k:'invertMouse',type:'check',label:'invert_y_axis',hint:'moving_the_mouse_up_looks_down'},
   {k:'rawMouse',web:true,type:'check',label:'raw_mouse_input',hint:'skips_system_mouse_acceleration_so_aim_is_more_p',chrome:true},
   {k:'lockKeys',web:true,type:'check',label:'lock_browser_shortcuts',hint:'in_fullscreen_ctrl_w_ctrl_t_and_similar_shortcut',chrome:true}]},
  // key bindings of the original game (keybinds.mjs, owner 15 Nov 2026), in the Windows app
  ...(NATIVE_SET?[{h:'kbH',rows:[{k:'keyBinds',type:'keybinds',label:'kbTitle',hint:'kbHint'}]}]:[]),
  ...(wantsTouchControls()||MOBILE?[{h:'tcTouchH',rows:[{k:'touchLayoutEdit',type:'action',label:'tcEditLayout',hint:'tcTouchRowHint',btn:'tcEditBtn',run:()=>openTouchEditor()},
   // Look / aim / gyro speed live in the touch layout (touchLayout.opts), the same values as in the HUD editor.
   {k:'touchLook',mob:true,type:'range',label:'tcLookSens',hint:'tcLookHint',min:.2,max:3,step:.05,fmt:fix(2)},
   {k:'touchAim',mob:true,type:'range',label:'tcAimSens',hint:'tcAimHint',min:.1,max:3,step:.05,fmt:fix(2)},
   {k:'touchGyro',mob:true,type:'seg',label:'tcGyro',hint:'tcGyroHint',opts:[['off','tcGyroOff'],['aim','tcGyroAim'],['always','tcGyroAlways']]},
   {k:'touchGyroSens',mob:true,type:'range',label:'tcGyroSens',hint:'tcGyroSensHint',min:.2,max:3,step:.05,fmt:fix(2)}]}]:[])]},
 {id:'game',label:'game_network',groups:[
  {h:'launcherH',rows:[
   {k:'serverRefresh',type:'select',label:'refresh_server_list',hint:'how_often_the_launcher_fetches_a_new_list_of_ser',opts:[['1','every_minute'],['2','every_2_minutes'],['5','every_5_minutes'],['manual','manual_only']]},
   {k:'fpsBar',web:true,type:'check',label:'fpsBarLabel',hint:'fpsBarHint'},{k:'fpsOverlay',web:true,type:'check',label:'fpsOverlayLabel',hint:'fpsOverlayHint'}]},
  {h:'hudH',rows:[
   // In-game menu look (owner, 7 Nov 2026): the original AA green (default) or the first dark-glass design; AAOScore.Skin
   {k:'menuSkin',type:'seg',label:'menuSkinLabel',hint:'menuSkinHint',opts:[['original','menuSkinOriginal'],['dark','menuSkinDark']]},
   {k:'hudOpacity',type:'range',label:'hudOpacityLabel',hint:'hudOpacityHint',min:.3,max:1,step:.05,fmt:pct},
   {k:'hudAmmo',type:'check',label:'hudAmmoLabel',hint:'hudShowHint'},
   {k:'hudWeapon',type:'check',label:'hudWeaponLabel',hint:'hudShowHint'},
   {k:'hudGrenades',type:'check',label:'hudGrenadesLabel',hint:'hudShowHint'},
   {k:'hudHealth',type:'check',label:'hudHealthLabel',hint:'hudShowHint'},
   {k:'hudMedical',type:'check',label:'hudMedicalLabel',hint:'hudShowHint'},
   {k:'hudCompass',type:'check',label:'hudCompassLabel',hint:'hudShowHint'},
   {k:'hudRadar',type:'check',label:'hudRadarLabel',hint:'hudShowHint'},
   {k:'hudTimer',type:'check',label:'hudTimerLabel',hint:'hudShowHint'},
   {k:'hudObjectives',type:'check',label:'hudObjectivesLabel',hint:'hudShowHint'},]},
  {h:'network',rows:[
   {k:'networkSpeed',type:'seg',label:'network_speed',hint:'high_sends_more_updates_per_second_pick_it_on_a_',opts:[['standard','Standard'],['high','high']],note:v=>'ConfiguredInternetSpeed='+(v==='high'?32768:20000)}]}]},
 {id:'ini',label:'ini_files'},{id:'files',label:'game_files'}];
const ROW_BY_KEY={};const KB_UI={};
function i18nEl(tag,cls,key){const e=el(tag,cls,t(key));e.dataset.i18n=key;return e;}
function buildSettings(){const nav=$('#settingsNav'),panels=$('#settingsPanels');
 // Phones: only the rows in MOBILE_KEYS (and the tabs that keep any); rows marked mob exist only there.
 const showRow=r=>!(NATIVE_SET&&r.web)&&(MOBILE?MOBILE_KEYS.has(r.k):!r.mob);
 for(const tab of SETTINGS_TABS){if(MOBILE&&!(tab.groups||[]).some(g=>g.rows.some(showRow)))continue;
  const b=i18nEl('button','btn',tab.label);b.type='button';b.setAttribute('role','tab');b.dataset.tab=tab.id;b.onclick=()=>showSettingsTab(tab.id);nav.appendChild(b);
  if(!tab.groups)continue;const panel=el('div','settings-panel hidden');panel.id='setPanel-'+tab.id;panel.setAttribute('role','tabpanel');
  for(const g of tab.groups){const rows=g.rows.filter(showRow);if(!rows.length)continue;panel.appendChild(i18nEl('h3','set-h',g.h));const box=el('div','set-group');
   for(const r of rows){ROW_BY_KEY[r.k]=r;const row=el('div','srow-set');row.dataset.key=r.k;const text=el('div','set-text'),title=el('div','set-title');
    const lab=i18nEl(r.type==='select'||r.type==='range'||r.type==='device'?'label':'span','set-label',r.label);if(lab.tagName==='LABEL')lab.htmlFor=r.k;title.appendChild(lab);
    if(r.chrome)title.appendChild(i18nEl('span','tag tag-chrome','chrome_and_edge'));text.append(title,i18nEl('span','set-hint',r.hint));
    const c=el('div','set-control');
    if(r.type==='select'||r.type==='device'){const s=el('select','input'+(r.k==='resolution'?' res-select':''));s.id=r.k;for(const [v,l] of r.opts||[['','system_default']]){const o=r.raw?el('option','',l):i18nEl('option','',l);o.value=v;s.appendChild(o);}if(r.onpick)s.onchange=()=>r.onpick(s.value);c.appendChild(s);
     if(r.type==='device'){const sub=el('div','set-sub');const det=el('span','mono');det.id='audioDetected';const test=i18nEl('button','btn btn-outline','test_sound');test.type='button';test.id='audioTest';
      const allow=i18nEl('button','btn btn-outline hidden','showDevices');allow.type='button';allow.id='audioAllow';sub.append(det,allow,test);c.appendChild(sub);}}
    else if(r.type==='seg'){const s=el('div','seg seg-wide');s.id=r.k;s.setAttribute('role','group');s.setAttribute('aria-label',t(r.label));
     for(const [v,l] of r.opts){const o=i18nEl('button','btn',l);o.type='button';o.dataset.v=v;o.setAttribute('aria-pressed','false');o.onclick=()=>{setField(r.k,v);r.onpick?.(v);};s.appendChild(o);}c.appendChild(s);
     if(r.note){const n=el('p','set-note');n.id=r.k+'Note';c.appendChild(n);}}
    else if(r.type==='range'){const w=el('div','range'),i=el('input');i.type='range';i.id=r.k;i.min=r.min;i.max=r.max;i.step=r.step;const v=el('span','mono');v.id=r.k+'Value';i.oninput=()=>{v.textContent=r.fmt(i.value);};w.append(i,v);c.appendChild(w);}
    else if(r.type==='check'){const l=el('label','check'),i=el('input'),s=el('span');i.type='checkbox';i.id=r.k;i.setAttribute('aria-label',t(r.label));i.onchange=()=>{s.textContent=t(i.checked?'on':'off');};l.append(i,s);c.appendChild(l);}
    else if(r.type==='info'){const v=el('span','set-value');v.id=r.k;c.appendChild(v);}
    else if(r.type==='action'){const b=i18nEl('button','btn btn-outline',r.btn);b.type='button';b.id=r.k;b.onclick=r.run;c.appendChild(b);}
    else if(r.type==='keybinds'){const d=el('div','kb-box');d.id=r.k;d.dataset.v='{}';c.appendChild(d);row.classList.add('kb-row-set');
     KB_UI[r.k]=renderKeybinds(d,{t,lang:()=>lang,getUserIni:()=>iniDraft['User.ini']||localSettings().ini?.['User.ini']||'',get:()=>JSON.parse(d.dataset.v||'{}'),set:o=>{d.dataset.v=JSON.stringify(o);}});}
    else if(r.type==='key'){const b=el('button','btn btn-outline keycap');b.type='button';b.id=r.k;b.onclick=()=>captureKey(r.k);c.appendChild(b);const n=el('p','set-note');n.id=r.k+'Note';c.appendChild(n);}
    row.append(text,c);box.appendChild(row);}
   panel.appendChild(box);}
  panels.insertBefore(panel,$('#setPanel-ini'));}
 if((CAN_SINK&&!NATIVE_SET)&&$('#audioDevice')){$('#audioDevice').onchange=()=>probeAudioDevice();$('#audioTest').onclick=testSound;$('#audioAllow').onclick=allowDeviceList;}}
function getField(k){const e=$('#'+k),r=ROW_BY_KEY[k];if(!e)return localSettings()[k]??DEFAULTS[k];/* rows hidden here (Windows app) keep their value */if(r.type==='seg')return e.querySelector('[aria-pressed="true"]')?.dataset.v??DEFAULTS[k];
 if(r.type==='key')return keyOr(e.dataset.v);
 if(r.type==='keybinds'){try{return JSON.parse(e.dataset.v||'{}');}catch{return {};}}
 if(r.type==='check')return e.checked;if(r.type==='range')return Number(e.value);return e.value;}
// Key capture: the button waits for the next key or mouse button (not the left one: it fires); Esc cancels. What the
// original game also does with that key is shown under it (the account's User.ini, else the 2.8.5 defaults).
let keyCapture=null;
function showKey(k,v){const e=$('#'+k);if(!e)return;v=keyOr(v);e.dataset.v=v;e.textContent=keyLabel(v);e.classList.remove('wait');
 const act=gameBinding(v,localSettings().ini?.['User.ini']);$('#'+k+'Note').textContent=act?t('voiceKeyAlso',{key:keyLabel(v),action:act}):'';}
function captureKey(k){const e=$('#'+k);if(!e)return;keyCapture?.();e.classList.add('wait');e.textContent=t('voiceKeyPress');
 const done=v=>{document.removeEventListener('keydown',kd,true);document.removeEventListener('mousedown',md,true);document.removeEventListener('contextmenu',cm,true);keyCapture=null;showKey(k,v??e.dataset.v);};
 const kd=ev=>{ev.preventDefault();ev.stopPropagation();if(ev.code==='Escape')return done();const v=fromKeyEvent(ev);if(v)done(v);};
 const md=ev=>{const v=fromMouseEvent(ev);if(!v)return;ev.preventDefault();ev.stopPropagation();done(v);};
 const cm=ev=>ev.preventDefault();
 setTimeout(()=>{if(!e.classList.contains('wait'))return;document.addEventListener('keydown',kd,true);document.addEventListener('mousedown',md,true);document.addEventListener('contextmenu',cm,true);keyCapture=()=>done();},0);}
function setField(k,v){const e=$('#'+k),r=ROW_BY_KEY[k];if(!e||!r)return;
 if(r.type==='key')return showKey(k,v);
 if(r.type==='keybinds'){e.dataset.v=JSON.stringify(v&&typeof v==='object'?v:{});KB_UI[k]?.paint();return;}
 if(r.type==='seg'){const btns=[...e.querySelectorAll('button')];if(!btns.some(b=>b.dataset.v===v&&!b.disabled))v=DEFAULTS[k];btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));if(r.note)$('#'+k+'Note').textContent=r.note(v);}
 else if(r.type==='check'){e.checked=!!v;e.onchange();}
 else if(r.type==='range'){e.value=v;e.oninput();}
 else if(r.type==='select'||r.type==='device'){if(![...e.options].some(o=>o.value===String(v)))v=r.type==='device'?'':DEFAULTS[k];e.value=String(v);}}
const FIELD_KEYS=Object.keys(DEFAULTS);
let settingsTab='video';
function showSettingsTab(id){settingsTab=id;$$('#settingsNav [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===id)));
 $$('#settingsPanels .settings-panel').forEach(p=>p.classList.toggle('hidden',p.id!=='setPanel-'+id));if(id==='files')renderGameFiles();}

let iniDraft={},iniTab='ArmyOps.ini';
function localSettings(){return {...DEFAULTS,...(me?.settings||JSON.parse(localStorage.getItem('aaSettings')||'{}'))};}
async function loadSettingsForm(){if(MOBILE&&!viewAs&&!localSettings().mobileSetup)await mobileFirstRun();if(MOBILE&&!window.aaDeviceTier)window.aaDeviceTier=await deviceTier();const s=viewAs?{...DEFAULTS,...(viewAs.settings||{})}:localSettings();$('#settingsOverlay')?.classList.toggle('view-as',!!viewAs);for(const k of FIELD_KEYS)setField(k,s[k]);iniDraft={...(s.ini||{})};iniTab=null;showIni('ArmyOps.ini');$('#settingsError').textContent='';
 // (owner, 15 Nov 2026 evening: "ustawilem 240 Hz i 240 FPS ... przywraca mi 60 Hz i 120"): the fields were read back
 // from the ini here whenever its hash changed - and the game rewrites ArmyOps.ini after every start, so each opening
 // turned Hz / FPS / resolution into "Custom" (the game's 60 Hz / 120 FPS). Only a paste / import / edit (Save) reads them.
 paintCustomLabels();markSettingsClean();
 $('#iniSyncNote').textContent=t('iniSync',{name:viewAs?.username||me?.username||''});$('#iniSyncState').textContent=me?t('iniSaved'):'';
 if(MOBILE){const o=normalizeLayout(savedTouchLayout()).opts;setField('touchLook',o.look);setField('touchAim',o.aim);setField('touchGyro',o.gyro);setField('touchGyroSens',o.gyroSens);setField('uiLanguage',lang);
  if(!$('#settingsNav [data-tab="'+settingsTab+'"]'))settingsTab='video';}
 showSettingsTab(settingsTab);
 if($('#voiceMic'))listMics(s.voiceMic,false);
 if(MOBILE&&!$('#audioDevice'))return;// phones: no sound card rows
 if((CAN_SINK&&!NATIVE_SET)){await listAudioDevices(s.audioDevice);probeAudioDevice();}else probeAudioDevice();}
// Microphones for team voice: names need the one-time mic permission; asked only when the player turns voice on.
async function listMics(want,ask=true){const sel=$('#voiceMic');if(!sel||MOBILE&&!$('#voiceMode'))return;let devs=await listMicrophones();
 if(ask&&!devs.some(d=>d.label)&&navigator.mediaDevices?.getUserMedia){try{const st=await navigator.mediaDevices.getUserMedia({audio:true});st.getTracks().forEach(x=>x.stop());devs=await listMicrophones();}catch{}}
 sel.replaceChildren(Object.assign(i18nEl('option','','system_default'),{value:''}));for(const d of devs.filter(d=>d.label))sel.appendChild(Object.assign(el('option','',d.label),{value:d.deviceId}));
 setField('voiceMic',want??sel.value);}
function showIni(name){if(iniTab)iniDraft[iniTab]=$('#iniText').value;iniTab=name;$('#iniText').value=iniDraft[name]||'';$('#iniLabel').textContent=t('iniContents',{f:name});
 $$('.ini-tabs [data-ini]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ini===name)));}
$$('.ini-tabs [data-ini]').forEach(b=>b.onclick=()=>showIni(b.dataset.ini));
$('#iniImport').onclick=()=>$('#iniFile').click();
$('#iniFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)setIniText(await f.text());};
$('#iniExport').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#iniText').value],{type:'text/plain'}));a.download=iniTab;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('#iniDefault').onclick=async()=>{const r=await fetch(iniTab==='ArmyOps.ini'?'/Default.ini':'/User.ini');if(r.ok)setIniText(await r.text());else $('#settingsError').textContent=t('iniMissing',{f:iniTab});};
$('#iniClear').onclick=()=>setIniText('');
// ini editor (owner, 14 Nov 2026: "zeby wszystkie skroty dzialaly ... ctrl f ctrl z ctrl c v"): the buttons put their text in
// through the editing commands, so Ctrl+Z / Ctrl+Y can take it back; Ctrl+F finds (Enter or F3 next, Shift+Enter or
// Shift+F3 previous), Ctrl+H replaces, Esc closes the bar, Ctrl+S saves. Copy, cut, paste and select all are the
// textarea's own (the app's Edit menu carries them).
function setIniText(text){const ta=$('#iniText');ta.focus();ta.select();
 const ok=text?document.execCommand('insertText',false,text):document.execCommand('delete');if(!ok)ta.value=text;}
{const ta=$('#iniText');const bar=el('div','ini-find hidden');
 const q=el('input','input ini-find-q');q.type='text';q.placeholder=t('iniFindPh');q.setAttribute('aria-label',t('iniFindPh'));
 const r=el('input','input ini-find-r hidden');r.type='text';r.placeholder=t('iniReplacePh');r.setAttribute('aria-label',t('iniReplacePh'));
 const n=el('span','ini-find-n');const b=(txt,title,fn,cls='')=>{const x=el('button','btn btn-outline btn-xs '+cls,txt);x.type='button';x.title=title;x.onclick=fn;return x;};
 const hits=()=>{const s=q.value.toLowerCase();if(!s)return [];const v=ta.value.toLowerCase(),out=[];let i=0;while((i=v.indexOf(s,i))>=0){out.push(i);i+=s.length;}return out;};
 const show=(p,k,all)=>{ta.setSelectionRange(p,p+q.value.length);const lh=parseFloat(getComputedStyle(ta).lineHeight)||20;
  ta.scrollTop=Math.max(0,(ta.value.slice(0,p).split('\n').length-1)*lh-ta.clientHeight/2);n.textContent=(k+1)+'/'+all;cur=k;paint();};
 const go=dir=>{const h=hits();if(!h.length){n.textContent=q.value?'0/0':'';cur=-1;paint();return;}
  const at=dir>0?ta.selectionEnd:ta.selectionStart;let k=dir>0?h.findIndex(p=>p>=at):h.reduce((m,p,i)=>p<at?i:m,-1);
  if(k<0)k=dir>0?0:h.length-1;show(h[k],k,h.length);};
 const replaceOne=()=>{const sel=ta.value.slice(ta.selectionStart,ta.selectionEnd);
  if(q.value&&sel.toLowerCase()===q.value.toLowerCase()){ta.focus();document.execCommand('insertText',false,r.value)||(ta.setRangeText(r.value,ta.selectionStart,ta.selectionEnd,'end'));r.focus();}go(1);};
 const replaceAll=()=>{if(!q.value)return;const re=new RegExp(q.value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');const out=ta.value.replace(re,()=>r.value);
  if(out!==ta.value){setIniText(out);n.textContent=t('iniReplaced');}};
 const repBtn=b(t('iniReplace'),t('iniReplace'),replaceOne,'ini-rep hidden'),allBtn=b(t('iniReplaceAll'),t('iniReplaceAll'),replaceAll,'ini-rep hidden');
 const open=withReplace=>{bar.classList.remove('hidden');for(const x of [r,repBtn,allBtn])x.classList.toggle('hidden',!withReplace);
  const sel=ta.value.slice(ta.selectionStart,ta.selectionEnd);if(sel&&!sel.includes('\n'))q.value=sel;q.focus();q.select();n.textContent='';cur=-1;paint();};
 const close=()=>{bar.classList.add('hidden');cur=-1;paint();ta.focus();};
 bar.append(q,n,b('↑',t('iniFindPrev'),()=>go(-1)),b('↓',t('iniFindNext'),()=>go(1)),r,repBtn,allBtn,b('✕',t('close'),close));ta.before(bar);
 // every hit is marked on a layer under the (then transparent) textarea, the current one stronger; the layer copies the
 // textarea's font, padding and scroll so the marks sit exactly under the words
 const wrap=el('div','ini-hl-wrap');ta.before(wrap);const hl=el('div','ini-hl');hl.setAttribute('aria-hidden','true');wrap.append(hl,ta);let cur=-1;
 const escH=v=>v.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 function paint(){if(bar.classList.contains('hidden')||!q.value){hl.textContent='';wrap.classList.remove('on');return;}
  const cs=getComputedStyle(ta);for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','tabSize','paddingTop','paddingLeft','paddingBottom','borderTopWidth','borderLeftWidth','borderRightWidth','borderBottomWidth'])hl.style[k]=cs[k];
  hl.style.paddingRight=(parseFloat(cs.paddingRight)+Math.max(0,ta.offsetWidth-ta.clientWidth-parseFloat(cs.borderLeftWidth)-parseFloat(cs.borderRightWidth)))+'px';
  const h=hits(),len=q.value.length,v=ta.value;let out='',last=0;
  h.forEach((p,i)=>{out+=escH(v.slice(last,p))+'<mark'+(i===cur?' class="cur"':'')+'>'+escH(v.slice(p,p+len))+'</mark>';last=p+len;});
  hl.innerHTML=out+escH(v.slice(last))+'\n ';wrap.classList.add('on');hl.scrollTop=ta.scrollTop;hl.scrollLeft=ta.scrollLeft;}
 ta.addEventListener('scroll',()=>{hl.scrollTop=ta.scrollTop;hl.scrollLeft=ta.scrollLeft;});ta.addEventListener('input',paint);
 new ResizeObserver(()=>paint()).observe(ta);
 q.addEventListener('input',()=>{const h=hits();if(h.length){const at=ta.selectionStart;let k=h.findIndex(p=>p>=at);if(k<0)k=0;show(h[k],k,h.length);}else{cur=-1;n.textContent=q.value?'0/0':'';paint();}});
 const keys=e=>{const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(c&&k==='f'){e.preventDefault();open(false);return;}if(c&&k==='h'){e.preventDefault();open(true);return;}
  if(c&&k==='s'){e.preventDefault();$('#settingsSave').click();return;}
  if(e.key==='F3'){e.preventDefault();if(bar.classList.contains('hidden'))open(false);else go(e.shiftKey?-1:1);return;}
  if(e.key==='Escape'&&!bar.classList.contains('hidden')){e.preventDefault();e.stopPropagation();close();}};
 ta.addEventListener('keydown',keys);bar.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target===q){e.preventDefault();go(e.shiftKey?-1:1);return;}
  if(e.key==='Enter'&&e.target===r){e.preventDefault();replaceOne();return;}keys(e);});}
$('#settingsReset').onclick=()=>{if(viewAs)return toast(t('vaReadOnly'));for(const k of FIELD_KEYS)setField(k,DEFAULTS[k]);iniDraft={};$('#iniText').value='';};
let iniSetQuality=false;   // the texture level came from a pasted ini in this save: no global switch
// which ini the fields were last taken from (settings.iniSeen): a new one is read once more when Settings opens
const iniHash=f=>{let h=5381;const x=String(f?.['ArmyOps.ini']||'')+'\u0000'+String(f?.['User.ini']||'');for(let i=0;i<x.length;i++)h=((h*33)^x.charCodeAt(i))>>>0;return h.toString(36);};
// "Keep my ArmyOps.ini" shows what the file holds: Custom · 1280 × 1024 · 5:4, Custom · 144 Hz, Custom · 125 FPS
function paintCustomLabels(){const A=iniDraft['ArmyOps.ini']||'';const W='WinDrv.WindowsClient';
 const set=(id,txt)=>{const o=$('#'+id)?.querySelector('option[value="ini"]');if(o)o.textContent=txt;};
 const fx=iniValue(A,W,'FullscreenViewportX'),fy=iniValue(A,W,'FullscreenViewportY');
 set('resolution','Custom'+(fx&&fy?' · '+resLabel(Math.round(fx)+'x'+Math.round(fy)):' · ArmyOps.ini'));
 const hz=iniValue(A,'D3D9Drv.D3D9RenderDevice','DesiredRefreshRate');set('refreshRate','Custom'+(hz?' · '+Math.round(Number(hz))+' Hz':' · ArmyOps.ini'));
 const fps=iniValue(A,'Engine.LevelInfo','MaxClientFrameRate');set('nativeFps','Custom'+(fps?' · '+Math.round(Number(String(fps).replace('+','')))+' FPS':' · ArmyOps.ini'));}
$('#settingsSave').onclick=async()=>{if(viewAs)return toast(t('vaReadOnly'));iniDraft[iniTab]=$('#iniText').value;iniSetQuality=false;
 // a pasted / imported / edited ini wins: the fields follow the files before they are read (settingsFromPastedIni)
 {const was=(me?.settings||JSON.parse(localStorage.getItem('aaSettings')||'{}')).ini||{};
  // compared without line endings and outer spaces: the text box gives LF back for the game's CRLF file (owner, 15 Nov
  // 2026: many changes at once + Save brought 60 Hz / 120 FPS back from the unchanged ini)
  const same=(a,b)=>String(a||'').replace(/\r\n?/g,'\n').trim()===String(b||'').replace(/\r\n?/g,'\n').trim();
  const changed=['ArmyOps.ini','User.ini'].filter(f=>(iniDraft[f]||'').trim()&&!same(iniDraft[f],was[f]));
  if(changed.length){const d=settingsFromPastedIni(changed.includes('ArmyOps.ini')?iniDraft['ArmyOps.ini']:'',changed.includes('User.ini')?iniDraft['User.ini']:'');
   for(const [k,v] of Object.entries(d))if(FIELD_KEYS.includes(k))setField(k,v);iniSetQuality='textureQuality' in d;if(Object.keys(d).length)toast(t('iniApplied'));}}
 paintCustomLabels();const s={};for(const k of FIELD_KEYS)s[k]=getField(k);s.ini=Object.fromEntries(Object.entries(iniDraft).filter(([,v])=>v.trim()));s.iniSeen=iniHash(iniDraft);
 // Phones: the preset sets the texture level (its row is hidden there); look / aim / gyro go into the touch layout.
 if(MOBILE){const l=normalizeLayout(savedTouchLayout());
  const o={look:getField('touchLook'),aim:getField('touchAim'),gyro:getField('touchGyro'),gyroSens:getField('touchGyroSens')};
  if(Object.keys(o).some(k=>o[k]!==l.opts[k])){Object.assign(l.opts,o);saveTouchLayout(l,true);touchUI?.setLayout(l);}}
 {const was=me?.settings||JSON.parse(localStorage.getItem('aaSettings')||'{}');if(['displayMode','resolution','refreshRate'].some(k=>(s[k]??'auto')!==(was[k]??'auto')))localStorage.setItem('aaNativeDisplay','1');
  if(!iniSetQuality&&(s.textureQuality??'high')!==(was.textureQuality??'high'))localStorage.setItem('aaNativeQuality','1');}
 try{if(me){await api('settings',s);await refreshMe();}else localStorage.setItem('aaSettings',JSON.stringify(s));markSettingsClean();applyLiveSettings();voiceUI?.settingsChanged();closeAll();}catch(err){$('#settingsError').textContent=err.message;}};
// "Not saved" next to Save (owner, 15 Nov 2026: "musi byc jakas informacja, ze ... zmiana nie jest zapisana")
let settingsSnap='';
function settingsNow(){const o={};for(const k of FIELD_KEYS)o[k]=getField(k);const d={...iniDraft};if(iniTab)d[iniTab]=$('#iniText')?.value||'';
 for(const f of Object.keys(d))d[f]=String(d[f]||'').replace(/\r\n?/g,'\n').trim();o.ini=d;return JSON.stringify(o);}
function markSettingsClean(){settingsSnap=settingsNow();$('#settingsDirty')?.classList.add('hidden');}
function checkSettingsDirty(){if(!settingsSnap)return;$('#settingsDirty')?.classList.toggle('hidden',settingsNow()===settingsSnap);}
{let tm=0;const later=()=>{clearTimeout(tm);tm=setTimeout(checkSettingsDirty,60);};for(const ev of ['input','change','click','keyup'])$('#settingsOverlay')?.addEventListener(ev,later,true);}

// Sound card (owner request, README section 6): AudioContext.setSinkId in Chrome and Edge. Device names need a one-time
// permission; the speaker layout offers only as many channels as the chosen device reports (destination.maxChannelCount).
let audioProbe=null;
async function listAudioDevices(want){const sel=$('#audioDevice');let devs=[];try{devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default');}catch{}
 const named=devs.filter(d=>d.label);sel.replaceChildren(Object.assign(i18nEl('option','','system_default'),{value:''}));
 for(const d of named)sel.appendChild(Object.assign(el('option','',d.label),{value:d.deviceId}));
 $('#audioAllow').classList.toggle('hidden',named.length>0||!navigator.mediaDevices);setField('audioDevice',want??sel.value);}
async function allowDeviceList(){try{if(navigator.mediaDevices.selectAudioOutput){const d=await navigator.mediaDevices.selectAudioOutput();await listAudioDevices(d.deviceId);}
 else{const st=await navigator.mediaDevices.getUserMedia({audio:true});st.getTracks().forEach(x=>x.stop());await listAudioDevices(getField('audioDevice'));}probeAudioDevice();}catch{}}
function audioOptions(){const rate=getField('sampleRate');return {latencyHint:getField('audioLatency')==='low'?'interactive':'balanced',...(rate!=='auto'?{sampleRate:Number(rate)}:{})};}
async function openAudio(){const ctx=new AudioContext(audioOptions());const id=(CAN_SINK&&!NATIVE_SET)?getField('audioDevice'):'';if(id)await ctx.setSinkId(id);return ctx;}
async function probeAudioDevice(){let ch=2,rate=0;try{audioProbe?.close();audioProbe=await openAudio();ch=audioProbe.destination.maxChannelCount||2;rate=audioProbe.sampleRate;}catch{}
 audioInfo={channels:ch,rate};if($('#audioDetected'))$('#audioDetected').textContent=rate?t('detectedAudio',{c:ch,r:nf(rate)}):'';
 const seg=$('#speakerLayout');if(seg)for(const b of seg.querySelectorAll('button'))b.disabled=(b.dataset.v==='quad'&&ch<4)||(b.dataset.v==='surround51'&&ch<6);
 setField('speakerLayout',getField('speakerLayout'));
 const autoOpt=$('#sampleRate option[value="auto"]');if(autoOpt&&rate)autoOpt.textContent=t('sampleRateAutoN',{r:nf(rate)});}
let audioInfo={channels:0,rate:0};
async function testSound(){try{const ctx=await openAudio();const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=660;g.gain.value=0.15*getField('masterVolume')*getField('effectsVolume');
 o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.35);o.onended=()=>ctx.close();}catch(err){$('#settingsError').textContent=err.message;}}

// Game files tab: real status of this browser and the account server.
let gpuName='';
(async()=>{try{const gl=document.createElement('canvas').getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');gpuName=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';}catch{}
 // "ANGLE (Vendor, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)" -> "Apple M2 Pro"
 const m=/^ANGLE \((?:[^,]*), (.*?)(?:, [^,]*)?\)$/.exec(gpuName);if(m)gpuName=m[1].replace(/^ANGLE \w+ Renderer: /,'').replace(/ Direct3D.*$/,'').replace(/ \(0x[0-9A-Fa-f]+\)/,'');
 if(!gpuName&&navigator.gpu)try{const a=await navigator.gpu.requestAdapter();gpuName=a?.info?.description||a?.info?.vendor||'';}catch{}})();
function browserName(){const b=navigator.userAgentData?.brands?.find(x=>!/Not.?A.?Brand|Chromium/i.test(x.brand))||navigator.userAgentData?.brands?.find(x=>/Chromium/.test(x.brand));
 if(b)return b.brand.replace('Google ','')+' '+b.version;const m=/(Firefox|Version)\/(\d+)/.exec(navigator.userAgent);return m?(m[1]==='Version'?'Safari':m[1])+' '+m[2]:navigator.userAgent.slice(0,40);}
async function diagnostics(){const t0=performance.now();let server=false;try{await fetch('/api/servers',{cache:'no-store'});server=true;}catch{}const ping=Math.round(performance.now()-t0);
 const est=await navigator.storage?.estimate?.().catch(()=>null);const persisted=await navigator.storage?.persisted?.().catch(()=>false);
 return {launcher:LAUNCHER_VERSION,browser:browserName(),userAgent:navigator.userAgent,gpu:gpuName,renderer:window.aaRenderer||(navigator.gpu&&autoRenderer(localSettings().renderer)!=='webgl'?'WebGPU (auto)':'WebGL2'),webgpu:!!navigator.gpu,crossOriginIsolated,
  audio:audioInfo,setSinkId:CAN_SINK,keyboardLock:CAN_KB_LOCK,server,ping,lastStartBytes:Number(localStorage.getItem('aaLoadBytes'))||0,
  storageUsed:est?.usage??null,storageQuota:est?.quota??null,persisted:!!persisted,display:window.screen.width+'x'+window.screen.height+'@'+devicePixelRatio};}
let lastDiag=null;
// Bug reports (bugs.mjs): everything the player sees in "Show what is sent" before sending. The last game log lines come
// from the worker's LOG messages (and page errors); the screenshot is the game's next frame, read in the worker.
const recentLog=[];let lastFps=0,snapWait=null;
window.addEventListener('error',e=>{recentLog.push('[page] '+String(e.message||'').slice(0,200));if(recentLog.length>120)recentLog.shift();});
// Renderer for the game (bug #1, 4 Nov: Linux AppImage at 10-12 fps with the CPU at 100% on WebGPU while the GPU's
// own WebGL driver was there): Auto picks WebGL2 on Linux, where Chromium keeps WebGPU behind an "unsafe" flag and it
// may run on the CPU; WebGPU stays one click away in Settings > Video. Elsewhere Auto is WebGPU when it is on the GPU.
const autoRenderer=r=>r&&r!=='auto'?r:(/Linux/.test(navigator.userAgent)&&!/Android/.test(navigator.userAgent)?'webgl':'auto');
function osName(){const p=navigator.userAgentData?.platform||'';if(p)return p;const u=navigator.userAgent;
 return /Windows NT 10/.test(u)?'Windows 10/11':/Windows/.test(u)?'Windows':/Mac OS X/.test(u)?(/iPhone|iPad/.test(u)?'iOS':'macOS'):/Android/.test(u)?'Android':/CrOS/.test(u)?'ChromeOS':/Linux/.test(u)?'Linux':'';}
async function bugDiagnostics(){const d=await diagnostics();const srv=running?(selectedTarget||servers.find(x=>x.id===selectedServer)):null;
 return {launcher:d.launcher,game:'2.8.5',browser:d.browser,os:osName(),userAgent:d.userAgent,language:lang,gpu:d.gpu,renderer:d.renderer,webgpu:d.webgpu,
  fps:gameRunning?lastFps:null,inGame:gameRunning,server:srv?.name||null,serverAddress:srv?.address||null,map:srv?.map||(running?new URLSearchParams(location.search).get('map'):null)||null,
  display:d.display,viewport:innerWidth+'x'+innerHeight,memory:navigator.deviceMemory?navigator.deviceMemory+' GB':null,cores:navigator.hardwareConcurrency||null,
  crossOriginIsolated:d.crossOriginIsolated,storageUsed:d.storageUsed,ping:d.ping,audio:d.audio?.rate?{rate:d.audio.rate,channels:d.audio.channels}:null,
  url:location.pathname+location.hash,time:new Date().toISOString(),log:recentLog.slice(-40)};}
const canSnapshot=()=>!!worker&&gameRunning;
function gameSnapshot(){if(!canSnapshot())return Promise.resolve(null);return new Promise(r=>{const done=b=>{clearTimeout(tm);snapWait=null;r(b);};const tm=setTimeout(()=>done(null),3000);snapWait=done;send({kind:'snapshot'});});}
async function renderGameFiles(){const d=lastDiag=await diagnostics();const box=$('#statusTiles');
 const tile=(label,v,s,ok)=>{const x=el('div','tile');x.append(i18nEl('span','label',label),el('span','v',v),el('span','s'+(ok?' ok':''),s||''));return x;};
 const devLabel=(CAN_SINK&&!NATIVE_SET)&&getField('audioDevice')?$('#audioDevice')?.selectedOptions[0]?.textContent:t('system_default');
 const allFeatures=CAN_SINK&&CAN_KB_LOCK;
 box.replaceChildren(
  tile('game',"America's Army 2.8.5",d.lastStartBytes?t('lastStart',{n:mb(d.lastStartBytes)}):t('filesOnDemand'),!!d.lastStartBytes),
  tile('account_server',t(d.server?'online':'offline'),d.server?d.ping+' ms':'',d.server),
  tile('launcher_version',LAUNCHER_VERSION,''),
  tile('graphics_engine',d.renderer,d.gpu),
  tile('audio',devLabel,d.audio.rate?t('channelsRate',{c:d.audio.channels,r:nf(d.audio.rate)}):''),
  tile('browser',d.browser,t(allFeatures?'all_features_available':'someFeaturesChrome'),allFeatures));
 if(d.storageQuota){const p=Math.max(1,Math.round(100*d.storageUsed/d.storageQuota));$('#storageBar').style.width=p+'%';$('#storageText').textContent=t('storageOf',{u:mb(d.storageUsed)+' MB',q:nf(d.storageQuota/1073741824,1)+' GB'});}
 const ps=$('#persistStorage');ps.checked=d.persisted;ps.disabled=d.persisted||!navigator.storage?.persist;$('#persistState').textContent=t(d.persisted?'on':'off');}
$('#persistStorage').onchange=async e=>{const ok=await navigator.storage.persist().catch(()=>false);e.target.checked=ok;e.target.disabled=ok;$('#persistState').textContent=t(ok?'on':'off');};
$('#deleteFiles').onclick=async()=>{try{for(const k of await caches.keys())await caches.delete(k);}catch{}
 try{const root=await navigator.storage.getDirectory();for await (const name of root.keys())await root.removeEntry(name,{recursive:true});}catch{}
 localStorage.removeItem('aaLoadBytes');$('#deleteFiles').textContent=t('deleted');setTimeout(()=>{$('#deleteFiles').textContent=t('delete_game_files');},2500);renderGameFiles();};
$('#copyDiag').onclick=async()=>{const d=lastDiag||await diagnostics();try{await navigator.clipboard.writeText(JSON.stringify(d,null,1));$('#copyDiag').textContent=t('copied');}catch{$('#copyDiag').textContent=t('copyFailed');}
 setTimeout(()=>{$('#copyDiag').textContent=t('copy_data');},2500);};

// Settings that act in the launcher itself: picture filters on the game window, FPS in the bar, server list refresh.
function applyLiveSettings(){const s=localSettings();const g=1/Number(s.gamma||1);for(const id of ['gammaR','gammaG','gammaB'])$('#'+id).setAttribute('exponent',String(g));
 // A CSS filter costs an extra compositing pass on every game frame: only set it when the player changed a value.
 const neutral=Number(s.brightness??1)===1&&Number(s.contrast??1)===1&&Number(s.gamma??1)===1;
 $('#game').style.setProperty('--game-filter',neutral?'none':`brightness(${s.brightness}) contrast(${s.contrast})${s.gamma!=1?' url(#gammaFilter)':''}`);
 clearInterval(serverTimer);serverTimer=0;if(s.serverRefresh!=='manual')serverTimer=setInterval(()=>{if(!gameRunning&&!document.hidden)refreshServers();},Number(s.serverRefresh||1)*60000);}
let serverTimer=0;
// back to the tab (not in a game): a list older than the chosen refresh time is fetched at once
document.addEventListener('visibilitychange',()=>{const r=localSettings().serverRefresh;if(document.hidden||gameRunning||r==='manual'||!serversCache)return;
 if(Date.now()-serversCache.at>Number(r||1)*60000)refreshServers();});

// Ini files handed to the game. The player's own ArmyOps.ini/User.ini (or the originals) are the base; options from the
// other tabs are written into their keys, and keys added by hand stay. "From ArmyOps.ini" leaves the resolution alone.
const TEXTURE_LEVEL={high:null,medium:'Lower',low:'Low'};
const HUD_KEYS=[["hudAmmo",["bHUDHideAmmoCount"]],["hudWeapon",["bHUDHideWeapon","bHUDHideWeaponStatus"]],["hudGrenades",["bHUDHideGrenades"]],["hudHealth",["bHUDHideHealth"]],["hudMedical",["bHUDHideMedical"]],["hudCompass",["bHUDHideCompass"]],["hudRadar",["bHUDHideRadar"]],["hudTimer",["bHUDHideTimer"]],["hudObjectives",["bHUDHideObjectives"]]];
const hudAlpha=s=>(255*Math.min(1,Math.max(.3,Number(s.hudOpacity??1)||1))).toFixed(6);
function setIniKey(text,section,key,value){const re=new RegExp('^'+key+'=.*$','m');if(re.test(text))return text.replace(re,key+'='+value);
 const head=new RegExp('^\\['+section.replace(/\./g,'\\.')+'\\]\\s*$','m');return head.test(text)?text.replace(head,'$&\n'+key+'='+value):text.replace(/\s*$/,'\n\n['+section+']\n'+key+'='+value+'\n');}
// Like setIniKey, but only inside [section] (keys such as ReduceMouseLag exist in several renderer sections).
function setSectionKey(text,section,key,value){const head=new RegExp('^\\['+section.replace(/\./g,'\\.')+'\\]\\s*$','m');const m=head.exec(text);
 if(!m)return text.replace(/\s*$/,'\n\n['+section+']\n'+key+'='+value+'\n');const start=m.index+m[0].length;const next=text.slice(start).search(/^\[/m);const end=next<0?text.length:start+next;
 const body=text.slice(start,end),re=new RegExp('^'+key+'=.*$','m');return text.slice(0,start)+(re.test(body)?body.replace(re,key+'='+value):'\n'+key+'='+value+body)+text.slice(end);}
// The launcher signs the player in on our account service; the original game then continues through its own LAN PLAY
// path (americasarmy.com login servers no longer exist). [AGP.HumanController] gets the player's name so the original
// pre-login page shows it and the profile file becomes save\<name>.dat; no password and no auto-login are stored.
function lanUserIni(text,name){const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');text=re.test(text)?text.replace(re,k+'='+v):text.replace(/^\[AGP\.HumanController\]\s*$/m,'$&\n'+k+'='+v);};
 set('sSavedUserName',name);set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');return text;}
const fetchText=async u=>{try{const r=await fetch(u);return r.ok?await r.text():null;}catch{return null;}};
async function iniOverrides(s){const out={},D=DEFAULTS;
 // User.ini: player name, mouse and network options.
 const userChanged=true;   // the network speed below is always written (owner, 5 Nov 2026: smooth movement)
 let user=s.ini?.['User.ini']||((me||userChanged)?await fetchText('/User.ini'):null);
 if(user!=null){if(me)user=lanUserIni(user,me.username);
  if(s.mouseSensitivity!=D.mouseSensitivity)user=setIniKey(user,'Engine.PlayerInput','MouseSensitivity',Number(s.mouseSensitivity).toFixed(6));
  if(s.invertMouse!==D.invertMouse)user=setIniKey(user,'Engine.PlayerInput','bInvertMouse',s.invertMouse?'True':'False');
  user=setIniKey(user,'Engine.Player','ConfiguredInternetSpeed',s.networkSpeed==='high'?'32768':'20000');
  // HUD (Settings > Game & network > HUD): what is shown and how solid, never below 30 % (owner, 5 Nov 2026)
  for(const [k,keys] of HUD_KEYS)for(const key of keys)user=setSectionKey(user,'Engine.PlayerController',key,(s[k]??D[k])?'False':'True');
  user=setSectionKey(user,'Engine.HUD','HudOpacity',hudAlpha(s));user=setSectionKey(user,'Engine.HUD','bHideHUD','False');
  user=setSectionKey(user,'AAO285UI.AAOScore','Lang','en');
  user=setSectionKey(user,'AAO285UI.AAOScore','Skin',s.menuSkin==='dark'?'0':'1');
  for(const [sec,k,v] of voiceIni(s,user))user=setSectionKey(user,sec,k,v);
  out['User.ini']=user;}
 // ArmyOps.ini: resolution, textures, volumes.
 // phones: the texture level comes from the graphics preset (not saved to the account, so the PC keeps its own)
 const res=resolveRes(s.resolution||D.resolution),level=TEXTURE_LEVEL[(MOBILE&&GFX_PRESETS[s.graphicsPreset]?.textureQuality)||s.textureQuality||'high'];
 const vol=s.masterVolume!=D.masterVolume||s.effectsVolume!=D.effectsVolume||s.musicVolume!=D.musicVolume;
 // Always written: the renderer's ReduceMouseLag (on in the original) locks the backbuffer every frame to stop the GPU
 // from running ahead; in a browser that is a full WebGL readPixels stall per frame and does not reduce lag.
 let text=s.ini?.['ArmyOps.ini']||await fetchText('/Default.ini');if(text==null)return out;
 if(res!=='ini'){const [w,h]=res.split('x');
  for(const key of ['WindowedViewportX','FullscreenViewportX','MenuViewportX'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+w);
  for(const key of ['WindowedViewportY','FullscreenViewportY','MenuViewportY'])text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+h);}
 if(level)text=text.replace(/^(TextureDetail(?!Lightmap)\w*)=.*$/mg,'$1='+level);
 if(vol){text=setIniKey(text,'ALAudio.ALAudioSubsystem','SoundVolume',(s.masterVolume*s.effectsVolume).toFixed(6));text=setIniKey(text,'ALAudio.ALAudioSubsystem','MusicVolume',(s.masterVolume*s.musicVolume).toFixed(6));}
 if(s.speakerLayout==='hrtf')text=setIniKey(text,'ALAudio.ALAudioSubsystem','Use3DSound','True');
 text=setSectionKey(text,'D3D9Drv.D3D9RenderDevice','ReduceMouseLag','False');
 text=setSectionKey(text,'ALAudio.ALAudioSubsystem','UseVoIP','False');   // the engine's own voice chat: replaced (voiceIni)
 // Phones, Battery / Balanced: fewer effects. Never DecoLayers or WeatherEffects (PAC, settings_policy.py).
 if(MOBILE&&s.graphicsPreset!=='quality'){for(const [k,v] of [['Decals','False'],['Coronas','False'],['Projectors','False']])text=setSectionKey(text,'WinDrv.WindowsClient',k,v);
  for(const [k,v] of [['DetailTextures','False'],['HighDetailActors','False'],['SuperHighDetailActors','False']])text=setSectionKey(text,'D3D9Drv.D3D9RenderDevice',k,v);
  // Battery: bilinear mip filtering (trilinear doubles the texture fetches on a phone GPU) and a slightly smaller mip
  // level (less texture bandwidth); Balanced keeps trilinear with the neutral mip level.
  if(s.graphicsPreset==='battery')for(const [k,v] of [['UseTrilinear','False'],['DefaultTexMipBias','0.5']])text=setSectionKey(text,'D3D9Drv.D3D9RenderDevice',k,v);
  else text=setSectionKey(text,'D3D9Drv.D3D9RenderDevice','DefaultTexMipBias','0.0');}
 // Phones: the engine offers the screen-shaped size as a display mode (direct3d9.mjs extraModes), so it stays fullscreen.
 out['ArmyOps.ini']=text;return out;}

// Play flow
$('#playOnline').onclick=()=>{if(!me){afterAuth='play';return open('auth');}refreshServers();open('play');};
$('#dlPlayBrowser').onclick=()=>{refreshServers();open('play');};
let gameAudio=null;
// Muted while the tab is hidden when the player chose so in Settings > Sound.
// Phones: the game is played in landscape. iPhones have no Fullscreen API and no orientation lock, so a game shown in
// portrait gets the "Turn your phone sideways" cover (touch-controls.mjs .touch-rotate) and ticks at 5 fps under it like
// a hidden page; turning the phone resumes full speed. The engine always renders the landscape size (mobileResolution).
const PORTRAIT=matchMedia('(orientation: portrait)');
function phoneIdle(){if(MOBILE&&worker)worker.postMessage({kind:'background',hidden:document.hidden||(gameRunning&&PORTRAIT.matches)});}
document.addEventListener('visibilitychange',phoneIdle);PORTRAIT.addEventListener?.('change',phoneIdle);
document.addEventListener('visibilitychange',()=>{if(!gameAudio)return;const s={...DEFAULTS,...localSettings()};gameAudio.setVolume(document.hidden&&s.muteInBackground?0:Number(s.masterVolume??1)*Number(s.effectsVolume??1));if(!document.hidden)gameAudio.resume();});
let worker=null,gameRunning=false,gameSize={width:1024,height:768},enterCount=0;
$('#playGo').onclick=()=>{const srv=servers.find(x=>x.id===selectedServer);
 // signed out (a session ended by a ban, a sign-out or an expiry while the page stayed open): sign in first, never start
 // the game without an account (6 Nov 2026: a player's app started the original game signed out and PAC kicked him)
 if(!me){afterAuth='play';return open('auth');}
 if(me&&(me.review==='pending'||me.review==='rejected'))return launchError(t(me.review==='rejected'?'rvRejected':'rvJoinWait'));// audit 4 Nov
 if(!srv)return launchError(t('joinPickServer'));if(srv.demo)return launchError(t('joinDemo'));if(srv.players>=srv.maxPlayers)return launchError(t('joinFull'));
 const inBrowser=()=>{if(srv.password&&!$('#srvPassword').value){launchError(t('enterPassword'));$('#srvPassword').focus();return;}
  if(srv.password)rememberSrvPw(srv,$('#srvPassword').value);
  {const r=launchRequirement();if(r)return launchError(t(r));}
  launchGame({...srv,joinPassword:srv.password?$('#srvPassword').value:''});
  {const pw=$('#srvPassword');pw.value='';pw.type='text';pw.autocomplete='off';}};
 joinChooser(srv,inBrowser);};
const srvPwKey=s=>String(s?.name||s?.address||'').trim().toLowerCase();
function savedSrvPw(s){try{return JSON.parse(localStorage.getItem('aaSrvPw')||'{}')[srvPwKey(s)]||'';}catch{return '';}}
function rememberSrvPw(s,pw){try{const k=srvPwKey(s);if(!k||!pw)return;const m=JSON.parse(localStorage.getItem('aaSrvPw')||'{}');m[k]=String(pw).slice(0,64);
 const keys=Object.keys(m);if(keys.length>30)delete m[keys[0]];localStorage.setItem('aaSrvPw',JSON.stringify(m));}catch{}}
// Join game in a web browser on Windows / macOS (owner, 4 Nov): choose the browser or the installed AAO285 app (it is
// opened through the aao285:// link, desktop 0.1.9+, with the server selected and joined). The desktop app and phones
// join directly as before. "Remember my choice" is kept in localStorage (aaJoinWith); the line under Join game shows
// it and clears it. If the app does not open within a few seconds, the window offers the download or the browser.
const APP_OS=visitorOs();
const canChooseApp=()=>!DESKTOP&&!MOBILE&&(APP_OS==='win'||APP_OS==='mac');
function paintJoinWith(){let l=$('#joinWith');const w=canChooseApp()?localStorage.getItem('aaJoinWith'):null;
 if(!w){l?.remove();return;}
 if(!l){l=el('button','join-with');l.type='button';l.id='joinWith';$('#playGo').closest('.detail-actions').after(l);l.onclick=()=>{localStorage.removeItem('aaJoinWith');paintJoinWith();toast(t('joinAskAgain'));};}
 l.textContent=t('joinWithNow',{w:w==='app'?t('joinAppName'):t('joinBrowserName')});l.title=t('joinWithChange');}
function openInApp(srv,box){const before=Date.now();let left=false;const onBlur=()=>{left=true;};window.addEventListener('blur',onBlur,{once:true});
 {const f=document.createElement('iframe');f.style.display='none';f.src='aao285://join/'+encodeURIComponent(srv.address||'');document.body.appendChild(f);setTimeout(()=>f.remove(),4000);}
 setTimeout(()=>{window.removeEventListener('blur',onBlur);if(left||document.hidden){closeAll();return;}
  if(!box||!box.isConnected)return;// the app did not take the link: probably not installed (or older than 0.1.9)
  const n=box.querySelector('.jc-note');n.replaceChildren(el('span','',t('joinAppMissing')));
  const dl=el('a','btn btn-primary btn-small',t('joinAppDownload'));dl.href='#';dl.onclick=e=>{e.preventDefault();closeAll();open('downloads');};
  const br=el('button','btn btn-outline btn-small',t('joinBrowserInstead'));br.type='button';br.onclick=()=>{localStorage.removeItem('aaJoinWith');paintJoinWith();closeAll();box._browser?.();};
  n.append(dl,br);n.classList.remove('hidden');},Date.now()-before+2500);}
function joinChooser(srv,inBrowser){
 if(!canChooseApp()||!srv.address)return inBrowser();
 const saved=localStorage.getItem('aaJoinWith');
 if(saved==='browser')return inBrowser();
 let ov=$('#joinChoiceOverlay');
 if(!ov){ov=el('div','overlay hidden');ov.id='joinChoiceOverlay';const w=el('section','window w560 modal join-choice');w.id='joinChoice';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');ov.append(w);document.body.append(ov);}
 const box=$('#joinChoice');box._browser=inBrowser;
 const svg=p=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
 const GLOBE=svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>');
 const WIN='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/></svg>';
 const MAC='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.8-.8-3-.8C6.9 7.2 5.4 8.1 4.6 9.6c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.7 2.4 3 2.4 1.2-.1 1.6-.8 3.1-.8s1.8.8 3 .8c1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.7-4zM14.2 5.6c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z"/></svg>';
 const tile=(cls,ico,title,sub,fn)=>{const b=el('button','jc-tile '+cls);b.type='button';const i=el('span','jc-ico');i.innerHTML=ico;const tx=el('span','jc-txt');tx.append(el('strong','',title),el('span','',sub));b.append(i,tx);b.onclick=fn;return b;};
 const remember=el('input');remember.type='checkbox';remember.id='jcRemember';const rl=el('label','check jc-remember');rl.htmlFor='jcRemember';rl.append(remember,el('span','',t('joinRemember')));
 const keep=w=>{if(remember.checked){localStorage.setItem('aaJoinWith',w);paintJoinWith();}};
 const note=el('div','jc-note hidden');
 const head=el('div','modal-head');const hw=el('div');hw.append(el('h2','',t('joinHowT')),el('p','sub',srv.name));const cl=el('button','btn btn-outline',t('close'));cl.type='button';cl.dataset.close='';head.append(hw,cl);
 const app=tile('jc-app',APP_OS==='mac'?MAC:WIN,t('joinAppName'),t(APP_OS==='mac'?'joinAppSubMac':'joinAppSubWin'),()=>{keep('app');note.replaceChildren(el('span','jc-wait',t('joinAppOpening')));note.classList.remove('hidden');openInApp(srv,box);});
 const web=tile('jc-web',GLOBE,t('joinBrowserName'),t('joinBrowserSub'),()=>{keep('browser');closeAll();inBrowser();});
 const tiles=el('div','jc-tiles');tiles.append(app,web);
 box.replaceChildren(head,tiles,rl,note);
 if(saved==='app'){open('joinChoice');app.click();return;}
 open('joinChoice');}
paintJoinWith();
// Starts the game for a server or a training mission: {name, map, mapPackage, gameClass, listen}. Join game and the
// training missions use the same path (download panel, menu theme, then straight into the map).
// Every start error is shown where the player looks: the server card's status line and a toast (on phones the status
// line can sit off screen under the Join bar). Owner report 4 Nov (iPhone): JOIN GAME did nothing. Cause: an old block
// stopped joins in Safari (GC stack overflow, fixed by the capped marking queue eb7f687, AAC_GC_QUEUE); every iPhone
// browser is WebKit, so no iPhone could join, and its message went to the status line hidden on phones. Removed.
function launchError(msg){const st=$('#sdStatus');if(st){st.textContent=msg;st.className='detail-status bad';}toast(msg,6000);}
// Hard requirements only (no fallback): cross-origin isolation with SharedArrayBuffer, OffscreenCanvas for the game
// worker, and WebGPU or WebGL2. iOS 17+/Safari 17+ has all of them; WebGPU (Safari 26) is tried first, WebGL2 is the
// fallback (gpu-init-worker.mjs), DXT textures are decoded in software where S3TC is missing (d3d-geometry.mjs). The
// OPFS page store, Wake Lock and the Fullscreen API are optional (the game streams / runs without them).
let launchReq=null;
function launchRequirement(){if(launchReq!==null)return launchReq;
 if(!self.crossOriginIsolated||typeof SharedArrayBuffer==='undefined')return launchReq='reqIsolation';
 if(typeof OffscreenCanvas==='undefined'||!HTMLCanvasElement.prototype.transferControlToOffscreen)return launchReq='reqOffscreen';
 if(!navigator.gpu){let ok=false;try{const gl=document.createElement('canvas').getContext('webgl2');ok=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}if(!ok)return launchReq='reqWebGL';}
 return launchReq='';}
Object.assign(EXTRA,{
 reqIsolation:{en:'This browser cannot run the game here: shared memory (cross-origin isolation) is off. Update the browser, or open play.aao285.gg directly instead of inside another app.',pl:'Ta przeglądarka nie uruchomi tu gry: pamięć współdzielona (izolacja cross-origin) jest wyłączona. Zaktualizuj przeglądarkę albo otwórz play.aao285.gg bezpośrednio, nie wewnątrz innej aplikacji.',de:'Dieser Browser kann das Spiel hier nicht starten: gemeinsamer Speicher (Cross-Origin-Isolation) ist aus. Aktualisiere den Browser oder öffne play.aao285.gg direkt statt in einer anderen App.',nl:'Deze browser kan het spel hier niet starten: gedeeld geheugen (cross-origin-isolatie) staat uit. Werk de browser bij of open play.aao285.gg direct in plaats van in een andere app.',cs:'Tento prohlížeč zde hru nespustí: sdílená paměť (izolace cross-origin) je vypnutá. Aktualizuj prohlížeč nebo otevři play.aao285.gg přímo, ne uvnitř jiné aplikace.',hr:'Ovaj preglednik ovdje ne može pokrenuti igru: dijeljena memorija (cross-origin izolacija) je isključena. Ažuriraj preglednik ili otvori play.aao285.gg izravno, ne unutar druge aplikacije.',es:'Este navegador no puede ejecutar el juego aquí: la memoria compartida (aislamiento de origen cruzado) está desactivada. Actualiza el navegador o abre play.aao285.gg directamente, no dentro de otra app.',fr:'Ce navigateur ne peut pas lancer le jeu ici : la mémoire partagée (isolation cross-origin) est désactivée. Mets le navigateur à jour ou ouvre play.aao285.gg directement, pas dans une autre app.'},
 reqOffscreen:{en:'This browser is too old for the game (no OffscreenCanvas). Update it: iPhone iOS 17 or newer, or a current Chrome, Edge or Firefox.',pl:'Ta przeglądarka jest za stara na grę (brak OffscreenCanvas). Zaktualizuj ją: iPhone z iOS 17 lub nowszym albo aktualny Chrome, Edge lub Firefox.',de:'Dieser Browser ist zu alt für das Spiel (kein OffscreenCanvas). Aktualisiere ihn: iPhone mit iOS 17 oder neuer oder ein aktuelles Chrome, Edge oder Firefox.',nl:'Deze browser is te oud voor het spel (geen OffscreenCanvas). Werk hem bij: iPhone met iOS 17 of nieuwer, of een actuele Chrome, Edge of Firefox.',cs:'Tento prohlížeč je na hru příliš starý (chybí OffscreenCanvas). Aktualizuj ho: iPhone s iOS 17 nebo novějším, nebo aktuální Chrome, Edge či Firefox.',hr:'Ovaj preglednik je prestar za igru (nema OffscreenCanvas). Ažuriraj ga: iPhone s iOS 17 ili novijim, ili aktualni Chrome, Edge ili Firefox.',es:'Este navegador es demasiado antiguo para el juego (sin OffscreenCanvas). Actualízalo: iPhone con iOS 17 o posterior, o un Chrome, Edge o Firefox actual.',fr:'Ce navigateur est trop ancien pour le jeu (pas d’OffscreenCanvas). Mets-le à jour : iPhone sous iOS 17 ou plus récent, ou un Chrome, Edge ou Firefox récent.'},
 reqWebGL:{en:'This device offers neither WebGPU nor WebGL2, which the game needs to draw. Update the browser or turn on hardware acceleration.',pl:'To urządzenie nie ma ani WebGPU, ani WebGL2, których gra potrzebuje do rysowania. Zaktualizuj przeglądarkę albo włącz akcelerację sprzętową.',de:'Dieses Gerät bietet weder WebGPU noch WebGL2, die das Spiel zum Zeichnen braucht. Aktualisiere den Browser oder schalte die Hardwarebeschleunigung ein.',nl:'Dit apparaat biedt geen WebGPU en geen WebGL2, die het spel nodig heeft om te tekenen. Werk de browser bij of zet hardwareversnelling aan.',cs:'Toto zařízení nemá WebGPU ani WebGL2, které hra potřebuje ke kreslení. Aktualizuj prohlížeč nebo zapni hardwarovou akceleraci.',hr:'Ovaj uređaj nema ni WebGPU ni WebGL2, koje igra treba za crtanje. Ažuriraj preglednik ili uključi hardversko ubrzanje.',es:'Este dispositivo no ofrece ni WebGPU ni WebGL2, que el juego necesita para dibujar. Actualiza el navegador o activa la aceleración por hardware.',fr:'Cet appareil ne propose ni WebGPU ni WebGL2, nécessaires au jeu pour l’affichage. Mets le navigateur à jour ou active l’accélération matérielle.'},
 joinPickServer:{en:'Pick a server in the list first.',pl:'Najpierw wybierz serwer z listy.',de:'Wähle zuerst einen Server in der Liste.',nl:'Kies eerst een server in de lijst.',cs:'Nejdřív vyber server ze seznamu.',hr:'Najprije odaberi poslužitelj s popisa.',es:'Primero elige un servidor de la lista.',fr:'Choisis d’abord un serveur dans la liste.'},
 joinDemo:{en:'This is a sample server for the layout; it cannot be joined.',pl:'To przykładowy serwer do podglądu wyglądu; nie da się do niego dołączyć.',de:'Das ist ein Beispielserver für die Ansicht; ihm kann man nicht beitreten.',nl:'Dit is een voorbeeldserver voor de weergave; je kunt er niet aan meedoen.',cs:'Toto je ukázkový server pro náhled; nelze se k němu připojit.',hr:'Ovo je ogledni poslužitelj za prikaz; ne možeš mu se pridružiti.',es:'Es un servidor de ejemplo para la vista; no se puede entrar.',fr:'C’est un serveur d’exemple pour l’affichage ; on ne peut pas le rejoindre.'},
 joinFull:{en:'The server is full. Pick another one or try again in a moment.',pl:'Serwer jest pełny. Wybierz inny albo spróbuj za chwilę.',de:'Der Server ist voll. Wähle einen anderen oder versuche es gleich noch einmal.',nl:'De server is vol. Kies een andere of probeer het zo opnieuw.',cs:'Server je plný. Vyber jiný nebo to zkus za chvíli.',hr:'Poslužitelj je pun. Odaberi drugi ili pokušaj za trenutak.',es:'El servidor está lleno. Elige otro o inténtalo en un momento.',fr:'Le serveur est plein. Choisis-en un autre ou réessaie dans un instant.'},
 joinRunning:{en:'The game is already starting.',pl:'Gra już się uruchamia.',de:'Das Spiel startet bereits.',nl:'Het spel start al.',cs:'Hra se už spouští.',hr:'Igra se već pokreće.',es:'El juego ya se está iniciando.',fr:'Le jeu est déjà en train de démarrer.'},
 joinFailed:{en:'The game could not start: {e}',pl:'Nie udało się uruchomić gry: {e}',de:'Das Spiel konnte nicht starten: {e}',nl:'Het spel kon niet starten: {e}',cs:'Hru se nepodařilo spustit: {e}',hr:'Igra se nije mogla pokrenuti: {e}',es:'El juego no pudo iniciarse: {e}',fr:'Le jeu n’a pas pu démarrer : {e}'}});
// Loading-screen slideshow per map (owner's pictures): slow crossfade with a Ken Burns drift (gentle zoom and pan, the
// usual game loading-screen treatment). Changes by itself every 7 s; no controls. Other maps keep the default picture.
const LOADING_SLIDES={Urban_Assault:['urban-assault-1','urban-assault-2','urban-assault-3'],SFSnakePlain:['sf-snake-plain-1']};
let slideTimer=null;
function startLoadingSlides(mapPackage){stopLoadingSlides();const list=LOADING_SLIDES[String(mapPackage||'').split('?')[0]];if(!list)return;const bg=$('#bg');bg.classList.add('slides');
 const imgs=list.map((n,i)=>{const im=el('img','slide k'+(i%3));im.src='launcher/assets/loading/'+n+'.jpg';im.alt='';bg.appendChild(im);return im;});
 let i=0;const show=()=>{imgs.forEach((im,k)=>{if(k===i){im.classList.remove('on');void im.offsetWidth;im.classList.add('on');}else im.classList.remove('on');});i=(i+1)%imgs.length;};
 show();if(imgs.length>1)slideTimer=setInterval(show,7000);}
function stopLoadingSlides(){clearInterval(slideTimer);slideTimer=null;const bg=$('#bg');bg.classList.remove('slides');bg.querySelectorAll('img.slide').forEach(x=>x.remove());}
// Native game (desktop app, Windows): a server is joined on its public game port (the relay's UDP gateway on this host),
// training and free roam start the map offline. The app reports starting / connecting / loading / joined / playing /
// failed / closed.
let nativeOn=false,nativeJoined=false,nativeAddr='';// team voice follows the native game too (voice.mjs native())
// Launch card (owner 4 Nov): the AAO285 logo with a gold loading ring and the stage while the original game starts,
// connects and loads the map; it leaves once the player is in (or says what went wrong).
const NC_CSS=`#nativeCard{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(11,12,14,.8),rgba(11,12,14,.95));backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .35s}
#nativeCard.on{opacity:1;pointer-events:auto}.nc-box{display:flex;flex-direction:column;align-items:center;gap:20px;text-align:center;padding:24px}
.nc-box img{width:min(440px,70vw);animation:ncGlow 2.6s ease-in-out infinite}
.nc-ring{width:56px;height:56px;border-radius:50%;border:3px solid rgba(217,164,65,.18);border-top-color:#d9a441;animation:ncSpin .9s linear infinite}
#nativeCard.done .nc-ring{animation:none;border-color:#a3bf6b}#nativeCard.bad .nc-ring{animation:none;border-color:#e0605a}
.nc-stage{margin:0;font:700 28px/1 'Barlow Condensed',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e9ecef}
#nativeCard.bad .nc-stage{color:#f07a74}.nc-label{margin:0;font:500 15px/1.45 Inter,system-ui,sans-serif;color:#9aa3ad;max-width:520px}
@keyframes ncSpin{to{transform:rotate(360deg)}}@keyframes ncGlow{0%,100%{filter:drop-shadow(0 10px 28px rgba(0,0,0,.6))}50%{filter:drop-shadow(0 8px 34px rgba(217,164,65,.4)) brightness(1.08)}}
@media (prefers-reduced-motion:reduce){.nc-box img,.nc-ring{animation:none}}`;
let ncTimer=0;
function nativeCard(stage,label,kind,action){
 let c=$('#nativeCard');
 if(!c){const st=document.createElement('style');st.textContent=NC_CSS;document.head.appendChild(st);
  c=el('div');c.id='nativeCard';c.setAttribute('role','status');c.setAttribute('aria-live','polite');
  const box=el('div','nc-box'),img=document.createElement('img');img.src='launcher/assets/img/aao285-logo.png';img.alt='AAO285';
  const cancel=el('button','btn btn-ghost nc-cancel');cancel.type='button';cancel.onclick=()=>{DESKTOP.closeNative();hideNativeCard(0);};
  const act=el('button','btn btn-primary nc-act hidden');act.type='button';
  const btns=el('div','nc-btns');btns.style.cssText='display:flex;gap:12px';btns.append(act,cancel);
  box.append(img,el('div','nc-ring'),el('p','nc-stage'),el('p','nc-label'),btns);c.appendChild(box);document.body.appendChild(c);}
 {const a=c.querySelector('.nc-act');a.classList.toggle('hidden',!action);if(action){a.textContent=action.label;a.onclick=()=>{hideNativeCard(0);action.fn();};}}
 clearTimeout(ncTimer);c.classList.toggle('done',kind==='done');c.classList.toggle('bad',kind==='bad');
 c.querySelector('.nc-stage').textContent=t(stage);if(label!==undefined)c.querySelector('.nc-label').textContent=label;
 const cb=c.querySelector('.nc-cancel');cb.textContent=t(kind==='bad'?'ncClose':'ncCancel');cb.classList.toggle('hidden',kind==='done');
 if(kind==='bad')cb.onclick=()=>hideNativeCard(0);else cb.onclick=()=>{DESKTOP.closeNative();hideNativeCard(0);};
 void c.offsetWidth;c.classList.add('on');}
function hideNativeCard(ms){clearTimeout(ncTimer);ncTimer=setTimeout(()=>$('#nativeCard')?.classList.remove('on'),ms);}
// Windows engine settings (owner 4 Nov): the launcher's settings for ArmyOps.exe where they mean the same thing as in
// the browser (fullscreen, resolution, textures, volumes, mouse, network), on top of the player's own ini files from the
// account. After the game the files come back to the account, so what the player set once (in game or as custom ini)
// works in the browser and in the original game. Browser-only tweaks (ReduceMouseLag off, HRTF) are not written.
// Voice in the game's ini files (owner, 8 Nov 2026: "pod Control ... wycisza w ogole gre. Nie chce"): Ctrl was the
// engine's own VoiceTalk (UE2 voice chat, turns the game sound down while it records) - unbound and UseVoIP off, the
// team voice replaces it; a player's own other binding on Ctrl stays. The radio card (AAOVoiceHud) gets the push-to-talk
// key so it shows your own row on the key itself, at once (bPTT only in push-to-talk mode).
function voiceIni(s,userIni){const out=[],cur=iniKey(userIni,'Engine.Input','Ctrl');
 if(cur===undefined||/^\s*VoiceTalk\s*$/i.test(cur))out.push(['Engine.Input','Ctrl','']);
 out.push(['AAO285UI.AAOVoiceHud','PTTKey',engineName(s.voiceKey)],['AAO285UI.AAOVoiceHud','bPTT',s.voiceMode==='ptt'?'True':'False']);
 return out;}
// A pasted / imported ini wins (owner, 15 Nov 2026: "jezeli wklejam ini, to ini wymusza mi zmiany wszedzie, w audio, w
// controls, w game network"): the launcher's own fields are read back from the files, so what goes into the game at the
// next start is what the files say. Display keys (resolution, full screen, refresh rate, frame limit) switch to
// "keep my ArmyOps.ini"; the sound system goes to Classic when the file turns 3D sound or EAX off (New would force them).
function settingsFromPastedIni(armyops,user){const out={},A=String(armyops||''),U=String(user||'');
 const num=(t,sec,k)=>{const v=iniValue(t,sec,k);const n=Number(String(v??'').replace('+',''));return v!=null&&isFinite(n)?n:null;};
 const bool=(t,sec,k)=>{const v=iniValue(t,sec,k);return v==null?null:/^true$/i.test(v.trim());};
 const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),r2=v=>Math.round(v*100)/100,W='WinDrv.WindowsClient';
 if(A.trim()){
  const br=num(A,W,'Brightness'),co=num(A,W,'Contrast'),ga=num(A,W,'Gamma');
  if(br!=null)out.brightness=r2(cl(br/0.8,.5,1.5));if(co!=null)out.contrast=r2(cl(co/0.7,.5,1.5));if(ga!=null)out.gamma=r2(cl(ga,.5,2.5));
  const sv=num(A,'ALAudio.ALAudioSubsystem','SoundVolume'),mv=num(A,'ALAudio.ALAudioSubsystem','MusicVolume');
  if(sv!=null||mv!=null){out.masterVolume=1;if(sv!=null)out.effectsVolume=r2(cl(sv,0,1));if(mv!=null)out.musicVolume=r2(cl(mv,0,1));}
  const d3=bool(A,'ALAudio.ALAudioSubsystem','Use3DSound'),eax=bool(A,'ALAudio.ALAudioSubsystem','UseEAX');
  // no switch to Classic any more (owner, 15 Nov 2026: Classic sounds distorted on Windows 10/11; New forces 3D + EAX)
  void d3;void eax;
  const fs=bool(A,W,'StartupFullscreen');if(fs!=null)out.displayMode=fs?'fullscreen':'window';
  if(iniValue(A,W,'FullscreenViewportX')!=null)out.resolution='ini';
  if(iniValue(A,'D3D9Drv.D3D9RenderDevice','DesiredRefreshRate')!=null)out.refreshRate='ini';
  if(iniValue(A,'Engine.LevelInfo','MaxClientFrameRate')!=null)out.nativeFps='ini';
  const lv=['TextureDetailWorld','TextureDetailTerrain','TextureDetailPlayerSkin','TextureDetailWeaponSkin'].map(k=>String(iniValue(A,W,k)||'').toLowerCase()).filter(Boolean);
  if(lv.length)out.textureQuality='custom';}   // the file's own detailed levels (owner: "kazde wklejenie ini ... wszystko custom")
 if(U.trim()){
  const ms=num(U,'Engine.PlayerInput','MouseSensitivity');if(ms!=null)out.mouseSensitivity=r2(ms);
  const inv=bool(U,'Engine.PlayerInput','bInvertMouse');if(inv!=null)out.invertMouse=inv;
  const sp=num(U,'Engine.Player','ConfiguredInternetSpeed');if(sp!=null)out.networkSpeed=sp>=32768?'high':'standard';
  const op=num(U,'Engine.HUD','HudOpacity');if(op!=null)out.hudOpacity=r2(cl(op/255,.3,1));
  for(const [k,keys] of HUD_KEYS){const v=bool(U,'Engine.PlayerController',keys[0]);if(v!=null)out[k]=!v;}
  if(parseInput(U))out.keyBinds={};}   // the file's own key bindings win
 return out;}
// Low / Medium / High in the launcher = one global switch for the game's detailed graphics options (owner, 15 Nov 2026:
// "w grze sa bardziej rozwiniete ustawienia ... niech ini bedzie czytane ... a low, medium, high to musi powodowac
// globalna zmiane jak ktos zechce"): written ONCE, at the first start after the player picked it here (aaNativeQuality);
// otherwise the game keeps its own ini. Grass and weather stay on (PAC policy).
const QUALITY_INI={
 low:{tex:'Lower',w:{Decals:'False',Coronas:'False',Projectors:'False',DrawDistanceLOD:'0.600000',Bloom:'False'},d:{DetailTextures:'False',HighDetailActors:'False',SuperHighDetailActors:'False',LevelOfAnisotropy:'1'}},
 medium:{tex:'Normal',w:{Decals:'True',Coronas:'True',Projectors:'True',DrawDistanceLOD:'0.800000',Bloom:'True'},d:{DetailTextures:'True',HighDetailActors:'True',SuperHighDetailActors:'False',LevelOfAnisotropy:'4'}},
 high:{tex:'High',w:{Decals:'True',Coronas:'True',Projectors:'True',DrawDistanceLOD:'1.000000',Bloom:'True'},d:{DetailTextures:'True',HighDetailActors:'True',SuperHighDetailActors:'True',LevelOfAnisotropy:'8'}}};
const QUALITY_TEX=['TextureDetailInterface','TextureDetailTerrain','TextureDetailWeaponSkin','TextureDetailPlayerSkin','TextureDetailWorld','TextureDetailRenderMap'];
function qualityIni(level){const q=QUALITY_INI[level];if(!q)return [];const W='WinDrv.WindowsClient',out=[];
 for(const k of QUALITY_TEX)out.push(['ArmyOps.ini',W,k,q.tex]);for(const [k,v] of Object.entries(q.w))out.push(['ArmyOps.ini',W,k,v]);
 for(const [k,v] of Object.entries(q.d))out.push(['ArmyOps.ini','D3D9Drv.D3D9RenderDevice',k,v]);
 out.push(['ArmyOps.ini',W,'DecoLayers','True'],['ArmyOps.ini',W,'WeatherEffects','True']);return out;}
function nativeSettings(s){const D=DEFAULTS,set=[],A='ArmyOps.ini',U='User.ini',W='WinDrv.WindowsClient';
 if(s.displayMode==='borderless')s={...s,displayMode:'auto'};   // the mode list is Auto / Window / Full screen since 15 Nov 2026
 const push=(file,section,key,value)=>set.push({file,section,key,value:String(value)});
 push(U,'AAO285UI.AAOScore','Lang','en');
 push(U,'AAO285UI.AAOScore','Skin',s.menuSkin==='dark'?'0':'1');
 // Display settings belong to ArmyOps.ini on this computer, like in the original game (owner, 6 Nov 2026: the shared
 // account carried a browser session's "window" into the app, so the game never started in full screen). They are
 // written only when the player changed them in this launcher since the last native start (aaNativeDisplay, set by the
 // Settings window); "auto" never writes. The app also keeps these keys from its own disk ini (native-game.js prepareIni).
 const flags={};
 if(s.displayMode==='borderless'){flags.borderless=true;push(A,W,'StartupFullscreen','False');const own=screenRes();if(/^\d{3,4}x\d{3,4}$/.test(own||'')){const [w,h]=own.split('x');
  for(const k of ['WindowedViewportX','MenuViewportX'])push(A,W,k,w);for(const k of ['WindowedViewportY','MenuViewportY'])push(A,W,k,h);}}
 // Owner, 15 Nov 2026 evening: "jezeli ustawiam fullscreen, no to mam miec zawsze fullscreen" - Window / Full screen and
 // a picked resolution are written at EVERY start (the game sometimes came up windowed or at another size). Auto and
 // "Custom (ArmyOps.ini)" leave them to the game's own menu.
 {
  if(s.displayMode&&s.displayMode!=='auto'&&s.displayMode!=='borderless')push(A,W,'StartupFullscreen',s.displayMode==='fullscreen'?'True':'False');
  const res=s.resolution&&s.resolution!=='auto'&&s.resolution!=='ini'?resolveRes(s.resolution):'';
  if(/^\d{3,4}x\d{3,4}$/.test(res)){const [w,h]=res.split('x');
   for(const k of ['WindowedViewportX','FullscreenViewportX','MenuViewportX'])push(A,W,k,w);for(const k of ['WindowedViewportY','FullscreenViewportY','MenuViewportY'])push(A,W,k,h);}
  }
 // Refresh rate and frame limit: written at every start unless the player keeps his ini (ini); the first time, his own
 // values are remembered for "Mine (before the launcher)".
 rememberIniOriginal(s.ini?.['ArmyOps.ini']);
 {const hz=nativeHz(s);
  if(hz)for(const sec of ['D3D9Drv.D3D9RenderDevice','D3DDrv.D3DRenderDevice']){push(A,sec,'DesiredRefreshRate',hz.hz);push(A,sec,'OverrideDesktopRefreshRate',hz.override?'True':'False');}
  // the engine sleeps whole milliseconds: one above the wish keeps it from dropping a step (144 -> 145 ~ 144 FPS), 251 at most
  // 360 at most (owner, 14 Nov 2026); above 250 the engine's whole-ms sleep jumps in big steps (333, 500)
  const fps=nativeFps(s,hz);if(fps)push(A,'Engine.LevelInfo','MaxClientFrameRate',Math.min(361,Number(fps)+1).toFixed(6));}
 // ArmyOps.exe defaults: Brightness 0.8, Contrast 0.7, Gamma 1.0; our sliders are 1.0 = the game's default
 const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
 push(A,W,'Brightness',cl(0.8*(s.brightness??1),0,1).toFixed(6));push(A,W,'Contrast',cl(0.7*(s.contrast??1),0,1).toFixed(6));push(A,W,'Gamma',cl(s.gamma??1,0.5,2.5).toFixed(6));
 // Textures: the game keeps its own ini (owner, 5 Nov 2026), except once after the player picked Low / Medium / High here
 if(localStorage.getItem('aaNativeQuality')==='1')for(const [f,sec,k,v] of qualityIni(s.textureQuality))push(f,sec,k,v);
 // always written: the account holds what the game had last time (saveNativeIni reads the game's changes back)
 {const mv=Number(s.masterVolume??D.masterVolume),ev=Number(s.effectsVolume??D.effectsVolume),uv=Number(s.musicVolume??D.musicVolume);
  push(A,'ALAudio.ALAudioSubsystem','SoundVolume',Math.min(1,mv*ev).toFixed(6));push(A,'ALAudio.ALAudioSubsystem','MusicVolume',Math.min(1,mv*uv).toFixed(6));}
 push(U,'Engine.PlayerInput','MouseSensitivity',Number(s.mouseSensitivity??D.mouseSensitivity).toFixed(6));
 push(U,'Engine.PlayerInput','bInvertMouse',(s.invertMouse??D.invertMouse)?'True':'False');
 // always: the 2.8.5 default 9636 bytes/s made movement choppy on busy servers (owner, 5 Nov 2026); servers allow 20000
 push(U,'Engine.Player','ConfiguredInternetSpeed',s.networkSpeed==='high'?'32768':'20000');
 for(const [k,keys] of HUD_KEYS)for(const key of keys)push(U,'Engine.PlayerController',key,(s[k]??D[k])?'False':'True');
 // key bindings changed in the launcher (keybinds.mjs): only those rows; the rest of [Engine.Input] stays the player's
 for(const [k,v] of Object.entries(s.keyBinds||{}))if(/^\w{1,32}$/.test(k)&&/^\w{0,40}$/.test(String(v)))push(U,'Engine.Input',k,v);
 push(U,'Engine.HUD','HudOpacity',hudAlpha(s));push(U,'Engine.HUD','bHideHUD','False');
 for(const [sec,k,v] of voiceIni(s,s.ini?.['User.ini']))push(U,sec,k,v);push(A,'ALAudio.ALAudioSubsystem','UseVoIP','False');
 // push-to-talk key for the helper (aao285-run.exe --ptt <virtual key>), only in push-to-talk mode
 if(s.voiceMode==='ptt')flags.ptt=vkOf(s.voiceKey);
 // sound system: the app puts the chosen library in place; the New one gets the game's 3D + EAX mode (in Classic the
 // player's own values stay)
 flags.sound=SOUND_SWITCH||s.soundSystem==='new'?'new':'classic';flags.soundOut=s.soundOutput==='speakers'?'speakers':'headphones';
 if(flags.sound==='new'){push(A,'ALAudio.ALAudioSubsystem','Use3DSound','True');push(A,'ALAudio.ALAudioSubsystem','UseEAX','True');push(A,'ALAudio.ALAudioSubsystem','CompatibilityMode','False');}
 // [URL] Name = the account's name (owner, 15 Nov 2026: a pasted ArmyOps.ini from the old game carried its old name;
 // the first join failed with "bad username", the second worked once the game had rewritten it)
 const base={...(s.ini||{})},nick=String(me?.username||'');
 if(nick&&/^\[URL\]\s*$/mi.test(base[A]||''))base[A]=setSectionKey(base[A],'URL','Name',nick);
 if(/^[\w.\-]{1,64}$/.test(nick))push(A,'URL','Name',nick);
 return {base,set,flags};}
// The files as the game left them go to the account (only when they changed), for the next start here or in the browser.
function iniWinDrv(text){const m=/^\[WinDrv\.WindowsClient\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(String(text||''));const v=k=>((new RegExp('^'+k+'\\s*=\\s*(.*)$','mi')).exec(m?m[1]:'')||[])[1]?.trim();
 return m?{fs:/^true$/i.test(v('StartupFullscreen')||''),x:v('FullscreenViewportX'),y:v('FullscreenViewportY'),wx:v('WindowedViewportX'),wy:v('WindowedViewportY')}:null;}
// Settings changed in the game's own menus come back into the launcher (owner, 4 Nov): resolution and full screen,
// mouse sensitivity and invert, volumes, brightness / contrast / gamma, so the Settings window shows what the game
// uses and the next start (app or browser) keeps it.
function iniKey(text,section,key){const m=new RegExp('^\\['+section.replace(/\./g,'\\.')+'\\]\\s*$([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))','m').exec(String(text||''));
 return m?((new RegExp('^'+key+'\\s*=\\s*(.*)$','mi')).exec(m[1])||[])[1]?.trim():undefined;}
function settingsFromIni(files,s){const D=DEFAULTS,out={},A=files['ArmyOps.ini'],U=files['User.ini'],num=v=>v===undefined||v===''?NaN:Number(v),near=(a,b)=>Math.abs(a-b)<0.005;
 const g=iniWinDrv(A);if(g&&s.resolution!=='ini'){const res=g.fs?g.x+'x'+g.y:g.wx+'x'+g.wy,mode=g.fs?'fullscreen':'window';
  if(/^\d{3,4}x\d{3,4}$/.test(res)&&res!==resolveRes(s.resolution))out.resolution=res;if(mode!==resolveMode(s.displayMode))out.displayMode=mode;}
 const sens=num(iniKey(U,'Engine.PlayerInput','MouseSensitivity'));if(sens>0&&sens<=100&&!near(sens,Number(s.mouseSensitivity??D.mouseSensitivity)))out.mouseSensitivity=Math.round(sens*100)/100;
 const inv=iniKey(U,'Engine.PlayerInput','bInvertMouse');if(inv!==undefined&&/^(true|false)$/i.test(inv)&&/^true$/i.test(inv)!==!!(s.invertMouse??D.invertMouse))out.invertMouse=/^true$/i.test(inv);
 const mv=Number(s.masterVolume??D.masterVolume)||1,sv=num(iniKey(A,'ALAudio.ALAudioSubsystem','SoundVolume')),uv=num(iniKey(A,'ALAudio.ALAudioSubsystem','MusicVolume'));
 if(sv>=0&&sv<=1&&!near(sv,Math.min(1,mv*Number(s.effectsVolume??D.effectsVolume))))out.effectsVolume=Math.round(Math.min(1,sv/mv)*100)/100;
 if(uv>=0&&uv<=1&&!near(uv,Math.min(1,mv*Number(s.musicVolume??D.musicVolume))))out.musicVolume=Math.round(Math.min(1,uv/mv)*100)/100;
 const W='WinDrv.WindowsClient',b=num(iniKey(A,W,'Brightness')),c=num(iniKey(A,W,'Contrast')),ga=num(iniKey(A,W,'Gamma'));
 if(b>=0&&b<=1&&!near(b,Math.min(1,0.8*(s.brightness??1))))out.brightness=Math.round(b/0.8*100)/100;
 if(c>=0&&c<=1&&!near(c,Math.min(1,0.7*(s.contrast??1))))out.contrast=Math.round(c/0.7*100)/100;
 if(ga>=0.5&&ga<=2.5&&!near(ga,Number(s.gamma??1)))out.gamma=Math.round(ga*100)/100;
 // key bindings changed in the game's menu since: the launcher's older change for that key is dropped
 {const kb=s.keyBinds||{};if(Object.keys(kb).length){const p=pruneToIni(U,kb);if(Object.keys(p).length!==Object.keys(kb).length)out.keyBinds=p;}}
 // texture levels set in the game's own menu (owner, 15 Nov 2026: game and launcher in step): not the launcher's level -> Custom
 {const want=QUALITY_INI[s.textureQuality]?.tex,lv=QUALITY_TEX.slice(1,5).map(k=>iniKey(A,W,k)).filter(Boolean);
  if(want&&lv.length&&lv.some(v=>v.toLowerCase()!==want.toLowerCase()))out.textureQuality='custom';}
 return out;}
// Server joins: the menu music is off while ArmyOps.exe connects (owner, 4 Nov). The loading screen as MainMenuClass
// (f950379) is WITHDRAWN: players got a black screen and then a Critical Error right after joining (+JunK+, 4 Nov
// 23:00 and 23:05). Every native start now writes the original MainMenuClass back, which also repairs ini files that
// kept the loading screen after such a crash. unquietIni still restores both before the files reach the account.
const JOIN_MENU=['Engine.GameEngine','MainMenuClass','AGP_Interface.AAServerLoading','AGP_Interface.AAMainMenu'];
const quietJoin=(settings,server)=>{settings.set.push({file:'ArmyOps.ini',section:JOIN_MENU[0],key:JOIN_MENU[1],value:JOIN_MENU[3]});
 if(server)settings.set.push({file:'ArmyOps.ini',section:'ALAudio.ALAudioSubsystem',key:'MusicVolume',value:'0.000000'});return settings;};
function unquietIni(files){const A=files&&files['ArmyOps.ini'];if(typeof A!=='string')return files;const s={...DEFAULTS,...(me?.settings||{})};
 let t=A;if(new RegExp('^'+JOIN_MENU[1]+'\\s*=\\s*'+JOIN_MENU[2].replace(/\./g,'\\.')+'\\s*$','mi').test(t))t=setSectionKey(t,JOIN_MENU[0],JOIN_MENU[1],JOIN_MENU[3]);
 if(iniKey(t,'ALAudio.ALAudioSubsystem','MusicVolume')!==undefined&&Number(iniKey(t,'ALAudio.ALAudioSubsystem','MusicVolume'))===0)
  t=setSectionKey(t,'ALAudio.ALAudioSubsystem','MusicVolume',Math.min(1,Number(s.masterVolume??1)*Number(s.musicVolume??1)).toFixed(6));
 return {...files,'ArmyOps.ini':t};}
async function saveNativeIni(files){if(!me||!files)return;const cur=me.settings?.ini||{};files=unquietIni(files);
 {const ch=settingsFromIni(files,me.settings||{});delete ch.displayMode;delete ch.resolution;// ini-owned for the original game
  if(Object.keys(ch).length){await api('settings',ch).catch(e=>console.warn('game settings not saved',e.message));await refreshMe();}}
 const next=Object.fromEntries(['ArmyOps.ini','User.ini'].filter(n=>typeof files[n]==='string'&&files[n].trim()).map(n=>[n,files[n]]));
 if(!Object.keys(next).length||Object.keys(next).every(n=>cur[n]===next[n]))return;
 try{await api('settings',{ini:{...cur,...next}});await refreshMe();}catch(e){console.warn('native ini not saved',e.message);}}
const bannedText=v=>(v||[]).map(x=>x.key+'='+x.value).filter((x,i,a)=>a.indexOf(x)===i).join(', ');
async function playNative(srv){
 const server=!!srv?.address,st=$('#sdStatus');
 const say=(k,bad)=>{const m=t(k);if(st&&server){st.textContent=m;st.className='detail-status'+(bad?' bad':'');}toast(m);};
 if(nativeOn)return say('nativeRunning',true);
 // Native address: nativeAddress / native ("host:port", match servers) or the public game port on this host.
 const na=/^([A-Za-z0-9.-]+):(\d{1,5})$/.exec(String(srv?.nativeAddress||srv?.native||''));
 const host=na?na[1]:location.hostname,port=server?Number(na?na[2]:srv.publicPort||srv.publicPorts?.['1716']):0;if(server&&!(port>0))return say('nativeNoPort',true);
 const settings=nativeSettings({...DEFAULTS,...localSettings()});quietJoin(settings,server);
 if(server)nativeCard('ncPacCheck',(srv.name||'')+' · PAC');
 const r=await DESKTOP.playNative(server?{kind:'server',host,port,password:srv.joinPassword||'',label:srv.name,settings}
  :{kind:'map',map:String(srv?.mapPackage||'').split('?')[0],label:srv?.name||'',settings}).catch(()=>null);
 if(r?.violations?.length)toast(t('bannedSettingsFixed',{list:bannedText(r.violations)}));
 if(!r?.ok){
  // PAC Anticheat: banned, or game files changed / added (Repair removes them and downloads the originals)
  if(r?.error==='pac-banned'){nativeCard('pacDetected',t('pacBannedPlay',{code:r.code||'PAC'}),'bad');say('pacDetectedShort',true);return;}
  if(r?.error==='pac-block'||r?.error==='pac-ban'){nativeCard('pacDetected',t(r.error==='pac-ban'?'pacBannedPlay':'pacBlocked',{code:r.code||'PAC'})+(r.files?.length?' · '+r.files.join(', '):''),'bad',r.error==='pac-block'?{label:t('pacRepair'),fn:()=>DESKTOP.pacRepair()}:null);say('pacDetectedShort',true);return;}
  if(r?.error==='update'){say('desktopUpdateRequired',true);toast(t('desktopUpdateRequired'));hideNativeCard(0);return;}
  if(r?.error==='files'){say('desktopFilesNeeded',true);DESKTOP.openGameFiles();}else if(r?.error==='running')say('nativeRunning',true);else say('nativeFailed',true);hideNativeCard(0);return;}
 nativeOn=true;nativeJoined=false;nativeAddr=server?host+':'+port:'';localStorage.removeItem('aaNativeDisplay');localStorage.removeItem('aaNativeQuality');$('#playGo').disabled=true;if(st&&server){st.textContent=t('nativeStarting');st.className='detail-status';}
 nativeCard('ncStarting',(server?srv.name:(srv?.name||''))+' · '+t('ncHint'));}
DESKTOP?.onNative?.(s=>{const st=$('#sdStatus'),server=s.kind==='server';
 const say=(k,bad)=>{const m=t(k);if(st&&server){st.textContent=m;st.className='detail-status'+(bad?' bad':'');}};
 if(s.state==='pac-check')nativeCard('ncPacCheck',t('ncPacFiles',{p:s.total?Math.floor(s.done/s.total*100):0}));
 else if(s.state==='pac-ban'){nativeCard('pacDetected',t('pacBannedPlay',{code:s.code||'PAC'}),'bad');say('pacDetectedShort',true);}
 else if(s.state==='connecting')nativeCard('ncConnecting');
 else if(s.state==='loading')nativeCard('ncLoading');
 else if(s.state==='joined'||s.state==='playing'){say(server?'nativeJoined':'nativeStarting');nativeCard('ncReady',undefined,'done');hideNativeCard(1400);if(server){nativeJoined=true;voiceUI?.start();}}
 else if(s.state==='failed'){const k=s.error==='join'?'nativeJoinFailed':'nativeFailed';say(k,true);nativeCard('ncFailed',t(k),'bad');hideNativeCard(6000);}
 else if(s.state==='closed'){nativeOn=false;nativeJoined=false;nativeAddr='';voiceUI?.stop();$('#playGo').disabled=false;if(!$('#nativeCard')?.classList.contains('bad'))hideNativeCard(0);
  if(s.violations?.length)toast(t('bannedSettingsFixed',{list:bannedText(s.violations)}));saveNativeIni(s.ini);
  if(server&&st&&!st.classList.contains('bad')){st.textContent=t('nativeClosed');st.className='detail-status';}refreshServers();}});
// AAO285 Desktop on Apple silicon (desktop/src/mac-native.js): the original game through the app's own Mac runtime
// (beta) or the built-in engine. A row at the top of Settings > Video, the first-start stage on the launch card, and a
// reload when the engine changes while nothing runs (aao285Desktop.native is read when the page loads).
Object.assign(EXTRA,{
 macEngineLabel:{en:'Game engine (Mac)',pl:'Silnik gry (Mac)',de:'Spiel-Engine (Mac)',nl:'Game-engine (Mac)',cs:'Herní engine (Mac)',hr:'Pogon igre (Mac)',es:'Motor del juego (Mac)',fr:'Moteur du jeu (Mac)'},
 macEngineHint:{en:'Original game (beta): the real ArmyOps.exe through the runtime the app installs with the game files. Built-in engine: the browser version, needs nothing extra.',
  pl:'Oryginalna gra (beta): prawdziwy ArmyOps.exe przez środowisko, które aplikacja instaluje razem z plikami gry. Wbudowany silnik: wersja przeglądarkowa, nie wymaga niczego więcej.',
  de:'Originalspiel (Beta): die echte ArmyOps.exe über die Laufzeitumgebung, die die App mit den Spieldateien installiert. Eingebaute Engine: die Browserversion, braucht nichts weiter.',
  nl:'Origineel spel (bèta): de echte ArmyOps.exe via de runtime die de app met de gamebestanden installeert. Ingebouwde engine: de browserversie, heeft niets extra nodig.',
  cs:'Původní hra (beta): skutečný ArmyOps.exe přes běhové prostředí, které aplikace instaluje s herními soubory. Vestavěný engine: verze z prohlížeče, nic dalšího nepotřebuje.',
  hr:'Originalna igra (beta): pravi ArmyOps.exe kroz okruženje koje aplikacija instalira s datotekama igre. Ugrađeni pogon: verzija iz preglednika, ne treba ništa dodatno.',
  es:'Juego original (beta): el ArmyOps.exe real mediante el entorno que la app instala con los archivos del juego. Motor integrado: la versión de navegador, no necesita nada más.',
  fr:'Jeu original (bêta) : le vrai ArmyOps.exe via l’environnement que l’app installe avec les fichiers du jeu. Moteur intégré : la version navigateur, rien de plus à installer.'},
 macEngineOriginal:{en:'Original game (beta)',pl:'Oryginalna gra (beta)',de:'Originalspiel (Beta)',nl:'Origineel spel (bèta)',cs:'Původní hra (beta)',hr:'Originalna igra (beta)',es:'Juego original (beta)',fr:'Jeu original (bêta)'},
 macEngineBuiltin:{en:'Built-in engine',pl:'Wbudowany silnik',de:'Eingebaute Engine',nl:'Ingebouwde engine',cs:'Vestavěný engine',hr:'Ugrađeni pogon',es:'Motor integrado',fr:'Moteur intégré'},
 macEngineMissing:{en:'The Mac runtime is not installed yet: it downloads with Game Files (about 140 MB).',pl:'Środowisko Mac nie jest jeszcze zainstalowane: pobiera się w Plikach gry (ok. 140 MB).',
  de:'Die Mac-Laufzeitumgebung ist noch nicht installiert: Sie lädt mit den Spieldateien (etwa 140 MB).',nl:'De Mac-runtime is nog niet geïnstalleerd: hij downloadt met Gamebestanden (ongeveer 140 MB).',
  cs:'Běhové prostředí pro Mac ještě není nainstalované: stáhne se s herními soubory (asi 140 MB).',hr:'Mac okruženje još nije instalirano: preuzima se s datotekama igre (oko 140 MB).',
  es:'El entorno para Mac aún no está instalado: se descarga con Archivos del juego (unos 140 MB).',fr:'L’environnement Mac n’est pas encore installé : il se télécharge avec Fichiers du jeu (environ 140 Mo).'},
 ncMacPrefix:{en:'Preparing the game',pl:'Przygotowanie gry',de:'Spiel wird vorbereitet',nl:'Spel voorbereiden',cs:'Příprava hry',hr:'Priprema igre',es:'Preparando el juego',fr:'Préparation du jeu'},
 ncMacPrefixHint:{en:'First start on this Mac: setting up the runtime (about 30 s, only once).',pl:'Pierwsze uruchomienie na tym Macu: konfiguracja środowiska (ok. 30 s, tylko raz).',
  de:'Erster Start auf diesem Mac: Laufzeitumgebung wird eingerichtet (etwa 30 s, nur einmal).',nl:'Eerste start op deze Mac: de runtime wordt ingericht (ongeveer 30 s, één keer).',
  cs:'První spuštění na tomto Macu: nastavení běhového prostředí (asi 30 s, jen jednou).',hr:'Prvo pokretanje na ovom Macu: postavljanje okruženja (oko 30 s, samo jednom).',
  es:'Primer inicio en este Mac: preparando el entorno (unos 30 s, solo una vez).',fr:'Premier lancement sur ce Mac : préparation de l’environnement (environ 30 s, une seule fois).'}});
function desktopMacEngine(){
 if(!DESKTOP?.engine?.available)return;let info=DESKTOP.engine,tries=0;
 const paint=()=>{const row=$('#macEngineRow');if(!row)return;row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===info.engine)));
  row.querySelector('.set-note').textContent=info.installed?'':t('macEngineMissing');};
 const add=()=>{const box=$('#setPanel-video .set-group');if(!box){if(++tries<40)setTimeout(add,500);return;}if($('#macEngineRow'))return paint();
  const row=el('div','srow-set');row.id='macEngineRow';row.dataset.key='macEngine';const text=el('div','set-text'),title=el('div','set-title');
  title.appendChild(i18nEl('span','set-label','macEngineLabel'));text.append(title,i18nEl('span','set-hint','macEngineHint'));
  const c=el('div','set-control'),seg=el('div','seg seg-wide');seg.setAttribute('role','group');seg.setAttribute('aria-label',t('macEngineLabel'));
  for(const [v,l] of [['original','macEngineOriginal'],['builtin','macEngineBuiltin']]){const b=i18nEl('button','btn',l);b.type='button';b.dataset.v=v;
   b.onclick=async()=>{info=await DESKTOP.setEngine(v).catch(()=>info)||info;paint();};seg.appendChild(b);}
  c.append(seg,el('p','set-note'));row.append(text,c);box.prepend(row);paint();};
 add();
 DESKTOP.onEngine?.(s=>{if(!s)return;info=s;paint();if(s.native!==!!DESKTOP.native&&!running&&!nativeOn)location.reload();});
 DESKTOP.onNative?.(s=>{if(s?.state==='mac-prefix')nativeCard('ncMacPrefix',t('ncMacPrefixHint'));});}
desktopMacEngine();
// Never a silent stop: any error on the way in (offline gate, server list, worker start) is shown (launchError).
async function launchGame(srv){if(DESKTOP&&(window.aaUpdReady||window.aaUpdNeeded)){const v=window.aaUpdReady||window.aaUpdNeeded;toast(t('updForcedJoin',{v}));
  if(window.aaUpdReady)DESKTOP.applyUpdate?.();else DESKTOP.update?.();return;}
 try{return await startGame(srv);}catch(e){console.error('launch',e);launchError(t('joinFailed',{e:String(e?.message||e).slice(0,160)}));
 if(running&&!gameRunning){$('#progressText').textContent=t('stopped');$('#progressDetail').textContent=String(e?.message||e).slice(0,300);$('#progressDetail').classList.remove('hidden');}}}
async function startGame(srv){
 if(running)return toast(t('joinRunning'));
 if(DESKTOP&&!running){if(!me){afterAuth='play';open('auth');return;}
  const g=await DESKTOP.gameFilesReady().catch(()=>null);
  if(g&&g.update){const st=$('#sdStatus'),msg=t('desktopUpdateRequired');if(st){st.textContent=msg;st.className='detail-status bad';}toast(msg);return;}
  if(g&&!g.ready){const st=$('#sdStatus'),msg=t('desktopFilesNeeded');if(st){st.textContent=msg;st.className='detail-status bad';}toast(msg);DESKTOP.openGameFiles();return;}}
 // Phone app / home-screen app: sign in, then the map's game files on the phone (offline-files.mjs), then play.
 if(OFFLINE?.enabled&&!running){if(!me){afterAuth='play';open('auth');return;}if(!await OFFLINE.gate(srv))return;}
 // One account, one seat: if the server still lists this account (previous session not closed yet), say so instead of
 // joining twice. The server frees the seat within 30 s after a crash or closed tab.
 if(srv&&srv.address&&me&&!running){try{const d=await api('servers');const live=d.servers.find(x=>srv.id?x.id===srv.id:x.address===srv.address);
  if(live&&(live.playerNames||[]).some(n=>String(n).toLowerCase()===me.username.toLowerCase())){const st=$('#sdStatus');const msg=t('stillOnServer');
   if(st){st.textContent=msg;st.className='detail-status bad';}toast(msg);return;}}catch{}}
 // AAO285 Desktop on Windows: the original game (ArmyOps.exe) starts in its own window, like a game from Steam; the
 // launcher stays open and follows it (desktop/src/native-game.js).
 if(DESKTOP?.native)return playNative(srv);
 if(MOBILE&&!localSettings().mobileSetup&&!running)await mobileFirstRun();
 const s={...DEFAULTS,...localSettings()};if(running)return toast(t('joinRunning'));{const r=launchRequirement();if(r)return launchError(t(r));}selectedTarget=srv;
 // phones: screen aspect x render scale (DEFAULTS above). It sat outside this function (d9bb0a9) and stopped the
 // launcher's start on every phone: Play online did nothing on iPhones (4 Nov).
 if(MOBILE)s.resolution=mobileResolution(s.renderScale);
 running=true;$('#playGo').disabled=true;startLoadingSlides(srv&&srv.mapPackage);
 // One loading screen from Join to the map: the download card stays up while the engine starts (its GPU check frame),
 // the original loading screens run and the map precaches; the game appears when it can be played (revealGame).
 reveal={wantMap:!!(new URLSearchParams(location.search).get('map')||srv.address||srv.mapPackage),entered:false,live:false,timer:0,server:!!srv.address};
 if(resolveMode(s.displayMode)==='fullscreen')$('#game').requestFullscreen?.().catch(()=>{});
 startDownload(srv);startIntro(s);
 const ini=await iniOverrides(s);if(!running)return;
 const sens=Number(/^MenuMouseSens=([0-9.]+)/m.exec(ini['User.ini']||'')?.[1]);if(sens>0)menuMouseSens=sens;
 const offscreen=screen.transferControlToOffscreen();
 // Game sound: OpenAL from the engine played through WebAudio (created during the Join click, so the browser allows it).
 gameAudio?.close();gameAudio=createAudioPlayer({volume:Number(s.masterVolume??1)*Number(s.effectsVolume??1)});gameAudio.resume();if(reveal.wantMap)gameAudio.hold();window.aaAudioState=()=>gameAudio?.state();
 worker=new Worker(new URL('../gpu-init-worker.mjs',import.meta.url),{type:'module'});worker.addEventListener('message',gameSessionMessage);
 worker.onmessage=({data})=>{
  if(data.status==='AUDIO'){gameAudio?.handle(data.ops);return;}
  if(data.status==='FRAME'){levelFrame(data);return;}
  if(data.status==='LOG'){if(data.line.startsWith('AAO INPUT ')||data.line.startsWith('AAO FLAG '))console.debug(data.line);recentLog.push(data.line);if(recentLog.length>120)recentLog.shift();if(!gameRunning)loadingStage(data.line);const lvl=/^Bringing Level (\w+)\.myLevel up for play/.exec(data.line);if(lvl&&lvl[1].toLowerCase()!=='entry'){stopMenuMusic();mapEntered=true;}if(mapEntered&&((lvl&&lvl[1].toLowerCase()==='entry')||/^Browse: Entry\.aao\?(disconnect|failed|closed)/i.test(data.line)))toOriginalMenu();(window.aaLog||=[]).push(data.line);if(window.aaLog.length>2000)window.aaLog.shift();if(/^AAPreLoginPage\.Opened\(\)/.test(data.line))lanPlay();if(/^Failed to obtain server list from MBS server/.test(data.line))onMasterServerFailure();return;}
  if(data.status==='FILES'){dl.bytes=data.bytes;dl.stored=data.stored||0;dl.file=data.name;dl.samples.push([performance.now(),data.bytes]);if(!gameRunning)renderDownload();return;}
  if(data.status==='EXEC'){(window.aaExec||=[]).push(data);return;}
  if(data.status==='SNAPSHOT'){snapWait?.(data.blob||null);return;}
  if(data.status==='RENDERER'){window.aaRenderer=data.renderer;return;}
  if(data.status==='GAMMA'){applyGamma(data);return;}
  if(data.status==='RUNNING'){loadStage('startingEngine',60,66);$('#progress').classList.add('engine');return;}
  if(data.status==='SIZE'){const was=gameSize;gameSize={width:data.width,height:data.height};$('#screen').style.aspectRatio=data.width+'/'+data.height;if(gameRunning&&(was.width!==data.width||was.height!==data.height))gameSizeChanged(data.width,data.height);return;}
  if(data.status==='LIVE'){if(!gameRunning)engineLive();trySkipEngineIntro();setGameStatus(data.ticksPerSecond);return;}
  if(data.status==='LIVE_STOPPED'||data.status==='FAIL'){if(!gameRunning)showGame();const msg=t('stopped')+': '+String(data.error||'');$('#gameStatus').classList.add('stopped');$('#gameStatus').textContent=msg.slice(0,120);
   stopDownloadTimer();$('#progressText').textContent=t('stopped');$('#progressDetail').textContent=msg.slice(0,300);$('#progressDetail').classList.remove('hidden');}
 };
 // Development only: launcher.html?map=Urban_Assault?listen starts straight on a map instead of the original menu.
 // Join game starts straight on the server's map (owner's decision: no splash or menu on the way in). Until the
 // dedicated server runs, the test server's map starts here as a local 2.8.5 Team Objective game; later this becomes
 // the server's address. Development: launcher.html?map=... overrides it.
 const devMap=new URLSearchParams(location.search).get('map')||(srv.address&&srv.listen===false?srv.address:srv.mapPackage?srv.mapPackage+(srv.gameClass?'?game='+srv.gameClass:'')+(srv.listen===false?'':'?listen'):'');
 // Join options as the original client sends them: the server password in the URL (staff get admin from the server on join).
 const joinOptions=srv.joinPassword?'?password='+srv.joinPassword.replace(/[?#\s]/g,''):'';
 // Regional server (docs/REGIONS.md): the game socket goes to that node's relay with a ticket that names this account there.
 let netTicket='';if(srv.relay&&me){try{netTicket=(await api('net-ticket')).ticket||'';}catch(e){toast(t('errSessionExpired'));return;}}
 worker.postMessage({canvas:offscreen,live:true,relay:srv.relay||'',netTicket,serverName:String(srv?.name||'').slice(0,80),preloadMap:srv.mapPackage||(devMap?String(devMap).split('?')[0]:''),audio:new URLSearchParams(location.search).get('audio')!=='0',map:devMap?devMap+joinOptions:devMap,ini,renderer:new URLSearchParams(location.search).get('renderer')||autoRenderer(s.renderer),fpsLimit:s.fpsLimit==='auto'?0:Number(s.fpsLimit),displayPaced:MOBILE},[offscreen]);
 presence('game');}
let selectedTarget=null;

// Download panel (design 06). Files are fetched the first time the engine opens them, so the total is unknown up front:
// the bar is determinate only when the previous successful start recorded its size (localStorage aaLoadBytes: bytes
// downloaded plus bytes the browser already had). 'Downloaded' and the speed count the network only; pages kept in the
// browser store (page-store.mjs) and code answered from the HTTP cache show as loaded from the browser.
const dl={bytes:0,stored:0,file:'',samples:[],expected:0,timer:0};
const nf=(v,d=0)=>new Intl.NumberFormat(loc(),{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
const mb=b=>{const m=b/1048576;return nf(m,m<100?1:0);};
function startDownload(srv){Object.assign(dl,{bytes:0,stored:0,file:'',samples:[[performance.now(),0]],expected:Number(localStorage.getItem('aaLoadBytes'))||0});
 if(hubOn)leaveHub();else closeAll();$('#home').classList.add('hidden');$('#pageView').classList.add('hidden');document.body.classList.remove('paging');$('#download').classList.remove('hidden');
 $('#progressText').textContent=t(dl.expected?'ldReadFiles':'downloading_game_files');
 $('#progressDetail').classList.add('hidden');startLoadBand(srv);
 // Ask the browser to keep the stored game files under storage pressure (Chrome decides silently, Safari allows).
 navigator.storage?.persisted?.().then(p=>p||navigator.storage.persist()).catch(()=>{});
 stopDownloadTimer();dl.timer=setInterval(renderDownload,500);renderDownload();$('#dlCancel').focus();}
function stopDownloadTimer(){clearInterval(dl.timer);dl.timer=0;clearInterval(ld.timer);ld.timer=0;}
// Map loading band (owner 9 Nov 2026: "nie loading tylko informuj co tam sie dzieje i zeby ladnie procenciki szly").
// One percentage for the whole way in: game files (bytes against the last load's total, when known) and the engine's
// own stages (its log lines, the same stages the original game's loading bar walks through). The number never goes
// back; between two stages it creeps towards the next one, so it keeps moving while a big file loads.
const ld={target:0,cap:4,shown:0,timer:0,stage:'',stagePct:-1};
function loadModeKey(srv){if(!srv)return '';if(srv.id==='training')return 'ldModeTraining';if(srv.id==='freeroam')return 'ldModeFreeRoam';
 if(srv.match||srv.kind==='match')return 'ldModeRanked';return {ffa:'ldModeDeathmatch',coop:'ldModeCoop',es2:'ldModeEs2'}[srv.kind]||(srv.address?'ldModeClassic':'');}
// key: the stage text (or '' to keep it); pct: where this stage starts; next: where the following one starts (the creep
// stays below it). Stages never move the number back.
function loadStage(key,pct,next){if(key&&pct>=ld.stagePct){ld.stage=key;ld.stagePct=pct;$('#progressText').textContent=t(key);}
 ld.target=Math.max(ld.target,pct);ld.cap=pct>=100?100:Math.max(ld.cap,Math.min(99,next??pct+4));paintLoad();}
function paintLoad(){
 // quick catch-up to the stage reached, then a slow creep towards the next stage (about 1 % of the gap per 100 ms)
 if(ld.shown<ld.target)ld.shown+=Math.max(0.6,(ld.target-ld.shown)*0.22);
 else if(ld.shown<ld.cap-0.5)ld.shown+=(ld.cap-0.5-ld.shown)*0.012;
 ld.shown=Math.min(ld.shown,ld.cap>=100?100:ld.cap-0.5);const p=Math.max(0,Math.floor(ld.shown));
 const bar=$('#progressBar'),pc=$('#dlPct'),tr=$('#progressTrack');if(!bar)return;
 bar.style.width=Math.max(0.4,ld.shown)+'%';if(pc.textContent!==p+'%')pc.textContent=p+'%';
 tr.setAttribute('aria-valuenow',String(p));tr.setAttribute('aria-valuetext',p+'% · '+$('#progressText').textContent);}
function startLoadBand(srv){Object.assign(ld,{target:0,cap:4,shown:0,stage:'',stagePct:-1});clearInterval(ld.timer);ld.timer=setInterval(paintLoad,100);
 $('#dlMap').textContent=srv?.map||'';const mk=loadModeKey(srv);$('#dlMode').textContent=mk?t(mk):'';
 const name=String(srv?.name||'');$('#dlServer').textContent=name&&name!==srv?.map?name:'';$('#progress').classList.remove('engine');
 document.body.classList.add('loading-map');paintLoad();}
function stopLoadBand(){clearInterval(ld.timer);ld.timer=0;document.body.classList.remove('loading-map');}
Object.assign(EXTRA,{
 ldModeClassic:{en:'Classic',pl:'Classic',de:'Classic',nl:'Classic',cs:'Classic',hr:'Classic',es:'Clásico',fr:'Classique'},
 ldModeDeathmatch:{en:'Deathmatch',pl:'Deathmatch',de:'Deathmatch',nl:'Deathmatch',cs:'Deathmatch',hr:'Deathmatch',es:'Deathmatch',fr:'Deathmatch'},
 ldModeCoop:{en:'Co-op',pl:'Co-op',de:'Koop',nl:'Co-op',cs:'Kooperace',hr:'Co-op',es:'Cooperativo',fr:'Coop'},
 ldModeEs2:{en:'ES2',pl:'ES2',de:'ES2',nl:'ES2',cs:'ES2',hr:'ES2',es:'ES2',fr:'ES2'},
 ldModeRanked:{en:'Ranked match',pl:'Mecz rankingowy',de:'Ranglistenspiel',nl:'Ranked wedstrijd',cs:'Hodnocený zápas',hr:'Rangirani meč',es:'Partida clasificatoria',fr:'Match classé'},
 ldModeTraining:{en:'Training',pl:'Trening',de:'Training',nl:'Training',cs:'Výcvik',hr:'Obuka',es:'Entrenamiento',fr:'Entraînement'},
 ldModeFreeRoam:{en:'Free roam',pl:'Swobodny spacer',de:'Freies Erkunden',nl:'Vrij rondlopen',cs:'Volný pohyb',hr:'Slobodno kretanje',es:'Exploración libre',fr:'Exploration libre'},
 ldReadFiles:{en:'Reading game files',pl:'Wczytywanie plików gry',de:'Spieldateien werden gelesen',nl:'Gamebestanden lezen',cs:'Načítání herních souborů',hr:'Čitanje datoteka igre',es:'Leyendo archivos del juego',fr:'Lecture des fichiers du jeu'},
 ldLoadLevel:{en:'Loading the map',pl:'Wczytywanie mapy',de:'Karte wird geladen',nl:'Kaart laden',cs:'Načítání mapy',hr:'Učitavanje mape',es:'Cargando el mapa',fr:'Chargement de la carte'},
 ldScripts:{en:'Starting the map',pl:'Uruchamianie mapy',de:'Karte wird gestartet',nl:'Kaart starten',cs:'Spouštění mapy',hr:'Pokretanje mape',es:'Iniciando el mapa',fr:'Démarrage de la carte'},
 ldActors:{en:'Placing soldiers and objects',pl:'Rozmieszczanie żołnierzy i obiektów',de:'Soldaten und Objekte werden platziert',nl:'Soldaten en objecten plaatsen',cs:'Rozmisťování vojáků a objektů',hr:'Postavljanje vojnika i objekata',es:'Colocando soldados y objetos',fr:'Placement des soldats et des objets'},
 ldView:{en:'Preparing the view',pl:'Przygotowanie widoku',de:'Ansicht wird vorbereitet',nl:'Beeld voorbereiden',cs:'Příprava zobrazení',hr:'Priprema prikaza',es:'Preparando la vista',fr:'Préparation de la vue'},
 ldTextures:{en:'Loading textures and models',pl:'Wczytywanie tekstur i modeli',de:'Texturen und Modelle werden geladen',nl:'Texturen en modellen laden',cs:'Načítání textur a modelů',hr:'Učitavanje tekstura i modela',es:'Cargando texturas y modelos',fr:'Chargement des textures et modèles'},
 ldReady:{en:'Ready',pl:'Gotowe',de:'Bereit',nl:'Klaar',cs:'Připraveno',hr:'Spremno',es:'Listo',fr:'Prêt'}});
function renderDownload(){const now=performance.now();while(dl.samples.length>2&&now-dl.samples[1][0]>3000)dl.samples.shift();
 const [t0,b0]=dl.samples[0],span=(now-t0)/1000,speed=span>0.4?(dl.bytes-b0)/span:0;
 const done=dl.bytes+dl.stored;$('.dl-foot p').textContent=dl.stored>(1<<20)?t('fromBrowser',{n:mb(dl.stored)}):t('files_are_stored_in_your_browser_next_launch_wil');
 if(dl.expected){const f=Math.min(1,done/dl.expected);
  // files are read until the map has loaded: before the engine runs they fill 2..58 %, afterwards they only push
  if(!ld.stage||ld.stage==='ldReadFiles'||ld.stage==='downloading_game_files')loadStage('',Math.floor(2+56*f),Math.min(58,Math.floor(2+56*f)+6));
  else loadStage('',Math.min(ld.cap-1,Math.floor(96*f)));
  const left=Math.max(0,dl.expected-done);$('#dlLeft').textContent=speed>1024&&left>1048576?t('about')+Math.max(1,Math.round(left/speed))+' s':'';}
 else{if(!ld.stage||ld.stage==='downloading_game_files')loadStage('',2,58);$('#dlLeft').textContent=t('firstStart');}
 $('#dlBytes').textContent=dl.bytes>0?mb(dl.bytes)+' MB':'';$('#dlSpeed').textContent=speed>1024?nf(speed/1048576,1)+' MB/s':'';
 $('#dlFile').textContent=dl.file?String(dl.file).replace(/^(\.\.?\/)+/,'').replace(/^.*?\b(Maps|System|Textures|StaticMeshes|Sounds|Music|Animations|Karma|Help)\//i,'$1/'):'';}
// Cancel: stop the worker and go back to the server browser. The canvas was handed to the worker, so it is replaced.
$('#dlCancel').onclick=()=>{stopLoadingSlides();stopDownloadTimer();stopLoadBand();stopMenuMusic();if(introState==='playing'){introState='done';$('#introVideo').pause();$('#introOverlay').classList.add('hidden');}gameAudio?.close();gameAudio=null;if(worker){worker.terminate();worker=null;}running=false;lanPlayed=false;enterCount=0;
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 const fresh=screen.cloneNode(false);screen.replaceWith(fresh);bindScreen(fresh);
 $('#download').classList.add('hidden');$('#home').classList.remove('hidden');presence('launcher');open('play');refreshServers();};
// The player is already signed in by the launcher, so the original pre-login page continues through its own LAN PLAY
// button. The menu cursor follows mouse deltas: push it into the top-left corner (it clamps there), then move it onto
// the button (AAPreLoginPage LAN PLAY at 709,341 in the 1024x768 menu) and click in separate frames.
let lanPlayed=false,menuMouseSens=1.25;const LAN_PLAY={x:709,y:341};
async function lanPlay(){if(lanPlayed||!worker)return;lanPlayed=true;await new Promise(r=>setTimeout(r,1500));await menuClick(LAN_PLAY.x,LAN_PLAY.y);}
// Game bar (design 07): "Game running · N fps", server · map, Fullscreen, Exit.
const fpsTier=f=>f>=50?'good':f>=30?'ok':'low';
function setGameStatus(fps){lastFps=fps||lastFps;const st=$('#gameStatus');st.classList.remove('stopped');st.textContent=t('ready');const set=localSettings();
 if(fps&&set.fpsBar!==false){st.append(' · ');const f=document.createElement('span');f.className='fps '+fpsTier(fps);f.textContent=fps+' fps';st.appendChild(f);}
 // On-screen counter (corner of the game, stays visible in fullscreen and on phones).
 const o=$('#fpsCounter');if(!o)return;const show=!!fps&&set.fpsOverlay!==false;o.classList.toggle('hidden',!show);
 if(show){o.className='fps-overlay '+fpsTier(fps);const n=el('span','fps-num',String(Math.round(fps))),u=el('span','fps-unit','FPS');o.replaceChildren(n,u);}}
let touchUI=null;
// Phones and tablets: on-screen stick, look area and buttons press the game's own bindings (touch-controls.mjs). The HUD
// layout (positions, sizes, opacity, presets, look/aim/gyro speed) is kept in the account settings (touchLayout) and in
// localStorage (aaTouchLayout) for guests and as a fallback.
const touchText=k=>t(k);
function savedTouchLayout(){if(me?.settings?.touchLayout)return me.settings.touchLayout;try{return JSON.parse(localStorage.getItem('aaTouchLayout')||'null');}catch{return null;}}
async function saveTouchLayout(l,quiet){try{localStorage.setItem('aaTouchLayout',JSON.stringify(l));}catch{}
 if(me){try{await api('settings',{touchLayout:l});await refreshMe();}catch(e){console.warn('touch layout not saved',e.message);}}if(!quiet)toast(t('tcSaved'));}
function startTouchControls(){if(touchUI||!wantsTouchControls())return;document.body.classList.add('touch-play');
 touchUI=attachTouchControls({host:$('.game-stage'),send:m=>send(m),t:touchText,layout:savedTouchLayout(),onSave:saveTouchLayout,
  exec:c=>worker?.postMessage({kind:'exec',command:c,id:Date.now()}),
  // Original menus (Esc menu, team / class pages): a tap clicks there (cursor glides to the point, as menuClick does).
  menuTap:(cx,cy)=>{const r=screen.getBoundingClientRect();if(!r.width)return;menuClick(Math.round((cx-r.left)*gameSize.width/r.width),Math.round((cy-r.top)*gameSize.height/r.height));}});
 window.aaTouch=touchUI;}
// HUD editor: on the running game's HUD, or (Settings > Controls outside the game) on a preview over the launcher.
function openTouchEditor(){if(touchUI&&gameRunning){closeAll();touchUI.edit();return;}
 const host=el('div','touch-preview');document.body.appendChild(host);hideOverlays();
 const ui=attachTouchControls({host,send:()=>{},t:touchText,layout:savedTouchLayout(),onSave:saveTouchLayout,fullscreen:false});
 ui.edit({onClose:()=>{ui.remove();host.remove();}});window.aaTouchPreview=ui;}
let reveal={wantMap:false,entered:false,live:false,timer:0,server:false};
// Engine running: without a map to enter (original menu) it shows at once; otherwise the card says what happens next.
function engineLive(){if(reveal.live)return;reveal.live=true;if(!reveal.wantMap)return revealGame();
 loadStage(reveal.server?'connectingServer':'ldLoadLevel',66,74);
 clearTimeout(reveal.timer);reveal.timer=setTimeout(revealGame,180000);}// never stuck behind the card
// Original log lines mark the stages: "Bringing Level <map>" (not Entry) starts the map, "Finished precaching textures"
// ends its loading (on a server after the connection), then the worker reports the map's first presented frames
// (FRAME, gpu-init-worker.mjs). The game shows at the first of them, fading in over the loading card, and the game
// sound (held since Join, audio-player.mjs hold/release) fades in with it, so picture and sound start together.
// Servers no longer make the client wait for the gone auth servers (aa-server.mjs bRequireAuthorization=False), so
// nothing is tied to "Authorization complete" any more. Safety fallbacks: 15 s after precaching, 20 s (local map) /
// 90 s (server) after the map started loading.
const REVEAL_FADE_MS=320;
function loadingStage(line){if(!reveal.wantMap)return;
 const lvl=/^Bringing Level (\w+)\.myLevel up for play/.exec(line);
 const later=ms=>{clearTimeout(reveal.timer);reveal.timer=setTimeout(revealGame,ms);};
 // the map's package load (after the connection; Entry loads first and does not count)
 if(!reveal.entered&&reveal.live&&/^LoadMap: /.test(line)&&!/^LoadMap: [^?]*\bEntry\b/i.test(line))loadStage('ldLoadLevel',70,78);
 if(lvl&&lvl[1].toLowerCase()!=='entry'&&!reveal.entered){reveal.entered=true;loadStage('preparingMap',78,81);later(reveal.server?90000:20000);}
 if(reveal.entered&&!reveal.precached){
  if(/^Initialize scripting/.test(line))loadStage('ldScripts',81,84);
  else if(/^Sorting actors/i.test(line))loadStage('ldActors',84,88);
  else if(/^Processing antiportals/.test(line))loadStage('ldView',88,91);
  else if(/^completed loading/.test(line))loadStage('ldTextures',91,95);
  else if(/^Finished precaching geometry/.test(line))loadStage('',95,97);}
 if(reveal.entered&&!reveal.precached&&/^Finished precaching textures/.test(line)){reveal.precached=true;loadStage(reveal.server?'joiningServer':'ldReady',97,99);later(15000);}}
// First presented frame of the map (n counts the frames after its precache line): the picture is on the canvas.
function levelFrame(){if(!reveal.wantMap||!reveal.precached||gameRunning)return;revealGame();}
function revealGame(){clearTimeout(reveal.timer);if(gameRunning)return;loadStage('ldReady',100);if(dl.bytes+dl.stored)localStorage.setItem('aaLoadBytes',String(dl.bytes+dl.stored));
 const g=$('#game');g.style.transition='none';g.style.opacity='0';showGame(true);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{g.style.transition=`opacity ${REVEAL_FADE_MS}ms ease`;g.style.opacity='1';}));
 setTimeout(leaveLoadingView,REVEAL_FADE_MS+60);}
// The loading card and slideshow stay under the fading-in game until the fade ends (crossfade, not via black).
function leaveLoadingView(){stopLoadingSlides();stopLoadBand();$('#download').classList.add('hidden');document.body.classList.add('playing');$('#home').classList.add('hidden');}
function showGame(crossfade){if(gameRunning)return;gameRunning=true;if(serverSession())setTimeout(()=>{kfUI?.start();voiceUI?.start();},0);gameAudio?.release(REVEAL_FADE_MS);startTouchControls();phoneIdle();closeAll();stopDownloadTimer();if(!crossfade)leaveLoadingView();$('#game').classList.remove('hidden');$('#screen').focus();
 const srv=selectedTarget||servers.find(x=>x.id===selectedServer);$('#gameServer').textContent=srv?srv.name+' · '+srv.map:'';setGameStatus(0);
 $('#gameHint').innerHTML=t('mouseHint');enterCount=2;setTimeout(()=>{$('#gameHint').textContent='';},8000);}
// Opening intro and menu music (owner's decision). The engine's own Bink intro (Movies/m_bink_aasf_intro.bik) does not
// render yet, so the launcher plays the opening (owner's recording, 0:01-0:20) over the loading game, skips the engine's
// intro with one Enter, then plays the original menu theme (Music/USArmyMainThemeBoostEQ256.ogg, falling back to the
// owner's mp3) from the splash through the menus until a map is entered. Media files stay out of git (local-media).
// The intro is switched off (owner's decision, 2026-11-01); files and code stay ready in case it is wanted again.
const INTRO_ENABLED=false;
const INTRO={src:'launcher/local-media/intro.mp4',start:1,end:20};
const MENU_MUSIC=['raw-files/Music/USArmyMainThemeBoostEQ256.ogg','launcher/local-media/theme.mp3'];
let introState='none',menuMusic=null,engineIntroSkip='none';
const devMapMode=()=>!!new URLSearchParams(location.search).get('map');
const musicVolume=s=>Math.max(0,Math.min(1,Number(s.masterVolume??1)*Number(s.musicVolume??1)));
function startIntro(s){if(!INTRO_ENABLED){startMenuMusic(s);return;}if(devMapMode())return;const o=$('#introOverlay'),v=$('#introVideo');introState='playing';o.classList.remove('hidden');
 v.muted=false;v.volume=musicVolume(s);v.src=INTRO.src+'#t='+INTRO.start+','+INTRO.end;
 const done=()=>endIntro(s);v.ontimeupdate=()=>{if(v.currentTime>=INTRO.end-0.05)done();};v.onended=done;v.onerror=done;v.onpause=()=>{if(v.currentTime>=INTRO.end-0.3)done();};
 o.onclick=done;v.play().catch(()=>{v.muted=true;v.play().catch(done);});}
function endIntro(s){if(introState!=='playing')return;introState='done';const v=$('#introVideo');v.onpause=null;v.pause();v.removeAttribute('src');v.load();
 $('#introOverlay').classList.add('hidden');startMenuMusic(s);skipEngineIntro();}
document.addEventListener('keydown',e=>{if(introState==='playing'&&['Enter','Escape','Space'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();endIntro({...DEFAULTS,...localSettings()});}},true);
// One Enter to the game skips its intro page once the engine runs (only if the player has not pressed Enter yet).
function skipEngineIntro(){if(engineIntroSkip!=='none'||enterCount>0)return;engineIntroSkip='pending';trySkipEngineIntro();}
function trySkipEngineIntro(){if(engineIntroSkip!=='pending'||!worker||!gameRunning)return;engineIntroSkip='done';
 setTimeout(()=>{if(enterCount>0)return;send({kind:'key',code:'Enter',down:true,repeat:false});setTimeout(()=>send({kind:'key',code:'Enter',down:false}),120);enterCount=1;$('#gameHint').textContent=t('enterHint2');},4000);}
function startMenuMusic(s){if(menuMusic)return;const a=new Audio();a.loop=true;a.volume=musicVolume(s);let i=0;
 const next=()=>{if(i>=MENU_MUSIC.length)return;a.src=MENU_MUSIC[i++];a.play().catch(()=>{});};a.onerror=next;next();menuMusic=a;
 menuMusic.muteInBackground=s.muteInBackground!==false;}
function stopMenuMusic(){if(!menuMusic)return;const a=menuMusic;menuMusic=null;let v=a.volume;const timer=setInterval(()=>{v=Math.max(0,v-0.06);a.volume=v;if(v<=0){clearInterval(timer);a.pause();a.removeAttribute('src');}},80);}
// If the browser blocked playback (no user gesture yet), the next click or key starts the music.
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{if(menuMusic&&menuMusic.paused&&!document.hidden)menuMusic.play().catch(()=>{});},true);
window.aaMusicState=()=>menuMusic?{src:menuMusic.currentSrc.split('/').pop(),paused:menuMusic.paused,time:+menuMusic.currentTime.toFixed(1),volume:menuMusic.volume}:null;
document.addEventListener('visibilitychange',()=>{if(!menuMusic||!menuMusic.muteInBackground)return;if(document.hidden)menuMusic.pause();else menuMusic.play().catch(()=>{});});

// Profile settings (account menu): picture, player name, country, password; game settings live in the menu on the left.
function psMessage(ok,text){$('#psOk').classList.toggle('hidden',!ok);$('#psAlert').classList.toggle('hidden',ok);if(ok)$('#psOkText').textContent=text;else $('#psError').textContent=text;}
function loadProfileSettings(){if(!me)return;$('#psOk').classList.add('hidden');$('#psAlert').classList.add('hidden');paintAvatar($('#psAvatar'),me);
 $('#psBanner').style.backgroundImage=me.banner?'url("'+me.banner+'")':'';$('#psBannerRemove').disabled=!me.banner;$('#psName').value=me.username;
 psCountryPick.value=me.country||'';paintRenameLimit();$('#psCurrent').value='';$('#psNew').value='';$('#psCurrent').classList.toggle('hidden',!me.hasPassword);
 $('#psPasswordLabel').textContent=t(me.hasPassword?'changePassword':'setPassword');const names=(me.linked||[]).map(p=>p==='google'?'Google':p==='discord'?'Discord':p);
 $('#psLinked').textContent=me.hasPassword?t('linkedWith',{p:names.length?' + '+names.join(', '):''}):t('linkedOnly',{p:names.join(', ')||'-'});$('#psAvatarRemove').disabled=!me.avatar;paintEmail();paintLinkButtons();}
$('#psAvatarPick').onclick=()=>$('#avatarFile').click();
// Email (mail.py): add or change with a 6-digit code, confirm link again, remove; optional mails on / off.
function paintEmail(){const s=me?.emailState||{email:me?.email||'',verified:false};
 $('#psEmailState').textContent=!s.email?t('psEmailNone'):s.verified?t('psEmailOk',{e:s.email}):t('psEmailUnverified',{e:s.email});
 $('#psEmail').value='';$('#psCodeRow').classList.toggle('hidden',!s.pending);$('#psEmailResend').classList.toggle('hidden',!s.email||s.verified||!me?.mailOn);$('#psEmailRemove').classList.toggle('hidden',!s.email);
 $('#psMailSocial').checked=me?.settings?.mailSocial!==false;$('#psMailProgress').checked=me?.settings?.mailProgress!==false;$('#psMailNews').checked=me?.settings?.mailNews!==false;
 $('#psEmailSend').disabled=!me?.mailOn;$('#psEmail').disabled=!me?.mailOn;if(!me?.mailOn)$('#psEmailState').textContent+=' '+t('mailUnavailable');}
$('#psEmailForm').onsubmit=async e=>{e.preventDefault();const v=$('#psEmail').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))return psMessage(false,t('psEmailBad'));
 try{const r=await api('email',{email:v});$('#psCodeRow').classList.remove('hidden');$('#psCode').value='';$('#psCode').focus();psMessage(true,t('psEmailSent',{e:r.pending}));}catch(err){psMessage(false,err.message);}};
$('#psCodeOk').onclick=async()=>{const c=$('#psCode').value.replace(/\D/g,'');if(c.length!==6)return;
 try{await api('email/confirm',{code:c});await refreshMe();paintEmail();psMessage(true,t('psEmailDone'));}catch(err){psMessage(false,err.message);}};
$('#psEmailResend').onclick=async()=>{try{const r=await api('email/resend',{});psMessage(r.status==='queued',r.status==='queued'?t('psEmailResent'):t('mailUnavailable'));}catch(err){psMessage(false,err.message);}};
$('#psEmailRemove').onclick=async()=>{try{await api('email/remove',{});await refreshMe();paintEmail();psMessage(true,t('saved'));}catch(err){psMessage(false,err.message);}};
for(const [id,k] of [['psMailSocial','mailSocial'],['psMailProgress','mailProgress'],['psMailNews','mailNews']])$('#'+id).onchange=async e=>{try{await api('settings',{[k]:e.target.checked});await refreshMe();psMessage(true,t('saved'));}catch(err){e.target.checked=!e.target.checked;psMessage(false,err.message);}};
// Forgot password: the same answer whether or not the account exists; the link opens #/reset/<token>.
$('#forgotForm').onsubmit=async e=>{e.preventDefault();const who=$('#forgotWho').value.trim();if(!who)return;const box=$('#forgotAlert');
 try{await api('password/forgot',{who});box.className='alert ok-alert';$('#forgotMsg').textContent=t('forgotSent');}catch(err){box.className='alert';$('#forgotMsg').textContent=err.message;}box.classList.remove('hidden');};
let resetToken=null;
async function openReset(tok){resetToken=tok;history.replaceState(null,'',location.pathname);open('reset');$('#resetAlert').classList.add('hidden');$('#resetForm').reset();
 try{const r=await api('password/reset?t='+encodeURIComponent(tok));$('#resetNote').textContent=t('resetNote',{n:r.username});$('#resetForm').classList.remove('hidden');}
 catch(err){$('#resetNote').textContent=err.message+' ';const a=el('a','',t('forgotSend'));a.href='#';a.dataset.open='forgot';$('#resetNote').appendChild(a);$('#resetForm').classList.add('hidden');}}
$('#resetForm').onsubmit=async e=>{e.preventDefault();const a=$('#resetNew').value,b=$('#resetRepeat').value,fail=m=>{$('#resetMsg').textContent=m;$('#resetAlert').className='alert';};
 if(a.length<8)return fail(t('at_least_8_characters'));if(a!==b)return fail(t('resetMismatch'));
 try{await api('password/reset',{token:resetToken,password:a});resetToken=null;me=null;await refreshMe();toast(t('resetDone'));open('auth');}catch(err){fail(err.message);}};
$('#psAvatarRemove').onclick=async()=>{try{await api('avatar',{avatar:null});await refreshMe();loadProfileSettings();psMessage(true,t('saved'));}catch(err){psMessage(false,err.message);}};
// Profile banner (owner, 7 Nov 2026): the strip at the top of the personnel jacket, cropped to 1200 x 300 (4:1), JPEG
$('#psBannerPick').onclick=()=>$('#bannerFile').click();
$('#bannerFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 const img=await createImageBitmap(file);const c=document.createElement('canvas');c.width=1200;c.height=300;const s=Math.min(img.width/1200,img.height/300),w=1200*s,h=300*s;
 c.getContext('2d').drawImage(img,(img.width-w)/2,(img.height-h)/2,w,h,0,0,1200,300);
 try{await api('banner',{banner:c.toDataURL('image/jpeg',.82)});await refreshMe();loadProfileSettings();psMessage(true,t('saved'));}catch(err){psMessage(false,err.message);}};
$('#psBannerRemove').onclick=async()=>{try{await api('banner',{banner:null});await refreshMe();loadProfileSettings();psMessage(true,t('saved'));}catch(err){psMessage(false,err.message);}};
// Name change: once per 24 hours (the server enforces it; /api/me and a refused rename say when it is possible again).
const fmtLeft=ms=>{const mins=Math.max(1,Math.ceil(ms/60000)),h=Math.floor(mins/60),m=mins%60;return h?t('durHM',{h,m}):t('durM',{m});};
function paintRenameLimit(){if(!me)return;const left=(me.nextRenameAt||0)*1000-Date.now(),wait=left>0;
 $('#psName').disabled=wait;$('#psNameSave').disabled=wait;const w=$('#psNameWait');w.classList.toggle('hidden',!wait);if(wait)w.textContent=t('renameWait',{t:fmtLeft(left)});}
setInterval(()=>{if(!$('#profileSettingsOverlay').classList.contains('hidden'))paintRenameLimit();},20000);
$('#psNameForm').onsubmit=async e=>{e.preventDefault();const name=$('#psName').value.trim();if(name===me.username)return;if(!NAME_RE.test(name))return psMessage(false,t('nameRule'));
 try{await api('rename',{username:name});await refreshMe();loadProfileSettings();psMessage(true,t('saved'));}
 catch(err){if(err.status===429&&err.data?.nextRenameAt){me.nextRenameAt=err.data.nextRenameAt;$('#psName').value=me.username;paintRenameLimit();return psMessage(false,t('renameWait',{t:fmtLeft(me.nextRenameAt*1000-Date.now())}));}psMessage(false,nameError(err));}};
// Country picker with flags (the server browser's drop-down style), searchable and keyboard driven:
// Enter/Space/arrows open it, typing filters, arrows move, Enter picks, Esc closes.
function countryPicker(root,labelId){root.classList.add('pick','cpick');
 const btn=el('button','input pick-btn');btn.type='button';btn.id=root.id+'Btn';btn.setAttribute('aria-haspopup','listbox');btn.setAttribute('aria-expanded','false');if(labelId)btn.setAttribute('aria-labelledby',labelId+' '+btn.id);
 const pop=el('div','pick-pop countries cpick-pop hidden'),q=el('input','input cpick-q'),list=el('div','cpick-list');list.id=root.id+'List';list.setAttribute('role','listbox');
 q.type='search';q.autocomplete='off';q.spellcheck=false;q.setAttribute('role','combobox');q.setAttribute('aria-controls',list.id);q.setAttribute('aria-expanded','true');q.setAttribute('aria-autocomplete','list');
 pop.append(q,list);root.replaceChildren(btn,pop);let value='',items=[],active=-1;
 const fold=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const paint=()=>{btn.replaceChildren();if(value)btn.append(flagImg(value,''),el('span','pk-t',countryName(value)));else btn.append(el('span','pk-t',t('chooseCountry')));btn.append(el('i','pk-caret'));};
 const setActive=i=>{active=Math.min(items.length-1,Math.max(0,i));[...list.children].forEach((o,k)=>o.classList.toggle('act',k===active));const o=items.length?list.children[active]:null;
  if(o){q.setAttribute('aria-activedescendant',o.id);o.scrollIntoView({block:'nearest'});}else q.removeAttribute('aria-activedescendant');};
 const build=()=>{const s=fold(q.value.trim());let en=null;try{en=lang!=='en'&&new Intl.DisplayNames(['en'],{type:'region'});}catch{}// English names match too
  // Best matches first: the name starts with the text, then a word in it does, then it is anywhere (also the English name or the code).
  const score=([c,n])=>{if(!s)return 0;const f=fold(n),e=en?fold(en.of(c.toUpperCase())||''):'';if(c===s||f.startsWith(s)||e.startsWith(s))return 1;
   if((' '+f).includes(' '+s)||(' '+e).includes(' '+s))return 2;return f.includes(s)||e.includes(s)?3:0;};
  items=countryList().map(x=>[x,score(x)]).filter(([,k])=>!s||k).sort((a,b)=>a[1]-b[1]).map(([x])=>x);list.replaceChildren();
  for(const [c,n] of items){const o=el('div','pk-opt'+(c===value?' on':''));o.id=list.id+'-'+c;o.setAttribute('role','option');o.setAttribute('aria-selected',String(c===value));
   const f=flagImg(c,'');f.loading='lazy';o.append(f,el('span','pk-name',n));o.onmousedown=e=>e.preventDefault();o.onclick=()=>choose(c);list.appendChild(o);}
  if(!items.length)list.appendChild(el('div','cpick-none',t('noCountryMatch')));setActive(s?0:Math.max(0,items.findIndex(([c])=>c===value)));};
 const place=()=>{// open downwards, or upwards when the window (it scrolls and clips) has more room above
  const r=btn.getBoundingClientRect(),c=root.closest('.window')?.getBoundingClientRect()||{top:0,bottom:innerHeight};
  const below=Math.min(c.bottom,innerHeight)-r.bottom-14,above=r.top-Math.max(c.top,0)-14,up=below<300&&above>below;
  pop.classList.toggle('up',up);list.style.maxHeight=Math.max(140,Math.min(280,(up?above:below)-70))+'px';};
 const openP=()=>{q.placeholder=t('searchCountry');q.setAttribute('aria-label',t('searchCountry'));place();pop.classList.remove('hidden');btn.setAttribute('aria-expanded','true');q.value='';build();q.focus();};
 const closeP=focus=>{if(pop.classList.contains('hidden'))return;pop.classList.add('hidden');btn.setAttribute('aria-expanded','false');if(focus)btn.focus();};
 const choose=c=>{value=c;paint();closeP(true);root.dispatchEvent(new Event('change'));};
 btn.onclick=e=>{e.stopPropagation();pop.classList.contains('hidden')?openP():closeP();};
 btn.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openP();}else if(e.key.length===1&&/\S/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();openP();q.value=e.key;build();}};
 q.oninput=build;
 q.onkeydown=e=>{const k=e.key;if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();setActive(active+(k==='ArrowDown'?1:-1));}else if(k==='PageDown'||k==='PageUp'){e.preventDefault();setActive(active+(k==='PageDown'?8:-8));}
  else if(k==='Enter'){e.preventDefault();if(items[active])choose(items[active][0]);}else if(k==='Escape'){e.preventDefault();e.stopPropagation();closeP(true);}else if(k==='Tab')closeP();};
 document.addEventListener('click',e=>{if(!root.contains(e.target))closeP();});paint();
 return {get value(){return value;},set value(c){value=c||'';paint();},refresh:paint};}
psCountryPick=countryPicker($('#psCountryPick'),'psCountryLabel');
$('#psCountryForm').onsubmit=async e=>{e.preventDefault();const c=psCountryPick.value;if(!c)return psMessage(false,t('countryRequired'));
 try{await api('country',{country:c});await refreshMe();psMessage(true,t('saved'));}catch(err){psMessage(false,err.message);}};
$('#psPasswordForm').onsubmit=async e=>{e.preventDefault();const n=$('#psNew').value;if(n.length<8)return psMessage(false,t('at_least_8_characters'));
 try{await api('password',{current:$('#psCurrent').value,password:n});await refreshMe();loadProfileSettings();psMessage(true,t('passwordChanged'));}catch(err){psMessage(false,err.status===401?t('wrong_player_name_or_password_check_your_details'):err.message);}};

// Leaving a training map (Leave Mission) brings the original AA2 menu (owner's decision; on a server Disconnect goes
// back to the launcher instead, see leaveGame): the engine returns to
// its Entry level with the intro and splash pages, which take an Enter each; LAN PLAY on the login page is clicked
// by lanPlay() as on a normal start, so the player lands in the AA2 menu (AA Browser, Settings, Training ...).
let mapEntered=false;
// Order matters: Escape skips the intro movie page (black without the movie), then LAN PLAY on the login page. Enter
// there would log in to the Internet browser, whose master server no longer exists ('Internet Servers Failure').
function toOriginalMenu(){if(serverSession())return;
 // after a server Disconnect the game is already on its main menu: an Escape there opens "Are you sure you wish to exit?"
 if(offServer)return;mapEntered=false;lanPlayed=true;const press=()=>{send({kind:'key',code:'Escape',down:true,repeat:false});setTimeout(()=>send({kind:'key',code:'Escape',down:false}),120);};
 setTimeout(press,3000);setTimeout(()=>{lanPlayed=false;lanPlay();},6500);
}
// The AA Browser opens on its Internet tab and asks the old master server (mbs1.americasarmy.com), which no longer
// exists: when the game logs that failure, Enter closes 'Internet Servers Failure' (OK has focus) and the LAN tab is opened.
let mbsHandledAt=0;function onMasterServerFailure(){const now=Date.now();if(now-mbsHandledAt<8000)return;mbsHandledAt=now;
 const enter=()=>{send({kind:'key',code:'Enter',down:true,repeat:false});setTimeout(()=>send({kind:'key',code:'Enter',down:false}),120);};
 setTimeout(enter,900);setTimeout(()=>menuClick(416,18),2400);}
// Click on the original menu at game coordinates (1024x768): park the cursor top-left, move by delta/MenuMouseSens, click.
// The menu cursor follows mouse deltas x MenuMouseSens (User.ini, default 1.25), and in game the GUI ignores one huge jump,
// so the cursor glides: small steps into the top-left corner, then small steps to the target, as a real mouse moves.
async function menuClick(x,y){if(!worker)return;const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<24;i++){send({kind:'move',dx:-60,dy:-45,x:0,y:0});await wait(16);}await wait(120);
 const tx=x/menuMouseSens,ty=y/menuMouseSens,n=Math.max(1,Math.ceil(Math.max(Math.abs(tx),Math.abs(ty))/30));let sx=0,sy=0;
 for(let i=1;i<=n;i++){const nx=Math.round(tx*i/n),ny=Math.round(ty*i/n);send({kind:'move',dx:nx-sx,dy:ny-sy,x:Math.round(x*i/n),y:Math.round(y*i/n)});sx=nx;sy=ny;await wait(16);}
 await wait(250);send({kind:'button',button:0,down:true});await wait(200);send({kind:'button',button:0,down:false});}

// Training section: training tours and missions read from the original System/tours.ini (IsTraining=1). Everyone is
// qualified (iCompleted is set in the engine); Play starts the mission's map like Join game starts a server's map.
const TRAINING_ORDER=['Basic Training','Airborne School','Medic Training','Adv. Marksmanship','SF Training','Advanced Training'];
// Tour names in the UI language: EXTRA keys tour_<name in lower case, letters only>, the tours.ini name when there is none.
const tourKey=n=>'tour_'+n.toLowerCase().replace(/[^a-z]+/g,'_').replace(/^_|_$/g,'');
// Free roam (Training tab, owner's decision 2026-11-03): every map of 2.8.5 opens alone, without a server.
// [file, title, group, community map credit]; Entry/Entry2 (menu) are left out. Thumbnails: assets/maps via mapThumbKey, else the training shots.
const FREE_ROAM_MAPS=[['Border','Border','mp'],['Bridge','Bridge Crossing','mp'],['Bridge_SE','Bridge SE','mp'],['Canyon','Canyon','mp'],['District','District','mp'],['Dusk','Dusk','mp'],
 ['ES2Border','ES2 Border','mp'],['ES2Bridge','ES2 Bridge','mp'],['ES2McKenna','ES2 McKenna','training'],['FLS','FLS Assault','mp'],['HQ_Raid','HQ Raid','mp'],['Insurgent_Camp','Insurgent Camp','mp'],
 ['Interdiction','Interdiction','mp'],['JRTC_Farm','JRTC Farm Raid','mp'],['Leavenworth','Leavenworth','mp'],['MOUT_McKenna','MOUT McKenna','mp'],['Mountain_Ambush','Mountain Ambush','mp'],
 ['Mountain_Pass','Mountain Pass','mp'],['Mountain_Pass_SE','Mountain Pass SE','mp'],['Pipeline','Pipeline','mp'],['Pipeline_SF','SF Pipeline','sf'],['Pool_day','Pool Day','mp','[mAAp] \u00b7 ruption & avalanche'],['Residence26P','Residence 26P','mp','community'],['BigRoom','Big Room','mp','community'],['Bunker','Bunker','mp','community'],['Pball','Pball','mp','community'],['GlassKillhouse','Glass Killhouse','mp','community'],['Office_Ambush_Overburned','Office Ambush','mp','Overburned'],['Capitol_Building_Maccam912','Capitol Building','mp','Maccam912'],['Depot_Cruchot','Depot','mp','Cruchot'],['Army_Raid','Army Raid','mp','community'],['Breakdown','Breakdown','mp','community'],['Insanity','Insanity','mp','community'],['Radio_Tower','Radio Tower','mp'],
 ['Recruiting_Station','Recruiting Station','mp'],['River_Basin','River Basin','mp'],['Rummage','Rummage','mp'],['Steamroller','Steamroller','mp'],['Swamp_Raid','Swamp Raid','mp'],['Tunnel','Collapsed Tunnel','mp'],
 ['Urban_Assault','Urban Assault','mp'],['Weapons_Cache','Weapons Cache','mp'],['Weapons_Cache_SE','Weapons Cache SE','mp'],['Woodland_Outpost','Woodland Outpost','mp'],
 ['SFCourtyard','SF Courtyard','sf'],['SFDockside','SF Dockside','sf'],['SFHospitalSE','SF Hospital SE','sf'],['SFPCR','SF PCR','sf'],['SFSnakePlain','SF Snake Plain','sf'],['SFWaterTreatment','SF Water Treatment','sf'],
 ['SFarctic','SF Arctic','sf'],['SFblizzard','SF Blizzard','sf'],['SFcsar','SF CSAR','sf'],['SFextraction','SF Extraction','sf'],['SFhospital','SF Hospital','sf'],['SFoasis','SF Oasis','sf'],['SFrecon','SF Recon','sf'],
 ['SFsandstorm','SF Sandstorm','sf'],['SFtaiga','SF Taiga','sf'],['SFvillage','SF Village','sf'],['SMU_GH_RiverVillage','River Village','sf'],['SMU_GH_SFFloodgate','SF Floodgate','sf'],
 ['SMU_GH_SFOldTown','SF Old Town','sf'],['SMU_GH_SFRefinery','SF Refinery','sf'],
 ['BRM_Range','BRM Range','training'],['Eagle_Tower','Eagle Tower','training'],['EandE','E and E','training'],['JavelinTraining','Javelin Training','training'],['Jump_Tower','Jump Tower','training'],
 ['Live_Jump','Live Jump','training'],['M24_Range','M24 Range','training'],['M82_Range','M82 Range','training'],['Medic_Field','Medic Field','training'],['Medic_Training1','Medic Training 1','training'],
 ['Medic_Training2','Medic Training 2','training'],['Medic_Training3','Medic Training 3','training'],['ShootHouse','Shoot House','training'],['Vehicle_Training_Driver','Vehicle Training: Driver','training'],
 ['Vehicle_Training_Gunner','Vehicle Training: Gunner','training'],['Weapons_Fam','Weapons Familiarization','training'],['camp_mackall','Camp Mackall','training']].sort((a,b)=>a[1].localeCompare(b[1]));
const frFilter={q:'',group:'all',letter:''};
let trainingTours=null,trainingPick='overview';
async function loadTrainingTours(){if(trainingTours)return trainingTours;const text=await (await fetch('raw-files/System/tours.ini')).text();
 const tours=[];for(const [,i,name] of text.matchAll(/^Tour\((\d+)\)=(.+)$/gm)){if(!new RegExp('^IsTraining\\('+i+'\\)=1','m').test(text))continue;const n=name.trim();
  const sec=new RegExp('^\\['+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\]\\s*$([\\s\\S]*?)(?=^\\[|$(?![\\s\\S]))','m').exec(text);const body=sec?sec[1]:'';const missions=[];
  for(const [,k,title] of body.matchAll(/^MissionTitle\((\d+)\)=(.+)$/gm)){const map=new RegExp('^MissionMapFilename\\('+k+'\\)=(.+)$','m').exec(body)?.[1]?.trim();const short=new RegExp('^MissionMBSTitle\\('+k+'\\)=(.+)$','m').exec(body)?.[1]?.trim();
   if(map)missions.push({title:title.trim().replace(/^[^-]+ - /,''),short:short||'',map});}
  tours.push({name:n,missions});}
 tours.sort((a,b)=>TRAINING_ORDER.indexOf(a.name)-TRAINING_ORDER.indexOf(b.name));return trainingTours=tours;}
const tourName=n=>EXTRA[tourKey(n)]?t(tourKey(n)):n;
async function renderTraining(){const nav=$('#trainingNav'),main=$('#trainingMain');let tours;
 try{tours=await loadTrainingTours();}catch{main.replaceChildren(el('p','lead-s',t('trainingUnavailable')));nav.replaceChildren();return;}
 const pick=k=>{trainingPick=k;renderTraining();main.scrollTop=0;};
 nav.replaceChildren(...[['overview',t('trainingOverview')],['freeroam',t('trainingFreeRoam')],...tours.map(x=>[x.name,tourName(x.name)]),['warmup',t('trainingWarmup')]].map(([k,label])=>{const b=el('button','btn',label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(k===trainingPick));b.onclick=()=>pick(k);if(k==='warmup')b.append(el('span','tr-soon',t('soonTag')));return b;}));
 if(trainingPick==='freeroam'){renderFreeRoam(main);return;}
 if(trainingPick==='warmup'){const hero=el('section','tr-hero tr-pic shot');hero.style.backgroundImage='linear-gradient(90deg,rgba(11,12,14,.92),rgba(11,12,14,.35)),url(launcher/assets/training/ShootHouse.jpg)';
  const body=el('div','tr-hero-body');body.append(el('p','eyebrow',t('trainingWarmup')+' · '+t('soonTag')),el('h3','',t('warmTitle')),el('p','',t('warmLead')));hero.appendChild(body);main.replaceChildren(hero);return;}
 const missions=tours.reduce((n,x)=>n+x.missions.length,0);
 const stat=(value,key,cls='')=>{const d=el('div');d.append(el('span','mono '+cls,value),el('span','label',t(key)));return d;};
 const pic=(i,mapFile,...kids)=>{const p=el('div','tr-pic v'+(i%6));if(mapFile&&TRAINING_PICS.has(mapFile)){p.classList.add('shot');p.style.backgroundImage=`linear-gradient(0deg,rgba(8,9,11,.82),rgba(8,9,11,.05) 60%),url(launcher/assets/training/${mapFile}.jpg)`;}p.append(...kids);return p;};
 const tourPic=x=>x.missions.find(m=>TRAINING_PICS.has(m.map))?.map;
 const patch=x=>{const i=el('img','tr-patch');i.src='launcher/assets/tours/'+slug(x.name)+'.png';i.alt='';i.onerror=()=>i.remove();return i;};
 if(trainingPick==='overview'){
  const hero=el('section','tr-hero tr-pic');const body=el('div','tr-hero-body');const stats=el('div','tr-stats');
  stats.append(stat(String(tours.length),'trainingCourses'),stat(String(missions),'trainingMissionsLabel'),stat('100%','trainingCompleted','done'));
  body.append(el('p','eyebrow',t('trainingHeroEyebrow')),el('h3','',t('trainingHeroTitle')),el('p','',t('trainingQualified')),stats);hero.appendChild(body);
  const grid=el('div','tr-grid tr-courses');tours.forEach((x,i)=>{const c=el('button','tr-card');c.type='button';c.onclick=()=>pick(x.name);
   const b=el('div','tr-card-body');const foot=el('div','tr-card-foot');const cdone=el('span','tr-done');cdone.append(el('span','tr-check','\u2713'),document.createTextNode(t('trainingCompleted')));foot.append(el('span','',t('trainingMissionCount',{n:x.missions.length})),cdone);
   b.append(el('span','label',t('courseN',{n:i+1})),el('b','',tourName(x.name)),foot);c.append(pic(i,tourPic(x),patch(x)),b);grid.appendChild(c);});
  main.replaceChildren(hero,grid);return;}
 const ti=tours.findIndex(x=>x.name===trainingPick),tour=tours[ti];if(!tour){trainingPick='overview';return renderTraining();}
 const hero=el('section','tr-hero tr-pic v'+(ti%6));const heroShot=tourPic(tour);if(heroShot){hero.classList.add('shot');hero.style.backgroundImage=`linear-gradient(90deg,rgba(11,12,14,.92),rgba(11,12,14,.35)),url(launcher/assets/training/${heroShot}.jpg)`;}hero.appendChild(patch(tour));const body=el('div','tr-hero-body');
 body.append(el('p','eyebrow',t('courseN',{n:ti+1})+' · '+t('trainingCompleted')),el('h3','',tourName(tour.name)),el('p','',t('trainingMissions',{n:tour.missions.length})));hero.appendChild(body);
 // Missions as banners: picture on the left, number + title (+ short name) in the middle, Completed and Play aligned right.
 const grid=el('div','tr-list');tour.missions.forEach((m,i)=>{const row=el('div','tr-row');
  const play=el('button','btn btn-primary',t('trainingPlay'));play.type='button';
  play.onclick=()=>launchGame({id:'training',name:t('training')+': '+tourName(tour.name),map:m.title,mapPackage:m.map,gameClass:null,listen:false,players:0,maxPlayers:1});
  const info=el('div','tr-row-info');info.append(el('span','tr-num',t('missionN',{n:i+1})),el('b','',m.title));if(m.short&&m.short!==m.title)info.append(el('span','tr-short',m.short));
  const done=el('span','tr-done');done.append(el('span','tr-check','\u2713'),document.createTextNode(t('trainingCompleted')));
  const actions=el('div','tr-row-actions');actions.append(done,play);
  row.append(pic(ti+i+1,m.map),info,actions);grid.appendChild(row);});
 main.replaceChildren(hero,grid);}

// Free roam view: search, A-Z letters, group filter, map cards; a card opens the map alone (like a training mission).
function renderFreeRoam(main){
 const hero=el('section','tr-hero tr-pic shot fr-hero');hero.style.backgroundImage='linear-gradient(90deg,rgba(11,12,14,.92),rgba(11,12,14,.3)),url(launcher/assets/maps/urban-assault.jpg)';
 const hb=el('div','tr-hero-body');hb.append(el('p','eyebrow',t('frEyebrow')),el('h3','',t('frTitle')),el('p','',t('frLead')));hero.appendChild(hb);
 const bar=el('div','fr-bar');const q=guardSearch(el('input','input fr-search'));q.type='search';q.placeholder=t('frSearch');q.value=frFilter.q;q.setAttribute('aria-label',t('frSearch'));
 const groups=el('div','tr-tabs fr-groups');[['all','frAll'],['mp','frMp'],['sf','frSf'],['training','frTraining']].forEach(([g,k])=>{const b=el('button','btn',t(k));b.type='button';b.setAttribute('aria-pressed',String(frFilter.group===g));b.onclick=()=>{frFilter.group=g;frFilter.letter='';draw();};groups.appendChild(b);});
 const count=el('span','fr-count');bar.append(q,groups,count);
 const letters=el('div','fr-letters');const grid=el('div','tr-grid fr-grid');
 const thumb=f=>{const k=mapThumbKey(f[1])||mapThumbKey(f[0].replace(/_/g,' '));if(k)return 'launcher/assets/maps/'+k+'.jpg';const tp=[...TRAINING_PICS].find(x=>x.toLowerCase()===f[0].toLowerCase());return tp?'launcher/assets/training/'+tp+'.jpg':null;};
 function draw(){
  const needle=frFilter.q.trim().toLowerCase();const base=FREE_ROAM_MAPS.filter(f=>frFilter.group==='all'||f[2]===frFilter.group).filter(f=>!needle||f[1].toLowerCase().includes(needle)||f[0].toLowerCase().includes(needle));
  const have=new Set(base.map(f=>f[1][0].toUpperCase()));
  letters.replaceChildren(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L=>{const b=el('button','fr-letter',L);b.type='button';b.disabled=!have.has(L);b.setAttribute('aria-pressed',String(frFilter.letter===L));b.onclick=()=>{frFilter.letter=frFilter.letter===L?'':L;draw();};return b;}));
  [...groups.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(['all','mp','sf','training'][i]===frFilter.group)));
  const list=frFilter.letter?base.filter(f=>f[1][0].toUpperCase()===frFilter.letter):base;count.textContent=t('frCount',{n:list.length});
  grid.replaceChildren(...(list.length?list.map((f,i)=>{const c=el('button','tr-card fr-card');c.type='button';c.title=f[1]+(f[3]?' \u2014 '+f[3]:'');
   const p=el('div','tr-pic v'+(i%6));const src=thumb(f);if(src){p.classList.add('shot');p.style.backgroundImage=`linear-gradient(0deg,rgba(8,9,11,.82),rgba(8,9,11,.05) 60%),url(${src})`;}else p.append(el('span','fr-ph',placeholder(f[1])));
   p.append(el('span','tag fr-tag',t({mp:'frMp',sf:'frSf',training:'frTraining'}[f[2]])));
   const b=el('div','tr-card-body');const foot=el('div','tr-card-foot');foot.append(el('span','mono fr-file',f[0]),el('span','fr-go',t('frExplore')+' \u2192'));b.append(el('b','',f[1]),...(f[3]?[el('span','fr-credit',f[3])]:[]),foot);c.append(p,b);
   c.onclick=()=>launchGame({id:'freeroam',name:t('trainingFreeRoam')+': '+f[1],map:f[1],mapPackage:f[0],gameClass:null,listen:false,players:0,maxPlayers:1});return c;}):[el('p','lead-s',t('frNone'))]));}
 q.oninput=()=>{frFilter.q=q.value;frFilter.letter='';draw();};
 draw();main.replaceChildren(hero,bar,letters,grid);}

// Chat: one poll (/api/chat) every 2 s while open, every 20 s in the background for the unread badge. It carries the
// lobby changes since our last id and revision (new, changed and deleted messages), the online counter, the private
// message threads and, when a thread is open, its new messages. A player's colour comes from their name, so it is the
// same for everyone and everywhere. Everything players wrote is put in the page as text (textContent), never as HTML.
// No reds: red names mean Owner / AAO285 DEV.
const CHAT_COLORS=['#e8bd68','#a3bf6b','#6fa8dc','#7fd1a8','#c79bf0','#5fc8c0','#f0a35e','#9fb6ff','#e88fc0','#cfd86a'];
const nameColor=n=>{let h=0;for(const c of n.toLowerCase())h=(h*31+c.charCodeAt(0))>>>0;return CHAT_COLORS[h%CHAT_COLORS.length];};
const REACTIONS=['👍','❤️','😂','😮','😢','🔥','🎯','🫡'];
// Emoji picker: native Unicode emoji (no images, no CDN), a curated set in four groups.
const EMOJI={emojiSmileys:'😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 😘 😋 😛 😜 🤪 😎 🤓 🧐 🤔 🤨 😐 😑 😶 🙄 😏 😬 😮‍💨 😌 😔 😪 😴 😷 🤒 🤕 🥵 🥶 😵 🤯 🥳 😤 😡 🤬 😈 💀 🤡 👻 😱 😨 😰 😢 😭 😮 😲 🥺 🙃 🫠 🫡 🤐 🤫 🤭',
 emojiGestures:'👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🖐️ 👋 🤚 👏 🙌 👐 🤝 🙏 💪 🫶 ✊ 👊 🤛 🤜 🫵 👀 🧠',
 emojiGame:'🎯 🔫 💣 🧨 🪖 🎖️ 🏅 🏆 🥇 🥈 🥉 🎮 🕹️ 🚁 🛩️ ✈️ 🚀 🚙 🛻 🚧 📻 📡 🗺️ 🧭 🔭 🩹 💊 🏥 🔦 🪂 ⛺ 🏕️ 🌲 🏔️ 🌉 🏚️ 🌙 ☀️ 🌧️ ❄️',
 emojiSymbols:'❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 ❤️‍🔥 🔥 💥 ⭐ 🌟 ✨ ⚡ 💯 ✅ ❌ ⚠️ ❗ ❓ 💤 💬 🗨️ 🔔 🎉 🎊 🍀 ☕ 🍺 🍕 🇵🇱 🇺🇸 🇬🇧 🇩🇪'};
const ROLE_RANK={player:0,chat_mod:1,moderator:2,game_admin:3,head_admin:4,owner:5};
const chat={last:0,rev:0,msgs:[],timer:0,bg:0,seen:Number(localStorage.getItem('aaChatSeen'))||0,open:false,view:'lobby',dm:{unread:0,threads:[]},thread:null,replyTo:null,mute:null,online:{total:0,game:0},gifOn:false};
const fmtTime=ts=>new Date(ts*1000).toLocaleTimeString(loc(),{hour:'2-digit',minute:'2-digit'});
const myStaff=()=>me?.staff||null;const canStaff=p=>!!myStaff()?.perms.includes(p);
// Role badge next to a name: MOD (green), ADMIN (blue), OWNER and the developer mark "AAO285 DEV" (red).
function roleBadge(b,cls=''){if(!b||!b.tag)return null;const k=b.dev?'dev':b.role==='owner'?'owner':/admin/.test(b.role)?'admin':'mod';
 const s=el('span','role-badge '+k+(cls?' '+cls:''),b.tag);s.title=t(b.dev?'roleDev':'role_'+b.role);return s;}
const nameEl=(tag,name,badge)=>{const a=el(tag,'who'+(badge&&(badge.dev||badge.role==='owner')?' staff-red':''),name);if(tag==='a')a.href='#/player/'+encodeURIComponent(name);if(!(badge&&(badge.dev||badge.role==='owner')))a.style.color=nameColor(name);return a;};
// Message text: links become safe anchors (http/https only, new tab, no referrer), @mentions are marked.
const MENTION_NAME='[A-Za-z0-9_.\\-=\\[\\]{}()|^~!*+]{4,19}';
function richText(text){const box=el('span','txt');const re=new RegExp('(https?://[^\\s<>"\']+)|(@'+MENTION_NAME+')','g');let i=0,m,mention=false;
 while((m=re.exec(text))){if(m.index>i)box.append(text.slice(i,m.index));
  if(m[1]){let href=m[1].replace(/[.,;:!?)\]]+$/,'');let ok=false;try{const u=new URL(href);ok=u.protocol==='http:'||u.protocol==='https:';}catch{}
   if(ok){const a=el('a','link',href);a.href=href;a.target='_blank';a.rel='noopener noreferrer nofollow ugc';a.referrerPolicy='no-referrer';box.append(a,m[1].slice(href.length));}else box.append(m[1]);}
  else{const n=m[2].slice(1);const s=el('span','mention-tag',m[2]);if(me&&n.toLowerCase()===me.username.toLowerCase()){s.classList.add('me');mention=true;}box.append(s);}
  i=m.index+m[0].length;}
 if(i<text.length)box.append(text.slice(i));box.mention=mention;return box;}
// GIF in a message; a sticker (owner, 8 Nov 2026) is drawn like on Discord: no frame, no background, no label, at most 160 px
function gifEl(g){const st=g.kind==='sticker',max=st?160:240,f=el('figure',st?'msg-gif msg-sticker':'msg-gif');const i=document.createElement('img');i.src=g.url;i.width=Math.min(g.w,max);i.height=Math.round(g.h*Math.min(g.w,max)/g.w);i.alt=g.title||(st?t('sticker'):'GIF');i.loading='lazy';i.referrerPolicy='no-referrer';i.decoding='async';f.append(i);if(!st)f.append(el('figcaption','','GIF'));return f;}
// One request at a time: overlapping polls asked for the same 'since' and could add a message twice; a call that comes
// while one runs is done once right after it (sent message, opened conversation).
async function pollChat(){if(chat.polling){chat.again=true;return;}chat.polling=true;chat.polledAt=Date.now();
 try{await pollChatOnce();}finally{chat.polling=false;}if(chat.again){chat.again=false;return pollChat();}}
async function pollChatOnce(){if(!me)return;
 const q='chat?since='+chat.last+'&rev='+chat.rev+(chat.view!=='lobby'?'&dm='+encodeURIComponent(chat.view)+'&dmSince='+(chat.thread?.last||0):'');
 try{const d=await api(q);let changed=false;
  if(d.reset){chat.msgs=[];changed=true;}
  if(d.messages.length){chat.msgs.push(...d.messages);changed=true;}
  for(const u of d.updates||[]){const i=chat.msgs.findIndex(m=>m.id===u.id);if(i>=0){chat.msgs[i]=u;changed=true;}}
  if(d.deleted?.length){const g=new Set(d.deleted);const n=chat.msgs.length;chat.msgs=chat.msgs.filter(m=>!g.has(m.id));changed=changed||n!==chat.msgs.length;}
  chat.msgs=chat.msgs.slice(-300);chat.rev=d.rev;if(chat.msgs.length)chat.last=Math.max(chat.last,chat.msgs[chat.msgs.length-1].id);
  chat.online=d.online;chat.dm=d.dm;const wasMuted=JSON.stringify(chat.mute);chat.mute=d.mute;
  if(d.thread&&chat.view!=='lobby'&&d.thread.with.toLowerCase()===chat.view.toLowerCase()){if(!chat.thread||chat.thread.with!==d.thread.with)chat.thread={with:d.thread.with,msgs:[],last:0};
   if(d.thread.messages.length){chat.thread.msgs.push(...d.thread.messages);chat.thread.last=chat.thread.msgs[chat.thread.msgs.length-1].id;changed=true;}chat.thread.loaded=true;}
  if(chat.open){if(changed)renderChatLog();renderChatSide();if(wasMuted!==JSON.stringify(chat.mute))renderComposer();}
  updateChatBadge();}catch{}}
function updateChatBadge(){{const c=$('#msgMenuCount'),n=chat.dm?.unread||0;if(c){c.textContent=n>99?'99+':String(n);c.classList.toggle('hidden',!n);}}
 if(chat.open&&chat.view==='lobby'){chat.seen=chat.last;localStorage.setItem('aaChatSeen',String(chat.seen));}
 const lobby=chat.msgs.filter(m=>m.id>chat.seen&&m.name!==me?.username&&!m.hidden).length,n=lobby+(chat.dm?.unread||0);
 $$('#chatBadge,#chatBadgeDock').forEach(b=>{b.textContent=n>99?'99+':String(n);b.classList.toggle('hidden',!n||(chat.open&&!chat.dm?.unread));});
 const lb=$('#lobbyBadge');lb.textContent=lobby>99?'99+':String(lobby);lb.classList.toggle('hidden',!lobby||chat.view==='lobby');}
// Side: Lobby, then private conversations (unread first by time); the online counter sits in the header.
function renderChatSide(){$('#chatOnlineN').textContent=chat.online.total;$('#chatOnlinePill').classList.toggle('up',chat.online.total>0);
 const g=$('#chatInGame');g.textContent=t('chatInGameN',{n:chat.online.game});g.classList.toggle('hidden',!chat.online.game);
 $('#chanLobby').setAttribute('aria-current',String(chat.view==='lobby'));
 const ul=$('#dmList');const rows=(chat.dm?.threads||[]).filter(x=>!x.blocked||x.name.toLowerCase()===chat.view.toLowerCase());
 if(chat.view!=='lobby'&&!rows.some(x=>x.name.toLowerCase()===chat.view.toLowerCase()))rows.unshift({name:chat.view,last:null,unread:0});
 ul.replaceChildren(...(rows.length?rows.map(x=>{const li=el('li');const b=el('button','dm-item'+(x.unread?' unread':''));b.type='button';b.setAttribute('aria-current',String(x.name.toLowerCase()===chat.view.toLowerCase()));
  const av=avatarByName(x.name);if(x.online)av.classList.add('on');
  const w=el('span','dm-who');const nm=el('span','dm-n',x.name);const rb=roleBadge(x.badge,'xs');if(rb)nm.append(' ',rb);
  w.append(nm,el('span','dm-last',x.last?(x.last.mine?t('dmYou')+' ':'')+(x.last.gif&&!x.last.text?'GIF':x.last.text):t('dmStart')));
  b.append(av,w);if(x.unread)b.append(el('span','chan-badge',x.unread>99?'99+':String(x.unread)));b.onclick=()=>openThread(x.name);li.append(b);return li;}):[el('li','dm-empty',t('dmEmpty'))]));}
function openThread(name){closePops();chat.view=name;chat.justOpened=true;chat.upFrom=null;chat.thread={with:name,msgs:[],last:0,loaded:false};chat.replyTo=null;renderReply();renderChatLog();renderChatSide();renderComposer();pollChat();$('#chatInput').focus();}
function openLobby(){closePops();chat.view='lobby';chat.thread=null;chat.replyTo=null;chat.justOpened=true;chat.upFrom=null;renderReply();renderChatLog();renderChatSide();renderComposer();updateChatBadge();}
$('#chanLobby').onclick=openLobby;
$('#dmNewBtn').onclick=()=>{const f=$('#dmNewForm');f.classList.toggle('hidden');$('#dmNewError').classList.add('hidden');if(!f.classList.contains('hidden'))f.name.focus();};
$('#dmNewForm').onsubmit=async e=>{e.preventDefault();const f=e.target,n=f.name.value.trim(),err=$('#dmNewError');if(!n)return;
 if(n.toLowerCase()===me.username.toLowerCase()){err.textContent=t('dmSelf');return err.classList.remove('hidden');}
 try{const p=await api('profile/'+encodeURIComponent(n));f.reset();f.classList.add('hidden');openThread(p.username);}catch{err.textContent=t('noSuchPlayer');err.classList.remove('hidden');}};
// Open a private conversation from anywhere (jacket, message menu).
function messagePlayer(name){chat.pendingDm=name;open('chat');}
function renderChatLog(){const log=$('#chatLog');if(chat.justOpened)chat.stick=true;const atBottom=chat.stick!==false;const keep=log.scrollTop;log.replaceChildren();
 const dm=chat.view!=='lobby';const head=$('#dmHead');head.classList.toggle('hidden',!dm);
 if(dm)renderThreadHead();
 const other=(chat.dm?.threads||[]).find(x=>x.name.toLowerCase()===chat.view.toLowerCase());
 const list=dm?(chat.thread?.msgs||[]).map(m=>({...m,name:m.mine?me.username:chat.view,badge:m.mine?me.badge:other?.badge,dm:true})):chat.msgs.filter(m=>!(m.name&&me?.blocked?.some(b=>b.toLowerCase()===m.name.toLowerCase()))||m.kind);
 if(!list.length){log.appendChild(el('p','chat-empty',t(dm?(chat.thread?.loaded?'dmThreadEmpty':'loading'):'chatEmpty')));return;}
 let day='',prev=null;
 for(const m of list){const d=new Date(m.at*1000);const dk=d.toDateString();if(dk!==day){day=dk;prev=null;log.appendChild(el('p','chat-day',dk===new Date().toDateString()?t('today'):d.toLocaleDateString(loc(),{day:'numeric',month:'long'})));}
  if(m.kind==='donation'){const row=el('div','chat-msg donation sys');row.append(el('time','',fmtTime(m.at)),m.country?flagImg(m.country,countryName(m.country)):el('span'));
   const line=el('span','txt');const who=m.name?el('a','who',m.name):el('strong','who',t('donorAnonymous'));if(m.name){who.href='#/player/'+encodeURIComponent(m.name);who.style.color=nameColor(m.name);}
   line.append(who,' ',t('donatedLine'),' ',el('strong','amt','$'+Number(m.amount).toLocaleString('en-US',{maximumFractionDigits:2})));if(m.text){line.append(el('span','dmsg','“'+m.text+'”'));}
   row.append(line);log.appendChild(row);prev=null;continue;}
  // PAC Anticheat permanent ban for cheating: red line for everyone, with reactions (owner, 4 Nov).
  if(m.kind==='pac'){const row=el('div','chat-msg pac sys');row.dataset.id=m.id;
   row.append(el('span','pac-tag',t('pacTag')),el('time','',fmtTime(m.at)),el('span','pac-text',t('pacBanLine',{name:m.player||'?',cheat:m.text||'?'})));
   if(m.reactions?.length){const rs=el('div','reacts');for(const r of m.reactions){const b=el('button','react'+(r.mine?' mine':''));b.type='button';b.append(el('span','re',r.e),el('span','rn',String(r.n)));
    b.title=r.names.join(', ')+(r.n>r.names.length?' +'+(r.n-r.names.length):'');b.setAttribute('aria-pressed',String(r.mine));b.onclick=()=>react(m.id,r.e);rs.appendChild(b);}row.appendChild(rs);}
   row.appendChild(msgTools(m,{noReply:true}));log.appendChild(row);prev=null;continue;}
  if(m.kind==='announcement'){const row=el('div','chat-msg announcement sys');row.dataset.id=m.id;row.append(el('span','ann-tag',t('announcement')),el('time','',fmtTime(m.at)),richText(m.text));
   if(canStaff('chat.announce'))row.append(msgTools(m,{noReply:true}));log.appendChild(row);prev=null;continue;}
  // Grouping: same author within 5 minutes, no quote, not after a system line -> no header, time on hover.
  const cont=prev&&prev.name===m.name&&m.at-prev.at<300&&!m.replyTo&&!m.hidden&&!prev.hidden;prev=m;
  const own=m.name===me?.username;const row=el('div','chat-msg'+(cont?' cont':'')+(own?' own':'')+(m.vip?' vip':'')+(m.hidden?' is-hidden':''));row.dataset.id=m.id;
  if(cont){const tm=el('time','ctime',fmtTime(m.at));tm.title=dateTime(m.at);row.appendChild(tm);}
  else{const h=el('div','msg-head');if(m.country)h.append(flagImg(m.country,countryName(m.country)));h.append(nameEl('a',m.name,m.badge));
   const rb=roleBadge(m.badge);if(rb)h.append(rb);if(m.vip)h.append(vipBadge());const tm=el('time','',fmtTime(m.at));tm.title=dateTime(m.at);h.append(tm);row.appendChild(h);}
  if(m.replyTo){const q=el('button','msg-quote');q.type='button';const r=m.replyTo;
   q.append(el('span','qa','↱'),el('span','qn',r.name),el('span','qt',r.deleted?t('quoteDeleted'):r.hidden&&!r.text?t('quoteHidden'):r.text||(r.gif?'GIF':'')));
   q.title=t('jumpToMessage');q.onclick=()=>jumpTo(r.id);row.appendChild(q);}
  if(m.hidden&&!m.text){row.appendChild(el('span','txt hidden-note',t('msgHiddenByMod')));log.appendChild(row);continue;}
  const body=el('div','msg-body');if(m.text){const tx=richText(m.text);if(tx.mention&&!own)row.classList.add('mention');body.appendChild(tx);}
  if(m.gif)body.appendChild(gifEl(m.gif));row.appendChild(body);
  if(m.hidden&&m.text)row.appendChild(el('span','hidden-by',t('hiddenBy',{n:m.hiddenBy||'?'})));
  if(m.reactions?.length){const rs=el('div','reacts');for(const r of m.reactions){const b=el('button','react'+(r.mine?' mine':''));b.type='button';b.append(el('span','re',r.e),el('span','rn',String(r.n)));
    b.title=r.names.join(', ')+(r.n>r.names.length?' +'+(r.n-r.names.length):'');b.setAttribute('aria-pressed',String(r.mine));b.setAttribute('aria-label',r.e+' '+r.n+': '+b.title);b.onclick=()=>react(m.id,r.e);rs.appendChild(b);}row.appendChild(rs);}
  row.appendChild(msgTools(m));log.appendChild(row);}
 if(atBottom){chatToBottom();chat.justOpened=false;}else log.scrollTop=keep;
 updateJumpBar(list);}
// The log always shows the newest message at the bottom. Scrolling up stops following new messages and shows a bar
// (like Discord: "You're viewing older messages / Jump to present", or "N new messages"); a click goes back down.
function chatToBottom(smooth){const log=$('#chatLog');chat.stick=true;if(smooth)log.scrollTo({top:log.scrollHeight,behavior:'smooth'});else{log.scrollTop=log.scrollHeight;requestAnimationFrame(()=>{if(chat.stick)log.scrollTop=log.scrollHeight;});}$('#chatJump').classList.add('hidden');}
function updateJumpBar(list){const bar=$('#chatJump');if(chat.stick!==false){bar.classList.add('hidden');chat.upFrom=null;return;}
 list=list||[];const last=list.length?list[list.length-1].id:0;if(chat.upFrom==null)chat.upFrom=last;
 const n=list.filter(m=>m.id>chat.upFrom&&!(m.name&&m.name===me?.username&&!m.dm)&&!m.mine).length;
 bar.querySelector('.jt').textContent=n?t('chatNewN',{n:n>99?'99+':n}):t('chatOlder');bar.classList.toggle('new',!!n);bar.classList.remove('hidden');}
{const log=$('#chatLog');log.addEventListener('scroll',()=>{const at=log.scrollHeight-log.scrollTop-log.clientHeight<60;if(at===chat.stick)return;chat.stick=at;if(at){chat.upFrom=null;$('#chatJump').classList.add('hidden');}else updateJumpBar(chatList());},{passive:true});
 // GIFs and images load after the render and make the log taller: stay at the bottom while following.
 log.addEventListener('load',()=>{if(chat.stick)log.scrollTop=log.scrollHeight;},true);
 // the log keeps the newest message in view when its height changes (window resize, full screen, the reply bar, dialogs)
 new ResizeObserver(()=>{if(chat.stick!==false)log.scrollTop=log.scrollHeight;}).observe(log);
 $('#chatJump').onclick=()=>chatToBottom(true);}
function chatList(){return chat.view!=='lobby'?(chat.thread?.msgs||[]).map(m=>({...m,dm:true})):chat.msgs;}
function renderThreadHead(){const h=$('#dmHead'),n=chat.view,info=(chat.dm?.threads||[]).find(x=>x.name.toLowerCase()===n.toLowerCase());
 const back=el('button','chat-icon back','‹');back.type='button';back.setAttribute('aria-label',t('chatLobby'));back.onclick=openLobby;
 const who=el('div','th-who');const nm=nameEl('a',n,info?.badge);who.append(nm);const rb=roleBadge(info?.badge);if(rb)who.append(rb);
 who.append(el('span','th-state'+(info?.online?' on':''),info?.online?t('online'):t('offline')));
 const blocked=me?.blocked?.some(b=>b.toLowerCase()===n.toLowerCase());
 const bl=el('button','btn btn-outline btn-small',t(blocked?'unblock':'block'));bl.type='button';bl.onclick=()=>toggleBlock(n,!blocked);
 const hav=avatarByName(n,'dm-av th-av');if(info?.online)hav.classList.add('on');
 h.replaceChildren(back,hav,who,el('span','th-note',t('dmPrivateNote')),bl);}
function jumpTo(id){const r=$('#chatLog').querySelector(`[data-id="${CSS.escape(String(id))}"]`);if(!r)return chatError(t('quoteGone'));r.scrollIntoView({block:'center',behavior:'smooth'});r.classList.remove('flash');void r.offsetWidth;r.classList.add('flash');}
// Hover tools on a message: react, reply, more (profile, private message, report, block; staff: hide, delete, mute, card).
function msgTools(m,o={}){const box=el('div','msg-tools');const add=(label,txt,fn)=>{const b=el('button','mt',txt);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=e=>{e.stopPropagation();fn(b);};box.appendChild(b);return b;};
 if(!m.dm&&!m.hidden&&(!m.kind||m.kind==='pac'))add(t('addReaction'),'☺',b=>reactPop(m,b));
 if(!o.noReply&&!m.hidden)add(t('reply'),'↩',()=>startReply(m));
 if(m.gif&&me&&chat.gifOn){const on=isFav(m.gif);const b=add(t(on?'gifFavRemove':'gifFavAdd'),'★',async b=>{const now=!b.classList.contains('on');if(await toggleFav(m.gif,now)){b.classList.toggle('on',now);b.title=t(now?'gifFavRemove':'gifFavAdd');}});b.classList.add('mt-star');b.classList.toggle('on',on);}
 add(t('moreActions'),'⋯',b=>menuPop(m,b));return box;}
function placePop(pop,anchor){const main=$('#chat .chat-main').getBoundingClientRect(),a=anchor.getBoundingClientRect();pop.classList.remove('hidden');
 const w=pop.offsetWidth,h=pop.offsetHeight;let x=a.right-main.left-w,y=a.bottom-main.top+4;if(y+h>main.height)y=a.top-main.top-h-4;pop.style.left=Math.max(4,x)+'px';pop.style.top=Math.max(4,y)+'px';}
function closePops(){for(const id of ['#msgPop','#emojiPop','#gifPop'])$(id).classList.add('hidden');$('#emojiBtn').setAttribute('aria-expanded','false');$('#gifBtn').setAttribute('aria-expanded','false');}
function reactPop(m,anchor){const p=$('#msgPop');p.replaceChildren(...REACTIONS.map(e=>{const b=el('button','rp',e);b.type='button';b.setAttribute('aria-label',e);b.onclick=()=>{closePops();react(m.id,e);};return b;}));p.className='chat-pop msg-pop react-pop';placePop(p,anchor);p.querySelector('button').focus();}
function menuPop(m,anchor){const p=$('#msgPop');const items=[];const it=(k,fn,cls='')=>{const b=el('button','mi'+(cls?' '+cls:''),t(k));b.type='button';b.setAttribute('role','menuitem');b.onclick=()=>{closePops();fn();};items.push(b);};
 const own=m.name===me?.username,name=m.name;
 if(m.text)it('copyText',()=>navigator.clipboard?.writeText(m.text).catch(()=>{}));
 if(name&&!m.kind)it('viewProfile',()=>go('#/player/'+encodeURIComponent(name)));
 if(name&&!own&&!m.dm&&!m.kind)it('messagePrivately',()=>openThread(name));
 if(name&&!own&&!m.kind)it('reportMessage',()=>openReport(name,m.dm?{dmId:m.id}:{chatId:m.id}),'warn');
 if(name&&!own&&!m.kind){const blocked=me?.blocked?.some(b=>b.toLowerCase()===name.toLowerCase());it(blocked?'unblock':'block',()=>toggleBlock(name,!blocked));}
 const st=myStaff();const authorRank=ROLE_RANK[m.badge?.role||'player'];
 if(st&&!m.dm&&(m.kind==='announcement'||authorRank<ROLE_RANK[st.role]||own)){const hd=el('span','mi-head',t('staffTools'));items.push(hd);
  if(!m.kind&&canStaff('chat.hide'))it(m.hidden?'unhide':'hideMsg',()=>staffDo('hide',{id:m.id,hidden:!m.hidden},t(m.hidden?'msgUnhidden':'msgHidden')));
  if(canStaff('chat.delete'))it('deleteMsg',()=>confirmDelete(m),'danger');
  if(!m.kind&&!own&&canStaff('chat.mute'))it('muteAuthor',()=>muteDialog(name));
  if(!m.kind&&!own&&canStaff('user.card'))it('userCard',()=>userCard(name));}
 p.replaceChildren(...items);p.className='chat-pop msg-pop menu-pop';placePop(p,anchor);p.querySelector('button')?.focus();}
document.addEventListener('click',e=>{if(!e.target.closest('.chat-pop')&&!e.target.closest('.mt')&&!e.target.closest('#emojiBtn')&&!e.target.closest('#gifBtn'))closePops();});
$('#chat').addEventListener('keydown',e=>{if(e.key==='Escape'&&[...$$('.chat-pop')].some(p=>!p.classList.contains('hidden'))){e.stopPropagation();closePops();$('#chatInput').focus();}},true);
function chatError(msg){const e=$('#chatError');e.textContent=msg;e.classList.remove('hidden');clearTimeout(chatError.t);chatError.t=setTimeout(()=>e.classList.add('hidden'),6000);}
async function react(id,emoji){try{const m=await api('chat/react',{id,emoji});const i=chat.msgs.findIndex(x=>x.id===m.id);if(i>=0)chat.msgs[i]=m;renderChatLog();}catch(err){apiFail(err);}}
function apiFail(err){if(err.status===403&&/mute/i.test(err.message)){pollChat();}chatError(err.status===429?t('chatTooFast'):err.message);}
function startReply(m){chat.replyTo={id:m.id,name:m.name,text:m.text||(m.gif?'GIF':'')};renderReply();$('#chatInput').focus();}
function renderReply(){const r=chat.replyTo,box=$('#chatReply');box.classList.toggle('hidden',!r);if(!r)return;const l=box.querySelector('.rl');l.replaceChildren(t('replyingTo')+' ',el('strong','',r.name),el('span','rq',r.text));}
$('#chatReplyCancel').onclick=()=>{chat.replyTo=null;renderReply();$('#chatInput').focus();};
// Muted: the composer gives way to a notice with the end time and the reason (server checks it as well).
function renderComposer(){const m=chat.mute,muted=!!m&&(!m.until||m.until*1000>Date.now());const n=$('#chatMuted');n.classList.toggle('hidden',!muted);
 if(muted){n.replaceChildren(el('strong','',t(m.until?'mutedUntil':'mutedForever',{t:m.until?dateTime(m.until):''})),el('span','',t('mutedReason',{r:m.reason||'-'})));}
 $('#chatForm').classList.toggle('hidden',muted);$('#gifBtn').classList.toggle('hidden',!chat.gifOn);
 $('#chatInput').placeholder=chat.view==='lobby'?t('chatPlaceholder'):t('dmPlaceholder',{n:chat.view});}
async function toggleBlock(name,block){try{const r=await api('block',{username:name,block});me.blocked=r.blocked;renderChatLog();renderChatSide();}catch(err){chatError(err.message);}}
async function staffDo(act,body,okMsg){try{await api('staff/'+act,body);if(okMsg)toast(okMsg);await pollChat();return true;}catch(err){chatError(err.message);return false;}}
function toast(msg,ms=2600){let b=$('#chatToast');if(!b){b=el('div','chat-toast');b.id='chatToast';b.setAttribute('role','status');document.body.appendChild(b);}b.textContent=msg;b.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>b.classList.remove('show'),ms);}
// Dialogs for staff (native <dialog>, above every window): fields are built with textContent only.
function dialog({title,sub,body=[],confirm,danger,onSubmit,cancel=t('cancel')}){const d=$('#chatDialog');const f=el('form','dlg');f.noValidate=true;
 const head=el('div','modal-head');const hw=el('div');const h=el('h2','',title);h.id='chatDialogTitle';hw.append(h);if(sub)hw.append(el('p','sub',sub));head.append(hw);
 const err=el('p','field-error hidden');err.setAttribute('role','alert');const acts=el('div','dlg-acts');
 const no=el('button','btn btn-ghost btn-small',cancel);no.type='button';no.onclick=()=>d.close();acts.append(no);
 let yes=null;if(confirm){yes=el('button','btn btn-small '+(danger?'btn-danger':'btn-primary'),confirm);yes.type='submit';acts.append(yes);}
 f.append(head,...body,err,acts);d.replaceChildren(f);
 f.onsubmit=async e=>{e.preventDefault();if(!onSubmit)return d.close();err.classList.add('hidden');yes.disabled=true;
  try{const r=await onSubmit(f);if(r!==false)d.close();}catch(x){err.textContent=x.message;err.classList.remove('hidden');}finally{yes.disabled=false;}};
 d.showModal();(f.querySelector('input,select,textarea')||yes||no).focus();return d;}
$('#chatDialog').addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
const field=(label,ctl)=>{const w=el('label','dlg-field');w.append(el('span','label',label),ctl);return w;};
function segPick(name,opts,val){const box=el('div','seg dlg-seg');box.setAttribute('role','radiogroup');for(const [v,l] of opts){const b=el('button','',l);b.type='button';b.dataset.v=v;b.setAttribute('aria-pressed',String(v===val));
 b.onclick=()=>{box.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));box.value=v;};box.appendChild(b);}box.value=val;box.dataset.name=name;return box;}
const REASONS=['reasonSpam','reasonToxic','reasonOffensive','reasonCheat','reasonOther'];
function reasonFields(){const sel=document.createElement('select');sel.className='input s';sel.name='code';for(const r of REASONS){const o=el('option','',t(r));o.value=r;sel.appendChild(o);}
 const tx=el('textarea','input');tx.name='details';tx.maxLength=240;tx.rows=2;tx.placeholder=t('reasonDetails');return [field(t('reportReason'),sel),field(t('reportDetails'),tx)];}
const reasonText=f=>{const c=t(f.code.value),d=f.details.value.trim();return d?c+': '+d:c;};
const DURS=[[1/6,'dur10m'],[1,'dur1h'],[6,'dur6h'],[24,'dur24h'],[168,'dur7d'],[720,'dur30d']];
function durOpts(max,permPerm){const o=DURS.filter(([h])=>max==null||h<=max).map(([h,k])=>[String(h),t(k)]);if(permPerm)o.push(['',t('durPerm')]);return o;}
function muteDialog(name){const st=myStaff();const opts=durOpts(st.muteMax,canStaff('chat.mute.perm'));const seg=segPick('hours',opts,opts[Math.min(1,opts.length-1)][0]);
 dialog({title:t('muteTitle',{n:name}),sub:t('muteSub'),body:[field(t('muteLength'),seg),...reasonFields()],confirm:t('mute'),danger:true,
  onSubmit:async f=>{await api('staff/mute',{player:name,hours:seg.value===''?null:+seg.value,reason:reasonText(f)});toast(t('mutedOk',{n:name}));pollChat();}});}
function banDialog(name){const st=myStaff();const opts=durOpts(st.banMax,canStaff('player.ban.perm'));const seg=segPick('hours',opts,opts[0][0]);
 const pw=el('input','input s');pw.type='password';pw.name='password';pw.autocomplete='current-password';const pwf=field(t('yourPassword'),pw);pwf.classList.toggle('hidden',seg.value!=='');
 seg.addEventListener('click',()=>pwf.classList.toggle('hidden',seg.value!==''));
 dialog({title:t('banTitle',{n:name}),sub:t('banSub'),body:[field(t('banLength'),seg),...reasonFields(),pwf],confirm:t('ban'),danger:true,
  onSubmit:async f=>{await api('staff/ban',{player:name,hours:seg.value===''?null:+seg.value,reason:reasonText(f),password:pw.value});toast(t('bannedOk',{n:name}));}});}
function confirmDelete(m){const q=el('blockquote','dlg-quote');q.append(el('strong','',(m.name||t('announcement'))+' · '+fmtTime(m.at)),el('span','',m.text||(m.gif?'GIF':'')));
 dialog({title:t('deleteMsgTitle'),sub:t('deleteMsgSub'),body:[q],confirm:t('deleteMsg'),danger:true,onSubmit:async()=>{await api('staff/delete',{id:m.id});toast(t('msgDeleted'));pollChat();}});}
// Staff user card: name, role, joined, honor, current mute/ban, last sanctions; actions within the staff member's powers.
async function userCard(name){let c;try{c=await api('staff/card/'+encodeURIComponent(name));}catch(err){return chatError(err.message);}
 const st=myStaff();const top=el('div','card-top');const av=avatarByName(c.username,'dm-av big');
 const w=el('div','card-who');const nr=el('div','card-name');nr.append(nameEl('a',c.username,c.badge));const rb=roleBadge(c.badge);if(rb)nr.append(rb);if(c.vip)nr.append(vipBadge());
 w.append(nr,el('span','card-sub',t('role_'+c.role)+' · '+(c.inGame?t('onlineInGame'):c.online?t('online'):c.lastSeen?t('lastSeen',{t:ago(c.lastSeen)}):t('offline'))));top.append(av,w);
 const dl=el('dl','card-facts');const fact=(k,v,cls='')=>{dl.append(el('dt','',t(k)),el('dd',cls,v));};
 fact('cardJoined',c.created?dateStr(c.created):'-');fact('cardHonor',String(c.honor??'-'),'mono');fact('cardService','AAC-'+String(c.serviceNo||0).padStart(6,'0'),'mono');
 if(c.reports)fact('cardReports',t('cardReportsN',{o:c.reports.open,n:c.reports.total}));
 if(c.bugs)fact('mBugInbox',t('cardReportsN',{o:c.bugs.open,n:c.bugs.total}));
 if(c.mute)fact('cardMuted',(c.mute.until?t('untilT',{t:dateTime(c.mute.until)}):t('durPerm'))+' · '+(c.mute.reason||''),'bad');
 if(c.ban)fact('cardBanned',(c.ban.until?t('untilT',{t:dateTime(c.ban.until)}):t('durPerm'))+' · '+(c.ban.reason||''),'bad');
 const hist=el('div','card-hist');hist.append(el('span','label',t('cardSanctions')));
 if(!c.sanctions.length)hist.append(el('p','hint',t('cardClean')));
 for(const s of c.sanctions){const r=el('div','hist-row');r.append(el('span','tagx '+s.kind,t(s.kind==='ban'?'sBan':'sMute')),el('span','hr-what',(s.until?t('untilT',{t:dateTime(s.until)}):t('durPerm'))+' · '+(s.reason||'')),el('span','hr-by',s.by+' · '+dateStr(s.at)));hist.append(r);}
 const acts=el('div','card-acts');const btn=(k,fn,cls='btn-outline')=>{const b=el('button','btn btn-small '+cls,t(k));b.type='button';b.onclick=()=>{$('#chatDialog').close();fn();};acts.append(b);};
 if(c.canAct){if(canStaff('chat.mute'))c.mute?btn('unmute',()=>dialog({title:t('unmuteTitle',{n:c.username}),confirm:t('unmute'),onSubmit:async()=>{await api('staff/unmute',{player:c.username});toast(t('unmutedOk',{n:c.username}));pollChat();}})):btn('mute',()=>muteDialog(c.username));
  if(canStaff('player.ban.temp'))c.ban?btn('unban',()=>dialog({title:t('unbanTitle',{n:c.username}),confirm:t('unban'),onSubmit:async()=>{await api('staff/unban',{player:c.username});toast(t('unbannedOk',{n:c.username}));}})):btn('ban',()=>banDialog(c.username),'btn-danger');
  if(st.assign?.length)btn('changeRole',()=>roleDialog(c));}
 btn('viewProfile',()=>{closeAll();go('#/player/'+encodeURIComponent(c.username));});
 if(c.bugs?.total)btn('mBugInbox',()=>bugUI.reporterReports(c.username));
 dialog({title:t('userCard'),body:[top,dl,hist,acts],cancel:t('close')});}
function roleDialog(c){const sel=document.createElement('select');sel.className='input s';sel.name='role';for(const r of myStaff().assign){const o=el('option','',t('role_'+r));o.value=r;o.selected=r===c.role;sel.appendChild(o);}
 const pw=el('input','input s');pw.type='password';pw.name='password';pw.autocomplete='current-password';pw.required=true;
 dialog({title:t('roleTitle',{n:c.username}),sub:t('roleSub'),body:[field(t('newRole'),sel),field(t('yourPassword'),pw)],confirm:t('saveRole'),
  onSubmit:async()=>{const r=await api('staff/role',{player:c.username,role:sel.value,password:pw.value});toast(t('roleOk',{n:c.username,r:t('role_'+r.role)}));pollChat();}});}
// Emoji picker and GIF picker (GIFs only when the server has a provider key; search goes through our server).
function buildEmoji(){const p=$('#emojiPop');if(p.childElementCount)return;for(const [k,list] of Object.entries(EMOJI)){p.append(el('span','label',t(k)));const g=el('div','emoji-grid');
 for(const e of list.split(' ')){const b=el('button','em',e);b.type='button';b.setAttribute('aria-label',e);b.onclick=()=>insertText(e);g.appendChild(b);}p.appendChild(g);}}
function insertText(s){const i=$('#chatInput');const a=i.selectionStart??i.value.length,b=i.selectionEnd??a;if((i.value.length-(b-a)+s.length)>1000)return;i.value=i.value.slice(0,a)+s+i.value.slice(b);i.selectionStart=i.selectionEnd=a+s.length;i.focus();updateCount();}
$('#emojiBtn').onclick=e=>{e.stopPropagation();const p=$('#emojiPop');const show=p.classList.contains('hidden');closePops();if(!show)return;buildEmoji();placePop(p,$('#emojiBtn'));p.style.left='8px';$('#emojiBtn').setAttribute('aria-expanded','true');};
let gifReq=0,gifTimer=0,gifKind='gif';
// Favourites (owner, 8 Nov 2026): a star on every GIF / sticker in the picker and in a GIF message's menu; kept on the account
// (/api/gif/fav, newest first, 60), shown in the picker's Favourites tab for a quick pick.
const isFav=g=>(me?.gifFavs||[]).some(f=>f.url===g.url);
async function toggleFav(g,on){try{const r=await api('gif/fav',{gif:{url:g.url,preview:g.preview||g.url,w:g.w,h:g.h,title:g.title||'',kind:g.kind==='sticker'?'sticker':'gif'},on});if(me)me.gifFavs=r.favs;toast(t(on?'gifFavAdded':'gifFavRemoved'));return true;}catch(err){apiFail(err);return false;}}
function gifItem(g){const w=el('div','gif-cell'+(g.kind==='sticker'?' st':''));const b=el('button','gif-item');b.type='button';b.title=g.title||'GIF';const i=document.createElement('img');i.src=g.preview||g.url;i.alt=g.title||'GIF';i.loading='lazy';i.referrerPolicy='no-referrer';b.append(i);b.onclick=()=>{closePops();sendMessage('',g);};
 const s=el('button','gif-star'+(isFav(g)?' on':''),'★');s.type='button';const lab=()=>{const on=s.classList.contains('on');s.title=t(on?'gifFavRemove':'gifFavAdd');s.setAttribute('aria-label',s.title);s.setAttribute('aria-pressed',String(on));};lab();
 s.onclick=async e=>{e.stopPropagation();const on=!s.classList.contains('on');if(await toggleFav(g,on)){s.classList.toggle('on',on);lab();if(gifKind==='fav'&&!on)w.remove();}};w.append(b,s);return w;}
async function loadGifs(q){const req=++gifReq,grid=$('#gifGrid');grid.classList.toggle('stickers',gifKind==='sticker');
 if(gifKind==='fav'){const f=(me?.gifFavs||[]).filter(g=>!q||(g.title||'').toLowerCase().includes(q.toLowerCase()));grid.classList.remove('stickers');grid.replaceChildren(...(f.length?f.map(gifItem):[el('p','hint',t('gifFavNone'))]));return;}
 grid.replaceChildren(el('p','hint',t('loading')));
 try{const d=await api('gif?kind='+gifKind+'&q='+encodeURIComponent(q||''));if(req!==gifReq)return;$('#gifPowered').textContent=t('poweredBy',{p:d.provider});
  grid.replaceChildren(...(d.results.length?d.results.map(gifItem):[el('p','hint',t(gifKind==='sticker'?'stickerNone':'gifNone'))]));}
 catch(err){if(req===gifReq)grid.replaceChildren(el('p','hint',err.message));}}
$('#gifBtn').onclick=e=>{e.stopPropagation();const p=$('#gifPop');const show=p.classList.contains('hidden');closePops();if(!show)return;placePop(p,$('#gifBtn'));p.style.left='8px';$('#gifBtn').setAttribute('aria-expanded','true');$('#gifSearch').value='';loadGifs('');};   // no auto focus: the keyboard opens only when the player taps the search
// GIF / Stickers tabs in the picker (owner, 8 Nov 2026)
for(const b of $$('.gif-tabs [data-kind]'))b.onclick=e=>{e.stopPropagation();gifKind=b.dataset.kind;for(const x of $$('.gif-tabs [data-kind]')){x.classList.toggle('on',x===b);x.setAttribute('aria-selected',String(x===b));}
 $('#gifSearch').placeholder=t(gifKind==='sticker'?'stickerSearch':gifKind==='fav'?'gifFavSearch':'gifSearch');$('#gifSearch').value='';loadGifs('');};
$('#gifSearch').oninput=e=>{clearTimeout(gifTimer);gifTimer=setTimeout(()=>loadGifs(e.target.value.trim()),350);};
// Composer (owner, 8 Nov 2026): a textarea that grows with the text up to 8 lines, then scrolls; pasted text keeps its line
// breaks; Enter sends, Shift+Enter (or Alt+Enter) is a new line; 1000 characters, the counter shows from 900.
const fitComposer=()=>{const i=$('#chatInput');i.style.height='auto';const lh=parseFloat(getComputedStyle(i).lineHeight)||22,max=lh*8+16;i.style.height=Math.min(i.scrollHeight,max)+'px';i.style.overflowY=i.scrollHeight>max?'auto':'hidden';};
const updateCount=()=>{const n=$('#chatInput').value.length,c=$('#chatCount');c.textContent=(1000-n)+'';c.classList.toggle('hidden',n<900);c.classList.toggle('bad',n>=980);fitComposer();};
$('#chatInput').addEventListener('input',updateCount);
$('#chatInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.altKey&&!e.isComposing){e.preventDefault();$('#chatForm').requestSubmit();return;}
 if(e.key==='Escape'&&chat.replyTo){e.stopPropagation();chat.replyTo=null;renderReply();}
 if(e.key==='ArrowUp'&&!e.target.value&&chat.view==='lobby'){const mine=[...chat.msgs].reverse().find(m=>!m.kind&&m.name!==me?.username&&!m.hidden);if(mine){e.preventDefault();startReply(mine);}}});
async function sendMessage(text,gif){const body={text,replyTo:chat.replyTo?.id??null,gif:gif?{url:gif.url,w:gif.w,h:gif.h,title:gif.title,kind:gif.kind==='sticker'?'sticker':'gif'}:null};
 try{if(chat.view==='lobby')await api('chat',body);else await api('dm/send',{...body,to:chat.view});chat.replyTo=null;renderReply();chat.justOpened=true;await pollChat();return true;}
 catch(err){apiFail(err);return false;}}
function startChat(){chat.open=true;chat.justOpened=true;chat.gifOn=!!me?.gif?.enabled;if(chat.pendingDm){const n=chat.pendingDm;chat.pendingDm=null;openThread(n);}else{renderChatLog();renderChatSide();renderComposer();}pollChat();clearInterval(chat.timer);chat.timer=setInterval(()=>{if(!document.hidden||Date.now()-(chat.polledAt||0)>=15000)pollChat();},2000);setTimeout(()=>$('#chatInput').focus(),50);}
function stopChat(){if(!chat.open)return;chat.open=false;closePops();clearInterval(chat.timer);}
// Panel open: every 2 s (every 15 s while the tab is hidden). Closed: every 20 s for the badges, every 60 s while the
// tab is hidden, not during a game; back to the tab: at once.
chat.bg=setInterval(()=>{if(!chat.open&&me&&!gameRunning&&(!document.hidden||Date.now()-(chat.polledAt||0)>=60000))pollChat();},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me&&(chat.open||!gameRunning)&&Date.now()-(chat.polledAt||0)>5000)pollChat();});
$('#chatForm').onsubmit=async e=>{e.preventDefault();const input=$('#chatInput'),text=input.value.replace(/\s+$/,'').replace(/^\s*\n/,'');if(!text.trim())return;$('#chatError').classList.add('hidden');
 if(await sendMessage(text,null)){input.value='';updateCount();}};

// Console commands for development and tests: aaConsole('GETALL Pawn Location') -> result arrives in window.aaExec.
// Game gamma ramp (SetGammaRamp: Brightness/Gamma/Contrast of the original settings) as an SVG filter on the canvas.
// An identity ramp removes the filter. window.aaGamma keeps the last values for diagnostics.
function applyGamma({r,g,b}){window.aaGamma={r,g,b};const ident=[r,g,b].every(c=>c.every((v,i)=>Math.abs(v-i/63)<0.004));const cv=$('#screen');
 if(ident){cv.style.filter='';return;}let svg=document.getElementById('aaGammaSvg');
 if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='aaGammaSvg';svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.position='absolute';
  svg.innerHTML='<filter id="aaGammaFilter" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="table"/><feFuncG type="table"/><feFuncB type="table"/></feComponentTransfer></filter>';document.body.appendChild(svg);}
 const f=svg.querySelector('feComponentTransfer');f.children[0].setAttribute('tableValues',r.join(' '));f.children[1].setAttribute('tableValues',g.join(' '));f.children[2].setAttribute('tableValues',b.join(' '));
 cv.style.filter='url(#aaGammaFilter)';}
window.aaPages=()=>{if(worker)worker.postMessage({kind:'pages',id:Date.now()});};
window.aaDrawDump=count=>{if(worker)worker.postMessage({kind:'drawdump',count,id:Date.now()});};
window.aaVoicePreview=ps=>voiceUI.preview(ps);
window.aaConsole=command=>{if(worker)worker.postMessage({kind:'exec',command,id:Date.now()});};
window.aaSockets=()=>{if(worker)worker.postMessage({kind:'sockets',id:Date.now()});};
// Tests: raw input to the game worker, e.g. aaInput({kind:'move',dx,dy,x,y}).
window.aaInput=m=>send(m);
window.aaProps=(className,pattern)=>{if(worker)worker.postMessage({kind:'props',className,pattern,id:Date.now()});};
// Exit: tell the server we leave (the original DISCONNECT command, sent as a normal goodbye packet) and give it a
// moment to go out through the relay; then the page reloads. Without this the server kept the player until timeout.
function leaveServer(){return new Promise(resolve=>{if(!worker||!gameRunning)return resolve();const id=Date.now();let done=false;const finish=()=>{if(!done){done=true;resolve();}};
 const prev=worker.onmessage;worker.addEventListener('message',({data})=>{if(data&&data.status==='EXEC'&&data.id===id)setTimeout(finish,400);});
 try{worker.postMessage({kind:'exec',command:'disconnect',id});}catch{finish();}setTimeout(finish,1200);});}
$('#exitGame').onclick=()=>leaveGame('exit');
// Leaving the game and settings over the game (owner 3 Nov; changed 5 Nov). The game's Exit Game / Quit (menu or
// console EXIT/QUIT) and the red Exit leave the server and go back to the launcher.
// - Disconnect (owner, 5 Nov: "as in the original"): the engine sends the goodbye to the server and travels to its
//   Entry level ("Browse: Entry.aao?disconnect"); the game stays on its own main menu (offServer), nothing else.
//   "?failed" / "?closed" (server gone, kicked, timed out) do the same with a short message.
// - Exit / Quit: the engine asks to end the process (appRequestExit, WM_QUIT); the worker reports {status:'LEAVE'} and
//   the launcher sends the original DISCONNECT, as the red Exit does, then reloads.
// - Watchdog: the worker answers the DISCONNECT within a frame; if it does not within 2.5 s the engine is stuck and is
//   torn down anyway (message after the reload). Nothing waits on the engine.
// - The engine stops (LIVE_STOPPED) or sends no frame report for 25 s while playing: a panel over the game offers
//   "Back to the launcher" and "Report a bug" (the stall panel goes away by itself when frames come back).
// - Settings: only the Settings button in the launcher game bar opens launcher settings.
//   The native in-game Settings button stays in the original engine. Mouse sensitivity, invert, volumes, picture filters and the frame limit
//   apply to the running game when saved; the rest applies at the next join. Closing returns to the game; the panel's
//   "Game's own settings" button keeps the original page (key bindings) open instead.
// after the in-game Disconnect the game stays on its own main menu (owner, 5 Nov: as in the original), off the server
let offServer=false;
const serverSession=()=>!!(selectedTarget&&selectedTarget.address)&&!offServer;
let gameLeave=null;const gameWatch={lastLive:0,panel:null,kind:''};
// Browser game (owner, 4 Nov): what the player changed in the game's own menus (mouse sensitivity / invert, sound and
// music volume, brightness / contrast / gamma) goes into the account when he leaves, like after the original game in the
// app. Compared with the ini files the session started with, so values the browser sets itself never count; the
// resolution and full screen stay the launcher's (the browser sets them).
function browserIniChanges(f,s){const out={};if(!f?.start||!f?.now)return out;const num=v=>v===undefined||v===''?NaN:Number(v);
 const pick=(file,sec,key)=>{const a=iniKey(f.start[file],sec,key),b=iniKey(f.now[file],sec,key);return b!==undefined&&a!==b?b:undefined;};
 const U='User.ini',A='ArmyOps.ini',W='WinDrv.WindowsClient',AL='ALAudio.ALAudioSubsystem',mv=Number(s.masterVolume??1)||1;let v,n;
 if((v=pick(U,'Engine.PlayerInput','MouseSensitivity'))!==undefined&&(n=num(v))>0&&n<=100)out.mouseSensitivity=Math.round(n*100)/100;
 if((v=pick(U,'Engine.PlayerInput','bInvertMouse'))!==undefined&&/^(true|false)$/i.test(v))out.invertMouse=/^true$/i.test(v);
 if((v=pick(A,AL,'SoundVolume'))!==undefined&&(n=num(v))>=0&&n<=1)out.effectsVolume=Math.round(Math.min(1,n/mv)*100)/100;
 if((v=pick(A,AL,'MusicVolume'))!==undefined&&(n=num(v))>=0&&n<=1)out.musicVolume=Math.round(Math.min(1,n/mv)*100)/100;
 if((v=pick(A,W,'Brightness'))!==undefined&&(n=num(v))>=0&&n<=1)out.brightness=Math.round(n/0.8*100)/100;
 if((v=pick(A,W,'Contrast'))!==undefined&&(n=num(v))>=0&&n<=1)out.contrast=Math.round(n/0.7*100)/100;
 if((v=pick(A,W,'Gamma'))!==undefined&&(n=num(v))>=0.5&&n<=2.5)out.gamma=Math.round(n*100)/100;
 return out;}
function takeGameIni(){if(!worker||!me||!gameRunning)return Promise.resolve();const w=worker,id=Date.now()+7;
 return new Promise(res=>{let done=false;const end=()=>{if(done)return;done=true;w.removeEventListener('message',on);res();};
  const on=({data})=>{if(data?.status!=='INI'||data.id!==id)return;const ch=browserIniChanges(data.files,localSettings());
   if(!Object.keys(ch).length)return end();api('settings',ch).catch(e=>console.warn('game settings not saved',e.message)).finally(end);};
  w.addEventListener('message',on);try{w.postMessage({kind:'ini',id});}catch{end();}setTimeout(end,1500);});}
function leaveGame(reason){if(gameLeave)return;gameLeave={reason,at:Date.now()};kfUI?.stop();voiceUI?.stop();const b=$('#exitGame');if(b)b.disabled=true;hideGamePanel();
 const iniTaken=takeGameIni();
 let finished=false;const finish=frozen=>{if(finished)return;finished=true;const note=frozen?'frozen':reason==='lost'||reason==='stopped'?reason:'';
  if(note)try{sessionStorage.setItem('aaLeaveNote',note);}catch{}
  iniTaken.finally(()=>{try{worker?.terminate();}catch{}worker=null;location.reload();});};
 setTimeout(()=>finish(true),2500);
 // The engine already said goodbye (Disconnect) or cannot any more (stopped, connection lost): just go.
 if(!worker||!gameRunning||reason==='disconnect'||reason==='lost'||reason==='stopped')return void setTimeout(()=>finish(false),reason==='disconnect'?400:0);
 const id=Date.now();worker.addEventListener('message',({data})=>{if(data&&data.status==='EXEC'&&data.id===id)setTimeout(()=>finish(false),400);});
 try{worker.postMessage({kind:'exec',command:'disconnect',id});}catch{finish(false);}}
window.aaLeaveGame=leaveGame;
// Server travel (map change or map rotation on the server): the engine logs PreClientTravel and browses to
// <server>/<map>; when the server drops the old connection it shows Entry with "?closed" but AA's Browse keeps the
// pending connection to the new map (GPendingLevel), so that is not a lost connection. The launcher waits up to 90 s
// for the next map to come up before treating it as lost.
const serverTravel={at:0};
function serverTravelLog(line){if(/^PreClientTravel\b/.test(line)){serverTravel.at=Date.now();return;}
 const lvl=/^Bringing Level (\w+)\.myLevel up for play/.exec(line);if(lvl&&lvl[1].toLowerCase()!=='entry'){
  // after a map change the game bar names the new map
  if(serverTravel.at&&selectedTarget){const pkg=lvl[1],f=FREE_ROAM_MAPS.find(x=>x[0].toLowerCase()===pkg.toLowerCase());$('#gameServer').textContent=selectedTarget.name+' · '+(f?f[1]:pkg.replace(/_/g,' '));}
  serverTravel.at=0;}}
const inServerTravel=()=>serverTravel.at>0&&Date.now()-serverTravel.at<90000;
setInterval(()=>{if(serverTravel.at&&!inServerTravel()&&gameRunning&&!gameLeave&&serverSession()){serverTravel.at=0;leaveGame('lost');}},2000);
function gameSessionMessage({data}){gameWatch.lastMsg=Date.now();if(!data||gameLeave)return;
 if(data.status==='LOG'){serverTravelLog(data.line);gameDisplayLog(data.line);}
 if(data.status==='LIVE'){gameWatch.lastLive=Date.now();if(gameWatch.kind==='stalled')hideGamePanel();return;}
 if(data.status==='LEAVE')return leaveGame('exit');
 // Native Settings remains inside the original game; do not intercept it with launcher UI.
 if(data.status==='GAME_SETTINGS')return;
 if(data.status==='MENU_ACTION'){menuAction(String(data.request||''));return;}
 if(data.status==='VOICE_HUD'){$('.game-stage')?.classList.toggle('vhud-ingame',!!data.on);return;}
 if(data.status==='GUI_PAGE'){nativeMenuOpen=!!data.page;touchUI?.setMenu(nativeMenuOpen);if(nativeMenuOpen&&document.pointerLockElement===screen)document.exitPointerLock();return;}
 if(data.status==='LOG'){const m=/^Browse: Entry\.aao\?(disconnect|failed|closed)/i.exec(data.line);if(m&&serverSession()&&!(m[1].toLowerCase()==='closed'&&inServerTravel())){
  // Disconnect: the engine has left the server and shows its own main menu - the game keeps running there (Exit Game
  // or the red Exit go back to the launcher). Lost connection / kicked: back to the launcher with the message.
  if(m[1].toLowerCase()==='disconnect'){offServer=true;return;}leaveGame('lost');}return;}
 // After the launcher's own handler (it shows the game if the stop came during loading): never a frozen picture.
 if(data.status==='LIVE_STOPPED'||data.status==='FAIL')setTimeout(()=>{if(gameRunning)showGamePanel('stopped');},0);}
setInterval(()=>{if(gameRunning&&!gameLeave&&worker&&gameWatch.lastLive&&!document.hidden&&!gameWatch.kind&&Date.now()-gameWatch.lastLive>25000)showGamePanel('stalled');},2000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)gameWatch.lastLive=Math.max(gameWatch.lastLive,Date.now()-5000);});
function showGamePanel(kind){if(gameLeave)return;hideGamePanel();gameWatch.kind=kind;document.exitPointerLock?.();
 const p=el('div','game-panel');p.setAttribute('role','alertdialog');p.setAttribute('aria-labelledby','gamePanelTitle');
 const h=el('h3','',t(kind==='stopped'?'gameStoppedTitle':'gameStalledTitle'));h.id='gamePanelTitle';const x=el('p','',t(kind==='stopped'?'gameStoppedText':'gameStalledText'));
 const acts=el('div','actions'),back=el('button','btn btn-primary',t('backToLauncher'));back.type='button';back.onclick=()=>leaveGame(kind==='stopped'?'stopped':'stalled');
 acts.append(back);if(kind==='stalled'){const w=el('button','btn btn-ghost',t('waitBtn'));w.type='button';w.onclick=()=>{hideGamePanel();gameWatch.lastLive=Date.now();};acts.append(w);}
 else{const r=el('button','btn btn-ghost',t('bugReport'));r.type='button';r.onclick=()=>$('#gameBug').click();acts.append(r);}
 p.append(h,x,acts);$('.game-stage').appendChild(p);gameWatch.panel=p;back.focus();}
function hideGamePanel(){gameWatch.panel?.remove();gameWatch.panel=null;gameWatch.kind='';}
{let n=null;try{n=sessionStorage.getItem('aaLeaveNote');sessionStorage.removeItem('aaLeaveNote');}catch{}if(n)setTimeout(()=>toast(t('leave_'+n)),1500);}
// Settings over the running game.
let gameSettings=null;const GAME_RESTART_KEYS=['renderer','textureQuality','audioDevice','speakerLayout','sampleRate','audioLatency','networkSpeed'];
function openGameSettings(fromGame){if(!gameRunning||gameLeave||!worker)return;if(gameSettings){if(fromGame)gameSettings.fromGame=true;paintGameSettingsExtras();return;}
 document.exitPointerLock?.();const o=$('#settingsOverlay');gameSettings={fromGame,keep:false,before:{...localSettings()},home:null,next:null};
 // In fullscreen only the game element is shown: the panel moves into it while open.
 const fs=document.fullscreenElement;if(fs&&fs!==document.documentElement&&!fs.contains(o)){gameSettings.home=o.parentNode;gameSettings.next=o.nextSibling;fs.appendChild(o);}
 hideOverlays();settingsTab='controls';loadSettingsForm();paintGameSettingsExtras();o.classList.add('over-game');o.classList.remove('hidden');document.body.classList.add('dimmed');
 gameSettings.obs=new MutationObserver(()=>{if(o.classList.contains('hidden'))closeGameSettings();});gameSettings.obs.observe(o,{attributes:true,attributeFilter:['class']});
 o.querySelector('#mouseSensitivity')?.focus();}
function paintGameSettingsExtras(){const foot=$('#settings .settings-foot');if(!foot)return;let note=$('#gameSettingsNote'),own=$('#gameOwnSettings');
 if(!note){note=el('p','set-note game-settings-note',t('gameSettingsNote'));note.id='gameSettingsNote';foot.prepend(note);}
 if(!own){own=el('button','btn btn-ghost',t('gameOwnSettings'));own.type='button';own.id='gameOwnSettings';own.onclick=()=>{if(gameSettings)gameSettings.keep=true;closeAll();};foot.querySelector('.actions')?.prepend(own);}
 note.textContent=t('gameSettingsNote');own.textContent=t('gameOwnSettings');note.classList.toggle('hidden',!gameSettings);own.classList.toggle('hidden',!gameSettings||!gameSettings.fromGame);}
function closeGameSettings(){const g=gameSettings;if(!g)return;gameSettings=null;g.obs?.disconnect();paintGameSettingsExtras();const o=$('#settingsOverlay');o.classList.remove('over-game');
 if(g.home)g.home.insertBefore(o,g.next);
 if(g.fromGame&&!g.keep&&worker)worker.postMessage({kind:'closeGameSettings',id:Date.now()});
 // The original page saves its own controls (sensitivity 3 ...) when it closes: apply ours after it is gone.
 const now=localSettings();gameDisplayChange(g.before,now);if(g.fromGame&&!g.keep)setTimeout(()=>applyGameSettings(g.before,now),1000);else applyGameSettings(g.before,now);if(gameRunning)$('#screen').focus();}
// Saved settings that the running game can take at once; the others wait for the next join (message).
function applyGameSettings(a,b){if(!worker||!gameRunning)return;const ch=k=>String(a[k])!==String(b[k]);const cmd=c=>worker.postMessage({kind:'exec',command:c,id:Date.now()});
 if(ch('mouseSensitivity'))cmd('p:SetSensitivity '+Number(b.mouseSensitivity).toFixed(2));
 if(ch('invertMouse'))cmd('p:InvertMouse '+(b.invertMouse?'True':'False'));
 if(ch('masterVolume')||ch('effectsVolume')||ch('musicVolume')){const fx=Number(b.masterVolume??1)*Number(b.effectsVolume??1),mu=Number(b.masterVolume??1)*Number(b.musicVolume??1);
  cmd('set ini:Engine.Engine.AudioDevice SoundVolume '+fx.toFixed(4));cmd('set ini:Engine.Engine.AudioDevice MusicVolume '+mu.toFixed(4));gameAudio?.setVolume(document.hidden&&b.muteInBackground?0:fx);}
 if(ch('fpsLimit'))worker.postMessage({kind:'fpsLimit',fps:b.fpsLimit==='auto'?0:Number(b.fpsLimit)||0});
 if(GAME_RESTART_KEYS.some(ch)||JSON.stringify(a.ini||{})!==JSON.stringify(b.ini||{}))toast(t('gameSettingsNextJoin'));}
$('#gameSettingsBtn')&&($('#gameSettingsBtn').onclick=()=>openGameSettings(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&gameSettings&&!$('#settingsOverlay').classList.contains('hidden')){e.preventDefault();e.stopPropagation();closeAll();}},true);
// Closing the tab: best effort, the server's 30 s timeout covers the rest.
window.addEventListener('pagehide',()=>{try{if(worker&&gameRunning)worker.postMessage({kind:'exec',command:'disconnect',id:1});}catch{}});
// Lock browser shortcuts (Chrome and Edge): in fullscreen, Ctrl+W/Ctrl+T go to the game; holding Esc leaves fullscreen.
document.addEventListener('fullscreenchange',()=>{if(!CAN_KB_LOCK)return;if(document.fullscreenElement&&gameRunning&&localSettings().lockKeys)navigator.keyboard.lock().catch(()=>{});else navigator.keyboard.unlock();});
$('#fullscreenBtn').onclick=()=>{document.fullscreenElement?document.exitFullscreen():$('#game').requestFullscreen?.();$('#screen').focus();};
// Window / fullscreen and resolution while playing (owner report 4 Nov 2026: changing them in the game froze it).
// In the browser "fullscreen" is the browser's Fullscreen API around the game (the engine itself always runs in its
// fullscreen mode on the virtual display, so nothing in the engine changes): it switches at once, inside the Save
// click. The resolution is the engine's back buffer, set when the engine starts: it applies at the next join, and the
// message says so with the new size.
Object.assign(EXTRA,{
 resNextJoin:{en:'Saved. The game switches to {r} the next time you join.',pl:'Zapisano. Gra przełączy się na {r} przy następnym dołączeniu.',de:'Gespeichert. Das Spiel wechselt beim nächsten Beitritt auf {r}.',nl:'Opgeslagen. Het spel schakelt bij de volgende keer meedoen over op {r}.',cs:'Uloženo. Hra se přepne na {r} při příštím připojení.',hr:'Spremljeno. Igra prelazi na {r} sljedeći put kad se pridružiš.',es:'Guardado. El juego cambiará a {r} la próxima vez que entres.',fr:'Enregistré. Le jeu passera en {r} la prochaine fois que tu rejoindras.'},
 fsBlocked:{en:'The browser did not allow fullscreen here: use the fullscreen button in the game bar.',pl:'Przeglądarka nie pozwoliła tu na pełny ekran: użyj przycisku pełnego ekranu na pasku gry.',de:'Der Browser hat hier keinen Vollbildmodus erlaubt: nutze die Vollbild-Taste in der Spielleiste.',nl:'De browser stond hier geen volledig scherm toe: gebruik de knop voor volledig scherm in de spelbalk.',cs:'Prohlížeč zde nepovolil celou obrazovku: použij tlačítko celé obrazovky v herní liště.',hr:'Preglednik ovdje nije dopustio cijeli zaslon: koristi gumb za cijeli zaslon na traci igre.',es:'El navegador no permitió la pantalla completa aquí: usa el botón de pantalla completa de la barra del juego.',fr:'Le navigateur n’a pas autorisé le plein écran ici : utilise le bouton plein écran de la barre du jeu.'}});
function gameDisplayChange(a,b){if(!gameRunning||MOBILE)return;
 if(String(a.displayMode)!==String(b.displayMode)){
  if(b.displayMode==='fullscreen'&&!document.fullscreenElement){try{const r=$('#game').requestFullscreen?.();r?.catch?.(()=>toast(t('fsBlocked')));}catch{toast(t('fsBlocked'));}}
  else if(b.displayMode!=='fullscreen'&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});}
 // Resolution: since 7 Nov 2026 (OWNER-TASKS 34) the engine's own SETRES runs through the player's viewport (p:setres),
 // the D3D9 Reset rebuilds the back buffer and the SIZE message confirms it within a few frames; "From ArmyOps.ini" or
 // a size the engine did not take (above the virtual display) still waits for the next join.
 if(String(a.resolution)!==String(b.resolution)){const res=b.resolution==='ini'?'':resolveRes(b.resolution),m=/^(\d{3,4})x(\d{3,4})$/.exec(res),label=b.resolution==='ini'?t('from_armyops_ini'):String(res).replace('x',' × ');
  if(m&&worker){worker.postMessage({kind:'exec',command:`p:setres ${m[1]}x${m[2]}x32`,id:Date.now()});setTimeout(()=>{if(gameRunning)toast(gameSize.width===+m[1]&&gameSize.height===+m[2]?t('resLive',{r:label}):t('resNextJoin',{r:label}));},3000);}
  else toast(t('resNextJoin',{r:label}));}}
Object.assign(EXTRA,{resLive:{en:'Resolution {r}.',pl:'Rozdzielczość {r}.',de:'Auflösung {r}.',nl:'Resolutie {r}.',cs:'Rozlišení {r}.',hr:'Razlučivost {r}.',es:'Resolución {r}.',fr:'Résolution {r}.'}});
// The game's own Display page (Esc > Settings > Video) and the console's setres switch live in the browser engine
// (OWNER-TASKS 34, 7-8 Nov 2026): D3D9Drv's SetRes finds the display modes, a new resolution rebuilds the back buffer
// (SIZE message), and the Full Screen box makes a new device. The engine itself always runs full screen on its virtual
// display; the box's choice comes from the runtime as "[display] window|fullscreen WxH" and is applied to what the
// player sees: the app window / the browser's full screen. The click on the box still counts as the user gesture the
// browser wants for full screen (a few seconds); if it refuses, the game bar's button does it.
// Kept choices (the game's "Accept these settings?" countdown is 10 s) become the launcher's own Display mode /
// Resolution settings, so the next join starts the same way.
Object.assign(EXTRA,{resKept:{en:'Resolution {r} saved for the next join as well.',pl:'Rozdzielczość {r} zapisana także na następne dołączenie.',de:'Auflösung {r} auch für den nächsten Beitritt gespeichert.',nl:'Resolutie {r} ook opgeslagen voor de volgende keer meedoen.',cs:'Rozlišení {r} uloženo i pro příští připojení.',hr:'Razlučivost {r} spremljena i za sljedeće pridruživanje.',es:'Resolución {r} guardada también para la próxima entrada.',fr:'Résolution {r} enregistrée aussi pour la prochaine partie.'},
 modeKeptWindow:{en:'Window mode saved for the next join as well.',pl:'Tryb okna zapisany także na następne dołączenie.',de:'Fenstermodus auch für den nächsten Beitritt gespeichert.',nl:'Venstermodus ook opgeslagen voor de volgende keer meedoen.',cs:'Režim okna uložen i pro příští připojení.',hr:'Prozorski način spremljen i za sljedeće pridruživanje.',es:'Modo ventana guardado también para la próxima entrada.',fr:'Mode fenêtré enregistré aussi pour la prochaine partie.'},
 modeKeptFull:{en:'Full screen saved for the next join as well.',pl:'Pełny ekran zapisany także na następne dołączenie.',de:'Vollbild auch für den nächsten Beitritt gespeichert.',nl:'Volledig scherm ook opgeslagen voor de volgende keer meedoen.',cs:'Celá obrazovka uložena i pro příští připojení.',hr:'Cijeli zaslon spremljen i za sljedeće pridruživanje.',es:'Pantalla completa guardada también para la próxima entrada.',fr:'Plein écran enregistré aussi pour la prochaine partie.'}});
async function saveDisplaySetting(patch){if(me){await api('settings',patch);await refreshMe();}else localStorage.setItem('aaSettings',JSON.stringify({...JSON.parse(localStorage.getItem('aaSettings')||'{}'),...patch}));}
let sizeSyncTimer=0,modeSyncTimer=0,wantFullscreen=null;
function gameSizeChanged(w,h){if(MOBILE)return;clearTimeout(sizeSyncTimer);sizeSyncTimer=setTimeout(async()=>{if(!gameRunning||gameSize.width!==w||gameSize.height!==h)return;
 const s=localSettings(),res=w+'x'+h;if(s.resolution==='ini'||resolveRes(s.resolution)===res||!RESOLUTIONS.includes(res)&&res!==screenRes())return;
 try{await saveDisplaySetting({resolution:res});toast(t('resKept',{r:res.replace('x',' × ')}));}catch(e){console.warn('resolution not saved',e.message);}},12000);}
const appFullscreen=()=>!!document.fullscreenElement||!!desktopFullscreen;
let desktopFullscreen=false;try{DESKTOP?.onFullscreen?.(on=>{desktopFullscreen=!!on;});}catch{}
function setAppFullscreen(on){
 if(on){if(appFullscreen())return;try{const r=$('#game').requestFullscreen?.();r?.catch?.(()=>{if(DESKTOP?.setFullscreen)DESKTOP.setFullscreen(true);else toast(t('fsBlocked'));});}catch{if(DESKTOP?.setFullscreen)DESKTOP.setFullscreen(true);else toast(t('fsBlocked'));}}
 else{if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});if(desktopFullscreen&&DESKTOP?.setFullscreen)DESKTOP.setFullscreen(false);}
 setTimeout(()=>$('#screen')?.focus(),50);}
function gameDisplayLog(line){if(!gameRunning||MOBILE)return;const m=/^\[display\] (window|fullscreen) (\d+)x(\d+)/.exec(line);if(!m)return;
 const on=m[1]==='fullscreen';wantFullscreen=on;setAppFullscreen(on);clearTimeout(modeSyncTimer);
 modeSyncTimer=setTimeout(async()=>{if(!gameRunning||wantFullscreen!==on)return;const s=localSettings(),mode=on?'fullscreen':'window';if(resolveMode(s.displayMode)===mode&&s.displayMode!=='borderless')return;
  try{await saveDisplaySetting({displayMode:mode});toast(t(on?'modeKeptFull':'modeKeptWindow'));}catch(e){console.warn('display mode not saved',e.message);}},12000);}
// Start watchdog: the engine reports files, log lines and progress all the time while it starts. Silent for 90 s
// before the game is up means it hangs (production reports stuck at "RUNNING"): the loading card says so, and
// Cancel takes the player back, instead of a loading screen that never ends.
Object.assign(EXTRA,{loadStalledText:{en:'The game has not answered for 90 seconds while starting. Press Cancel to go back to the launcher, then join again; if it happens again, report a bug.',pl:'Gra nie odpowiada od 90 sekund podczas uruchamiania. Naciśnij Anuluj, aby wrócić do launchera, i dołącz ponownie; jeśli to się powtórzy, zgłoś błąd.',de:'Das Spiel antwortet seit 90 Sekunden nicht beim Start. Drücke Abbrechen, um zum Launcher zurückzukehren, und tritt erneut bei; passiert es wieder, melde einen Fehler.',nl:'Het spel reageert al 90 seconden niet tijdens het starten. Druk op Annuleren om terug te gaan naar de launcher en doe opnieuw mee; gebeurt het weer, meld dan een fout.',cs:'Hra při spouštění 90 sekund neodpovídá. Stiskni Zrušit, vrať se do launcheru a připoj se znovu; pokud se to opakuje, nahlas chybu.',hr:'Igra ne odgovara 90 sekundi tijekom pokretanja. Pritisni Odustani za povratak u launcher i ponovno se pridruži; ako se ponovi, prijavi grešku.',es:'El juego no responde desde hace 90 segundos al iniciar. Pulsa Cancelar para volver al launcher y entra de nuevo; si vuelve a pasar, informa de un error.',fr:'Le jeu ne répond plus depuis 90 secondes pendant le démarrage. Appuie sur Annuler pour revenir au launcher, puis rejoins à nouveau ; si cela se reproduit, signale un bug.'}});
setInterval(()=>{if(!running||gameRunning||!worker||gameLeave||document.hidden||!gameWatch.lastMsg||Date.now()-gameWatch.lastMsg<90000||gameWatch.loadStalled===worker)return;
 gameWatch.loadStalled=worker;stopDownloadTimer();$('#progressText').textContent=t('gameStalledTitle');$('#progressDetail').textContent=t('loadStalledText');$('#progressDetail').classList.remove('hidden');$('#dlCancel')?.focus();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&gameWatch.lastMsg)gameWatch.lastMsg=Math.max(gameWatch.lastMsg,Date.now()-30000);});

// Input to the original game window. The canvas is replaced after a cancelled start, so listeners are bound per canvas.
let nativeMenuOpen=false;
let screen=$('#screen');const send=m=>worker&&worker.postMessage(m);
const toGame=ev=>{const r=screen.getBoundingClientRect();return {x:(ev.clientX-r.left)*gameSize.width/r.width,y:(ev.clientY-r.top)*gameSize.height/r.height};};
// Click captures the mouse (pointer lock, raw input where the browser offers it); Esc releases it (browser rule).
function captureMouse(){if(document.pointerLockElement===screen||!screen.requestPointerLock)return;
 if(localSettings().rawMouse===false){try{screen.requestPointerLock()?.catch?.(()=>{});}catch{}return;}
 try{const r=screen.requestPointerLock({unadjustedMovement:true});if(r?.catch)r.catch(()=>{try{screen.requestPointerLock()?.catch?.(()=>{});}catch{}});}catch{try{screen.requestPointerLock();}catch{}}}
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===screen;
 // A pending capture can resolve after the native menu opens. Menus need absolute input.
 if(locked&&nativeMenuOpen){document.exitPointerLock();return;}
 if(locked&&enterCount>=2)$('#gameHint').textContent='';else if(!locked&&gameRunning&&enterCount>=2)$('#gameHint').innerHTML=t('mouseHint');});
function bindScreen(c){screen=c;
 c.addEventListener('keydown',ev=>{if(ev.metaKey)return;ev.preventDefault();
  // Preserve game bindings, including F1; no HTML scoreboard intercept.
  send({kind:'key',code:ev.code,down:true,repeat:ev.repeat});
  if(ev.code==='Enter'&&!ev.repeat&&enterCount<2){enterCount++;if(enterCount>=2)$('#gameHint').innerHTML=t('mouseHint');else $('#gameHint').textContent=t('enterHint2');}});
 c.addEventListener('keyup',ev=>{ev.preventDefault();send({kind:'key',code:ev.code,down:false});});
 c.addEventListener('mousemove',ev=>{const p=toGame(ev);send({kind:'move',dx:ev.movementX,dy:ev.movementY,x:p.x,y:p.y,locked:document.pointerLockElement===c});});
 c.addEventListener('mousedown',ev=>{c.focus();ev.preventDefault();const p=toGame(ev);send({kind:'move',dx:0,dy:0,x:p.x,y:p.y,locked:document.pointerLockElement===c});if(!nativeMenuOpen)captureMouse();send({kind:'button',button:ev.button,down:true});});
 c.addEventListener('mouseup',ev=>{ev.preventDefault();send({kind:'button',button:ev.button,down:false});});
 c.addEventListener('contextmenu',ev=>ev.preventDefault());
 c.addEventListener('wheel',ev=>{ev.preventDefault();send({kind:'wheel',delta:ev.deltaY<0?120:-120});},{passive:false});}
bindScreen(screen);

// Stats pages (design profile.html, toplist.html, clan-profile.html; README sections 5 and 7). Routes: #/tracker/<name>
// (old #/player/<name>), #/tracker (old #/ranking), #/clan/<tag>; /tracker and /tracker/<name> open them directly. Data comes from /api/stats/*; empty data shows empty states, never invented numbers.
const PAGES={profile:1,tracker:1,clan:1,ranked:1};
const fmtN=v=>v==null?'-':nf(v);
const fmtKD=v=>v==null?'-':nf(v,2);
// K/D ("frag rate") is what players play for: a coloured chip, red below 1, orange to 1.69, light green to 1.99, green from 2.
const kdTier=v=>v==null?'kd-none':v<1?'kd-low':v<1.7?'kd-mid':v<2?'kd-good':'kd-top';
const kdEl=(v,extra='')=>{const e=el('span','kd-chip '+kdTier(v)+(extra?' '+extra:''),fmtKD(v));return e;};
const hm=(sec,sep='h ')=>{const m=Math.round((sec||0)/60);return Math.floor(m/60)+sep+String(m%60).padStart(2,'0')+'m';};
const hours=sec=>nf(Math.round((sec||0)/3600))+' h';
const dateStr=ts=>ts?new Date(ts*1000).toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric'}):'-';
const dateTime=ts=>ts?new Date(ts*1000).toLocaleString(loc(),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'-';
const playerLink=(name,cls='plink')=>{const a=el('a',cls,name);a.href='#/tracker/'+encodeURIComponent(name);return a;};
const clanLink=(tag,text)=>{const a=el('a','plink',text);a.href='#/clan/'+encodeURIComponent(tag);return a;};
const insignia=(r,size=24)=>{const i=el('img','insignia');i.src='launcher/assets/ranks/'+r.icon+'.svg';i.alt=r.name;i.title=r.name;i.width=i.height=size;return i;};
const meterEl=(p,color)=>{const m=el('span','meter');const b=el('span');b.style.width=Math.max(0,Math.min(100,p||0))+'%';if(color)b.style.background=color;m.appendChild(b);return m;};
const emptyEl=key=>el('p','empty-state',t(key));
const panel=(cls,title,...kids)=>{const s=el('section','panel '+(cls||''));if(title){const h=el('div','panel-head');h.appendChild(typeof title==='string'?el('h2','',title):title);s.appendChild(h);}s.append(...kids);return s;};
// A player's jacket hides the left menu (owner, 6 Nov 2026: it slides away, the jacket's Back button returns)
function showPage(id){$('#home').classList.add('hidden');$('#download').classList.add('hidden');$('#pageView').classList.remove('hidden');document.body.classList.add('paging');document.body.classList.toggle('jk-open',id==='profile'||id==='clan');   // the clan profile has the jacket's look and its own Back (12 Nov 2026)
 for(const p of Object.keys(PAGES))$('#'+p).classList.toggle('hidden',p!==id);$('#pageView').scrollTop=0;}
function hidePages(){$('#pageView').classList.add('hidden');document.body.classList.remove('paging','jk-open');if(!running)$('#home').classList.remove('hidden');}
function route(){hideOverlays();renderRoute();}
async function renderRoute(){const h=decodeURIComponent(location.hash||'');let m;
 // #/report/<name> (the website's Report button, 7 Nov 2026): the jacket, then the report dialog; sign-in first when needed
 if((m=/^#\/report\/(.+)$/.exec(h))){const n=m[1];history.replaceState(null,'','#/tracker/'+encodeURIComponent(n));if(!me){afterAuth='report:'+n;renderJacket(n);return open('auth');}await renderJacket(n);return openReport(n);}
 if((m=/^#\/(?:tracker|player)\/(.+)$/.exec(h)))return renderJacket(m[1]);
 if(h==='#/tracker'||h==='#/ranking'){if(hubOn)markHub('tracker');return renderTracker();}
 if((m=/^#\/map\/(.+)$/.exec(h))){trackerUI.setMap(m[1]);return renderTracker();}   // map ranking (jacket map names)
 if((m=/^#\/clan\/(.+)$/.exec(h)))return renderClan(m[1]);
 if((m=/^#\/match\/(.+)$/.exec(h))){showPage('profile');return trackerUI.renderMatch($('#profile'),decodeURIComponent(m[1]));}   // one finished round with its roster
 if((m=/^#\/reset\/([\w-]+)$/.exec(h)))return openReset(m[1]);
 if((m=/^#\/([a-z]+)$/.exec(h))&&ROUTE_IDS[m[1]]){const id=ROUTE_IDS[m[1]];hidePages();if(!me){afterAuth=id;return open('auth');}return open(id);}
 // Matchmaking: the address says matchmaking (owner 12 Nov 2026: "URL to jest ranked, a nie matchmaking"); an old #/ranked
 // link or bookmark lands on the same page and the address is corrected. One match has its own page.
 if(h==='#/ranked'){history.replaceState(null,'',location.pathname+location.search+'#/matchmaking');if(hubOn)markHub('ranked');return mmUI.render();}
 if((m=/^#\/matchmaking\/match\/(\d{1,9})$/.exec(h))){if(hubOn)markHub('ranked');return mmUI.renderMatch(m[1]);}
 if(h==='#/matchmaking'){if(hubOn)markHub('ranked');return mmUI.render();}
 if((h==='#'||h==='')&&hubOn&&!gameRunning&&!running)return open('play');   // Back past the first menu section: Servers (no start page)
 if(h.startsWith('#/')||h==='#'||h==='')hidePages();}
// hashNavs: in-launcher navigations so far; the jacket's Back goes back in history only if there is a launcher page to go to
let hashNavs=0;window.addEventListener('hashchange',()=>{hashNavs++;route();});
function go(hash){if(location.hash===hash)route();else location.hash=hash;}
async function copyText(btn,text){try{await navigator.clipboard.writeText(text);btn.textContent=t('copied');}catch{btn.textContent=t('copyFailed');}const k=btn.dataset.i18n;setTimeout(()=>{btn.textContent=t(k);},2000);}
const btnEl=(cls,key,onclick)=>{const b=i18nEl('button','btn '+cls,key);b.type='button';if(onclick)b.onclick=onclick;return b;};
// Clans (clans.mjs): clan profile, Create clan, invitations in the account menu, invite from the jacket. var: refreshMe may run first.
var clanUI=initClans({el,i18nEl,t,api,flagImg,countryName,insignia,playerLink,panel,emptyEl,btnEl,nf,kdEl,kdTier,fmtKD,hours,dateStr,dateTime,go,copyText,dialog,field,segPick,toast,showPage,mapThumbEl,canStaff,
 // clan profile in the jacket's look (12 Nov 2026): member avatars, Back, match and map links
 paintAvatar:(b,u)=>paintAvatar(b,u),back:()=>{if(hashNavs>0)history.back();else{trackerUI.setTab('clans');go('#/tracker');}},
 hrefMatch:id=>'#/match/'+encodeURIComponent(id),hrefMap:map=>'#/map/'+encodeURIComponent(map),locale:()=>loc(),
 me:()=>me,refreshMe,renderRoute,openAuth:()=>open('auth'),openClansTab:()=>{trackerUI.setTab('clans');if(location.hash==='#/tracker')renderTracker();else go('#/tracker');}});
// Own clan / invitations every 60 s: not during a game or in a hidden tab; back to the tab after 60 s or more: at once.
let clansAt=Date.now();const clansTick=()=>{if(!me||gameRunning||document.hidden||Date.now()-clansAt<55000)return;clansAt=Date.now();clanUI.refresh();};
setInterval(clansTick,60000);document.addEventListener('visibilitychange',clansTick);
// Bug reports (bugs.mjs): Report a bug (Help, menu, top bar, game bar), My bug reports, the staff inbox.
var bugUI=initBugs({el,t,api,toast,dateTime,ago,go,closeAll,userCard,canStaff,open,me:()=>me,gameRunning:()=>gameRunning,
 diagnostics:bugDiagnostics,snapshot:gameSnapshot,canSnapshot});
// Honor claim (honor-claim.mjs): AATracker history for accounts that did not sync, in the account menu
var claimUI=initHonorClaim({el,t,api,toast,dateTime,open,closeAll,me:()=>me,gameRunning:()=>gameRunning,snapshot:gameSnapshot,canSnapshot,dm:name=>{open('chat');openThread(name);}});
// Suggest a change (ideas.mjs): the tab on the right edge, the board with votes; staff answers; Account approvals for admins.
var ideasUI=initIdeas({el,t,api,toast,ago,dateTime,open,closeAll,canStaff,flagImg,countryName,playerLink,me:()=>me,gameRunning:()=>gameRunning});ideasUI.paint();
// In game: the next frame is taken first, then the window opens over the game (the mouse is already released).
// Ranked matchmaking (matchmaking.mjs): Ranked page, match found window, lobby / map veto, results, jacket panel.
var mmUI=initMatchmaking({el,t,api,toast,go,showPage,mapThumbEl,flagImg,playerLink,countryName,nf,dateTime,launchGame,me:()=>me,lang:()=>lang,
 gameRunning:()=>gameRunning||running,musicVolume:()=>musicVolume(localSettings()),duckMusic:on=>window.aaoMusic?.duck(on),attachMusic:(ctx,g,k)=>window.aaoMusic?.attach(ctx,g,k)||null});
// Player card actions from the in-game Score page (AAO285UI.AAOScore, design/f1-menu): mute = local voice mute of that
// player (this client only, for the match); report = the same report as the launcher's Report dialog, reason mapped
// to the staff categories (reports.py). Vote kick is handled by the game itself.
const MENU_REPORT={cheat:['cheating','other'],tk:['griefing',null],voice:['abuse',null],grief:['griefing',null],name:['abuse',null],other:['other',null]};
// Server info links (AAOScore.OpenUrl, design archive 9): only our own pages, Discord invite and the team mail
const MENU_URL=/^(https:\/\/(aao285\.gg|play\.aao285\.gg)\/[\w\-./]*|https:\/\/discord\.gg\/seBRugCdmt|mailto:admin@aao285\.gg)$/;
async function menuAction(req){
 let u=/^url:(.*)$/.exec(req);if(u){if(MENU_URL.test(u[1]))window.open(u[1],'_blank','noopener');return;}
 u=/^copy:([\w.\-:]{3,80})$/.exec(req);if(u){try{await navigator.clipboard.writeText(u[1]);toast(u[1]);}catch{}return;}
 {const a=/^muteall:([01])$/.exec(req);if(a){voiceUI.setMuteAll?.(a[1]==='1');toast(t(a[1]==='1'?'menuMuteAll':'menuUnmuteAll'));return;}}
 const m=/^(mute|unmute|report):(.*)$/.exec(req);if(!m)return;
 if(m[1]==='mute'||m[1]==='unmute'){voiceUI.setPlayerMuted?.(m[2],m[1]==='mute');toast(t(m[1]==='mute'?'menuMuted':'menuUnmuted',{n:m[2]}));return;}
 const r=/^([a-z]+):(.*)$/.exec(m[2]);if(!r)return;const [category,kind]=MENU_REPORT[r[1]]||['other',null];
 try{await api('report',{player:r[2],category,kind,details:'In-game report from the Score page, reason: '+r[1]+', server: '+($('#gameServer')?.textContent||'')});toast(t('menuReported',{n:r[2]}));}
 catch(e){toast(t('menuReportFailed',{e:e.message||e}));}}
// Open the original native menu; its Score page is supplied by AAO285UI when installed.
// F1 itself remains the user's original game binding (normally ScoreToggle).
$('#scoreBtn')?.addEventListener('click',()=>{
 if(!worker||!gameRunning||gameLeave)return;
 screen?.focus();
 const menuWorker=worker;
 menuWorker.postMessage({kind:'key',code:'Escape',down:true,repeat:false});
 setTimeout(()=>{if(worker===menuWorker)menuWorker.postMessage({kind:'key',code:'Escape',down:false});},50);
});
// Kill feed top right (kill-feed-ui.mjs, events from /api/kills) while the browser game is on a server.
var kfUI=initKillFeed({el,api,me:()=>me,inGame:()=>gameRunning&&!gameLeave&&serverSession(),address:()=>selectedTarget?.address,stage:()=>$('.game-stage')});
// Team voice (voice.mjs, docs/VOICE-PLAN.md): browser game on a server, or the native game from the app (the launcher
// window stays open behind it). Mode and microphone from Settings > Audio; the room comes from /api/voice/token.
Object.assign(EXTRA,{voiceGroup:{en:'Team voice',pl:'Głos drużyny'},voiceLabel:{en:'Voice chat',pl:'Czat głosowy'},
 voiceHint:{en:'Talk with your team while you play. Your voice goes only to the players on your team (on Deathmatch and Co-op to everyone on the server), live, never recorded. Off by default.',pl:'Rozmawiaj z drużyną podczas gry. Twój głos trafia tylko do graczy z Twojej drużyny (na Deathmatchu i w Co-op do wszystkich na serwerze), na żywo, bez nagrywania. Domyślnie wyłączony.'},
 voiceKeyLabel:{en:'Push-to-talk key',pl:'Klawisz mówienia'},voiceKeyHint:{en:'Click, then press the key or mouse button you want to talk with. Esc cancels. Save keeps it.',pl:'Kliknij, a potem naciśnij klawisz albo przycisk myszy, którym chcesz mówić. Esc anuluje. Zapisz zachowuje wybór.'},
 voiceKeyPress:{en:'Press a key…',pl:'Naciśnij klawisz…'},voiceKeyAlso:{en:'In the game {key} also does: {action}',pl:'W grze {key} robi też: {action}'},
 voicePtt:{en:'Push to talk',pl:'Naciśnij, by mówić'},voiceOpen:{en:'Open mic',pl:'Otwarty mikrofon'},
 voiceMic:{en:'Microphone',pl:'Mikrofon'},voiceMicHint:{en:'Names appear after the browser asks for the microphone once.',pl:'Nazwy pojawią się, gdy przeglądarka raz zapyta o mikrofon.'},
 voiceJoining:{en:'Voice: connecting…',pl:'Głos: łączenie…'},voiceHoldV:{en:'Hold {key} to talk',pl:'Przytrzymaj {key}, by mówić'},voiceTalking:{en:'Talking',pl:'Mówisz'},
 voiceMicOn:{en:'Mic on',pl:'Mikrofon włączony'},voiceStaffMute:{en:'Voice: muted by staff',pl:'Głos: wyciszony przez ekipę'},
 voiceNoTeam:{en:'Voice: pick a team',pl:'Głos: wybierz drużynę'},voiceMicDenied:{en:'Voice: microphone not allowed',pl:'Głos: brak dostępu do mikrofonu'},
 voiceError:{en:'Voice: {msg}',pl:'Głos: {msg}'}});
var voiceUI=initVoice({el,api,t,flagImg,me:()=>me,onSpeaking:names=>{try{worker?.postMessage({kind:'speaking',names});}catch{}},pttKey:()=>localSettings().voiceKey,
 onLevel:v=>{try{if(nativeOn)DESKTOP?.micLevel?.(v);else worker?.postMessage({kind:'micLevel',v});}catch{}},stage:()=>$('.game-stage'),mode:()=>localSettings().voiceMode,mic:()=>localSettings().voiceMic,sink:()=>(CAN_SINK&&!NATIVE_SET)?localSettings().audioDevice:'',
 inGame:()=>(gameRunning&&!gameLeave&&serverSession())||(nativeOn&&nativeJoined),address:()=>gameRunning?selectedTarget?.address:'',native:()=>nativeOn?nativeAddr:''});
$('#gameBug').onclick=async()=>{document.exitPointerLock?.();const b=await gameSnapshot();bugUI.openReport({shotBlob:b});};

// Player profile (personnel jacket) and Tracker: shared with the website (tracker-ui.mjs, tracker-ui.css).
const trackerUI=createTrackerUI({t,el,nf,api,post:(p,b)=>api(p,b),lang:()=>lang,me:()=>me,asset:p=>'launcher/assets/'+p,
 flagImg:(c,alt)=>flagImg(c,alt),countryName,paintAvatar,mapThumbEl,roleBadge,
 fillCountries:(sel,value)=>{fillCountries(sel,value,false);},
 back:()=>{if(hashNavs>0)history.back();else go('#/tracker');},
 hrefPlayer:name=>'#/tracker/'+encodeURIComponent(name),hrefMap:map=>'#/map/'+encodeURIComponent(map),hrefClan:tag=>'#/clan/'+encodeURIComponent(tag),hrefMatch:id=>'#/match/'+encodeURIComponent(id),
 shareUrl:name=>location.origin+'/tracker/'+encodeURIComponent(name),
 // Buttons only a signed-in player has (the website shows the guest view: Share only).
 jacketActions:(p,acts,{iconBtn,own})=>{
  if(own)acts.appendChild(iconBtn('btn-outline','edit',t('editProfile'),()=>open('profileSettings')));
  if(me&&!own)acts.appendChild(friendButton(p.name,iconBtn));
  clanUI.jacketActions(p,own,acts,iconBtn);   // Create clan / Invitations / Invite to my clan (clans.mjs); the clan name opens the clan
  const tipped=b=>{b.title=b.getAttribute('aria-label');return b;};
  if(me&&!own)acts.appendChild(tipped(iconBtn('btn-outline icon-only','chat',t('messagePrivately'),()=>messagePlayer(p.name))));
  if(me&&!own&&canStaff('user.card'))acts.appendChild(tipped(iconBtn('btn-outline btn-staff icon-only','shield',t('userCard'),()=>userCard(p.name))));
  if(me&&!own)acts.appendChild(tipped(iconBtn('btn-outline btn-report icon-only','flag',t('reportPlayer'),()=>openReport(p.name))));},
 jacketMeta:(p,own,meta)=>clanUI.jacketMeta(p,own,meta),   // clan line: [TAG] name, or No clan yet (clans.mjs)
 sidePanels:(p,side,{panel,emptyEl,i18nEl,own})=>{mmUI.jacketPanel(p,side,{panel});if(!own)return;const fo=panel('',i18nEl('h2','','friends_online'));const list=el('div','fo-list');fo.appendChild(list);side.appendChild(fo);
  Promise.all(p.friends.map(n=>api('profile/'+encodeURIComponent(n)).catch(()=>null))).then(ps=>{const on=ps.filter(x=>x?.online);if(!on.length)return list.replaceChildren(emptyEl('noFriendsOnline'));
   list.replaceChildren(...on.map(f=>{const r=el('div','friend fo'+(f.inGame?' game':' on'));const a=el('span','avatar');paintAvatar(a,f);const w=el('div','who');w.append(playerLink(f.username,'n'),el('span','s',t(f.inGame?'onlineInGame':'onlineLauncher')));r.append(a,w);
    if(f.inGame)r.appendChild(btnEl('btn-row btn-xs','join',()=>{go('#');open('play');refreshServers();}));return r;}));});}});
function renderJacket(name){showPage('profile');return trackerUI.renderJacket($('#profile'),name);}
function renderTracker(){showPage('tracker');return trackerUI.renderTracker($('#tracker'));}

// Clan profile: clans.mjs (actions for the viewer's role, pending requests, recent activity).
function renderClan(tag){return clanUI.renderClan(tag);}

// Presence: real online count from heartbeats.
let where='launcher';function presence(w){if(w)where=w;if(me)api('presence',{where}).then(d=>{$('#onlineCount').textContent=d.online;$('#hubOnline').textContent=d.online;online=d.online;renderHeader();}).catch(()=>{});}
setInterval(()=>presence(),30000);

buildSettings();applyLanguage();await refreshMe();
// Phones: game files downloaded once into the browser's page store (offline-files.mjs; desktop browser unchanged).
var OFFLINE=initOfflineFiles({t,api,toast,me:()=>me,mobile:MOBILE,loc});if(me)OFFLINE.signedIn(true);
initMobileApp({t,links:PROJECT_LINKS,isPlaceholder});showProviders();paintTermsChecks();applyLiveSettings();route();await refreshServers();presence();await checkOAuthReturn();openLinkedServer();applyGate();
if(me&&!hubOn&&!running&&!gameRunning&&!/^#\/(tracker|player|clan|map|match|matchmaking|ranked|reset)/.test(location.hash))open('play');
if(DESKTOP&&!me&&!pendingInfo&&$('#authOverlay').classList.contains('hidden'))open('auth');// desktop app: sign in first
// aao285.gg/servers links its Join buttons here as ?server=<address> (or the server name): select it and open the server browser.
function openLinkedServer(){const q=new URLSearchParams(location.search),want=q.get('server');if(!want)return;q.delete('server');const q0join=q.get('join')==='1';q.delete('join');
 history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);
 const s=servers.find(x=>x.address===want||x.id===want||x.id==='srv:'+want)||servers.find(x=>x.name.toLowerCase()===want.toLowerCase());if(s){selectedServer=s.id;renderServers();}
 if(!me){afterAuth='play';return open('auth');}open('play');
 if(q0join&&s)setTimeout(()=>{if(!$('#playGo').disabled)$('#playGo').click();},400);else if(q0join)toast(t('joinLinkGone'));}
// the start check in launcher.html: the module ran to the end (buttons work)
window.__aaoReady=true;
