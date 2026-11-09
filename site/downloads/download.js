// aao285.gg/download: the AAO285 Launcher for every platform, no sign-in. Links, versions and SHA-256 come from
// /downloads/latest.json (the same feed the app's updater reads), sizes from a HEAD request per file. The visitor's own
// system gets the big button; iPhone / iPad get the browser (there is no iOS app). Texts per lang.js language, English
// fallback; the footer translates itself (footer.js).
(() => {
  const L = window.AAO_LANG, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const T = {
    en: { playOnline: 'Play online', eyebrow: 'Download', title: 'Launcher', lead: "America's Army 2.8.5 in its own window. Free, updates itself.",
      download: 'Download', for: 'for', all: 'Other systems', reqWin: 'Windows 10 / 11, 64-bit', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', macGate: 'macOS 15: after the first double-click choose Done, then System Settings › Privacy & Security › Open Anyway (once). The app is not yet notarized by Apple.', reqMac: 'Apple silicon or Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Phones and tablets, APK', browserQ: 'iPhone, iPad or no install?', browserA: 'Play in the browser', faq: 'Questions',
      q1: 'Is AAO285 free?', a1: 'Yes. The launcher, the game and the servers are free.',
      q2: 'Do I have to download anything?', a2: 'No. You can also play at play.aao285.gg in your browser. The launcher runs the same game in its own window, full screen, and opens server links from aao285.gg.',
      q3: 'Which account do I use?', a3: 'Your AAO285 account. You can create one for free in the launcher or at play.aao285.gg.',
      q4: 'How do I check the file?', a4: 'Compare the SHA-256 of the downloaded file with the one below.',
      itchAlso: 'The same launcher is also on itch.io. It updates itself either way.', q5: 'Is the launcher safe?', a5: 'The download contains only the AAO285 launcher, the same programs here and on itch.io. Windows and macOS may show a warning the first time because the launcher is not code-signed yet (that needs a paid certificate): the warning is about the missing signature, not about a virus. The green VirusTotal badge next to a download opens its full scan report from about 70 antivirus engines.',
      scanOk: 'No threats: {n} antivirus engines checked this file', scanLink: 'Full report on VirusTotal',
      reqWinAll: '10 / 11, also XP – 8 (Classic)',
      intel: 'Mac with Intel?', silicon: 'Mac with Apple silicon?', ios: 'iPhone and iPad play in Safari: open the page, tap Share, then Add to Home Screen.', iosBtn: 'Open play.aao285.gg' },
    pl: { playOnline: 'Graj online', eyebrow: 'Pobierz', title: 'Launcher', lead: "America's Army 2.8.5 we własnym oknie. Za darmo, aktualizuje się sama.",
      download: 'Pobierz', for: 'na', all: 'Inne systemy', reqWin: 'Windows 10 / 11, 64-bit', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', macGate: 'macOS 15: po pierwszym dwukliku wybierz Gotowe, potem Ustawienia systemowe › Prywatność i ochrona › Otwórz mimo to (tylko raz). Aplikacja nie ma jeszcze notaryzacji Apple.', reqMac: 'Apple silicon albo Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Telefony i tablety, APK', browserQ: 'iPhone, iPad albo bez instalacji?', browserA: 'Graj w przeglądarce', faq: 'Pytania',
      q1: 'Czy AAO285 jest darmowe?', a1: 'Tak. Launcher, gra i serwery są za darmo.',
      q2: 'Czy muszę coś pobierać?', a2: 'Nie. Możesz też grać w przeglądarce na play.aao285.gg. Launcher uruchamia tę samą grę we własnym oknie, na pełnym ekranie, i otwiera linki do serwerów z aao285.gg.',
      q3: 'Jakiego konta używam?', a3: 'Swojego konta AAO285. Założysz je za darmo w launcherze albo na play.aao285.gg.',
      q4: 'Jak sprawdzić plik?', a4: 'Porównaj SHA-256 pobranego pliku z podanym niżej.',
      itchAlso: 'Ten sam launcher także na itch.io. W obu przypadkach aktualizuje się sam.', q5: 'Czy launcher jest bezpieczny?', a5: 'Pobierasz wyłącznie launcher AAO285, te same programy tutaj i na itch.io. Windows i macOS mogą za pierwszym razem pokazać ostrzeżenie, bo launcher nie ma jeszcze podpisu cyfrowego (to płatny certyfikat): ostrzeżenie dotyczy braku podpisu, a nie wirusa. Zielona plakietka VirusTotal przy pobieraniu otwiera pełny raport skanu około 70 antywirusów.',
      scanOk: 'Czysty: sprawdzony przez {n} antywirusów', scanLink: 'Pełny raport na VirusTotal',
      reqWinAll: '10 / 11, także XP – 8 (Classic)',
      intel: 'Mac z procesorem Intel?', silicon: 'Mac z Apple silicon?', ios: 'Na iPhonie i iPadzie grasz w Safari: otwórz stronę, stuknij Udostępnij, potem Do ekranu początkowego.', iosBtn: 'Otwórz play.aao285.gg' },
    de: { playOnline: 'Online spielen', eyebrow: 'Download', title: 'Launcher', lead: "America's Army 2.8.5 im eigenen Fenster. Kostenlos, aktualisiert sich selbst.",
      download: 'Herunterladen', for: 'für', all: 'Andere Systeme', reqWin: 'Windows 10 / 11, 64-Bit', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple Silicon oder Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Smartphones und Tablets, APK', browserQ: 'iPhone, iPad oder ohne Installation?', browserA: 'Im Browser spielen', faq: 'Fragen',
      q1: 'Ist AAO285 kostenlos?', a1: 'Ja. Launcher, Spiel und Server sind kostenlos.',
      q2: 'Muss ich etwas herunterladen?', a2: 'Nein. Du kannst auch im Browser auf play.aao285.gg spielen. Der Launcher startet dasselbe Spiel im eigenen Fenster, im Vollbild, und öffnet Server-Links von aao285.gg.',
      q3: 'Welches Konto nutze ich?', a3: 'Dein AAO285-Konto. Du erstellst es kostenlos im Launcher oder auf play.aao285.gg.',
      q4: 'Wie prüfe ich die Datei?', a4: 'Vergleiche den SHA-256 der Datei mit dem unten.',
      itchAlso: 'Derselbe Launcher auch auf itch.io. Er aktualisiert sich so oder so selbst.', q5: 'Ist der Launcher sicher?', a5: 'Der Download enthält nur den AAO285-Launcher, hier und auf itch.io dieselben Programme. Windows und macOS können beim ersten Start warnen, weil der Launcher noch nicht signiert ist (dafür braucht es ein kostenpflichtiges Zertifikat): Die Warnung betrifft die fehlende Signatur, keinen Virus. Das grüne VirusTotal-Abzeichen neben einem Download öffnet den vollständigen Scanbericht von rund 70 Virenscannern.',
      scanOk: 'Sauber: von {n} Virenscannern geprüft', scanLink: 'Vollständiger Bericht auf VirusTotal',
      reqWinAll: '10 / 11, auch XP – 8 (Classic)',
      intel: 'Mac mit Intel?', silicon: 'Mac mit Apple Silicon?', ios: 'iPhone und iPad spielen in Safari: Seite öffnen, Teilen, dann Zum Home-Bildschirm.', iosBtn: 'play.aao285.gg öffnen' },
    nl: { playOnline: 'Online spelen', eyebrow: 'Download', title: 'Launcher', lead: "America's Army 2.8.5 in een eigen venster. Gratis, werkt zichzelf bij.",
      download: 'Downloaden', for: 'voor', all: 'Andere systemen', reqWin: 'Windows 10 / 11, 64-bit', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple silicon of Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Telefoons en tablets, APK', browserQ: 'iPhone, iPad of zonder installatie?', browserA: 'Speel in de browser', faq: 'Vragen',
      q1: 'Is AAO285 gratis?', a1: 'Ja. De launcher, de game en de servers zijn gratis.',
      q2: 'Moet ik iets downloaden?', a2: 'Nee. Je kunt ook in je browser spelen op play.aao285.gg. De launcher draait dezelfde game in een eigen venster, schermvullend, en opent serverlinks van aao285.gg.',
      q3: 'Welk account gebruik ik?', a3: 'Je AAO285-account. Je maakt het gratis aan in de launcher of op play.aao285.gg.',
      q4: 'Hoe controleer ik het bestand?', a4: 'Vergelijk de SHA-256 van het bestand met die hieronder.',
      itchAlso: 'Dezelfde launcher ook op itch.io. Hij werkt zichzelf hoe dan ook bij.', q5: 'Is de launcher veilig?', a5: 'De download bevat alleen de AAO285-launcher, hier en op itch.io dezelfde programma\'s. Windows en macOS kunnen de eerste keer waarschuwen omdat de launcher nog niet ondertekend is (daarvoor is een betaald certificaat nodig): die waarschuwing gaat over de ontbrekende handtekening, niet over een virus. De groene VirusTotal-badge naast een download opent het volledige scanrapport van zo\'n 70 virusscanners.',
      scanOk: 'Schoon: gecontroleerd door {n} virusscanners', scanLink: 'Volledig rapport op VirusTotal',
      reqWinAll: '10 / 11, ook XP – 8 (Classic)',
      intel: 'Mac met Intel?', silicon: 'Mac met Apple silicon?', ios: 'iPhone en iPad spelen in Safari: open de pagina, tik op Deel en dan Zet op beginscherm.', iosBtn: 'Open play.aao285.gg' },
    cs: { playOnline: 'Hrát online', eyebrow: 'Stáhnout', title: 'Launcher', lead: "America's Army 2.8.5 ve vlastním okně. Zdarma, aktualizuje se sama.",
      download: 'Stáhnout', for: 'pro', all: 'Jiné systémy', reqWin: 'Windows 10 / 11, 64bitové', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple silicon nebo Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Telefony a tablety, APK', browserQ: 'iPhone, iPad nebo bez instalace?', browserA: 'Hrát v prohlížeči', faq: 'Otázky',
      q1: 'Je AAO285 zdarma?', a1: 'Ano. Launcher, hra i servery jsou zdarma.',
      q2: 'Musím něco stahovat?', a2: 'Ne. Hrát můžeš i v prohlížeči na play.aao285.gg. Launcher spouští stejnou hru ve vlastním okně, na celou obrazovku, a otevírá odkazy na servery z aao285.gg.',
      q3: 'Jaký účet použiji?', a3: 'Svůj účet AAO285. Založíš ho zdarma v launcheru nebo na play.aao285.gg.',
      q4: 'Jak ověřím soubor?', a4: 'Porovnej SHA-256 staženého souboru s hodnotou níže.',
      itchAlso: 'Stejný launcher i na itch.io. V obou případech se aktualizuje sám.', q5: 'Je launcher bezpečný?', a5: 'Stahuješ jen launcher AAO285, tady i na itch.io stejné programy. Windows a macOS mohou poprvé zobrazit varování, protože launcher zatím není digitálně podepsaný (to vyžaduje placený certifikát): varování se týká chybějícího podpisu, ne viru. Zelený odznak VirusTotal u stahování otevře celou zprávu ze skenu asi 70 antiviry.',
      scanOk: 'Čistý: zkontrolováno {n} antiviry', scanLink: 'Celá zpráva na VirusTotal',
      reqWinAll: '10 / 11, i XP – 8 (Classic)',
      intel: 'Mac s Intelem?', silicon: 'Mac s Apple silicon?', ios: 'Na iPhonu a iPadu se hraje v Safari: otevři stránku, klepni na Sdílet a pak Přidat na plochu.', iosBtn: 'Otevřít play.aao285.gg' },
    hr: { playOnline: 'Igraj online', eyebrow: 'Preuzimanje', title: 'Launcher', lead: "America's Army 2.8.5 u vlastitom prozoru. Besplatno, sama se ažurira.",
      download: 'Preuzmi', for: 'za', all: 'Ostali sustavi', reqWin: 'Windows 10 / 11, 64-bitni', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple silicon ili Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Mobiteli i tableti, APK', browserQ: 'iPhone, iPad ili bez instalacije?', browserA: 'Igraj u pregledniku', faq: 'Pitanja',
      q1: 'Je li AAO285 besplatan?', a1: 'Da. Launcher, igra i serveri su besplatni.',
      q2: 'Moram li išta preuzeti?', a2: 'Ne. Možeš igrati i u pregledniku na play.aao285.gg. Launcher pokreće istu igru u vlastitom prozoru, preko cijelog zaslona, i otvara poveznice na servere s aao285.gg.',
      q3: 'Koji račun koristim?', a3: 'Svoj AAO285 račun. Besplatno ga otvaraš u launcheru ili na play.aao285.gg.',
      q4: 'Kako provjeriti datoteku?', a4: 'Usporedi SHA-256 preuzete datoteke s onim ispod.',
      itchAlso: 'Isti launcher i na itch.io. U oba slučaja sam se ažurira.', q5: 'Je li launcher siguran?', a5: 'Preuzimaš samo AAO285 launcher, isti programi ovdje i na itch.io. Windows i macOS mogu prvi put prikazati upozorenje jer launcher još nije digitalno potpisan (za to treba plaćeni certifikat): upozorenje se odnosi na nedostatak potpisa, a ne na virus. Zelena VirusTotal oznaka uz preuzimanje otvara cijelo izvješće skeniranja oko 70 antivirusa.',
      scanOk: 'Čisto: provjerilo {n} antivirusa', scanLink: 'Cijelo izvješće na VirusTotalu',
      reqWinAll: '10 / 11, i XP – 8 (Classic)',
      intel: 'Mac s Intelom?', silicon: 'Mac s Apple siliconom?', ios: 'Na iPhoneu i iPadu igra se u Safariju: otvori stranicu, dodirni Dijeli pa Dodaj na početni zaslon.', iosBtn: 'Otvori play.aao285.gg' },
    es: { playOnline: 'Jugar online', eyebrow: 'Descargar', title: 'Launcher', lead: "America's Army 2.8.5 en su propia ventana. Gratis, se actualiza sola.",
      download: 'Descargar', for: 'para', all: 'Otros sistemas', reqWin: 'Windows 10 / 11, 64 bits', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple silicon o Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Móviles y tabletas, APK', browserQ: '¿iPhone, iPad o sin instalar?', browserA: 'Juega en el navegador', faq: 'Preguntas',
      q1: '¿AAO285 es gratis?', a1: 'Sí. El launcher, el juego y los servidores son gratis.',
      q2: '¿Tengo que descargar algo?', a2: 'No. También puedes jugar en el navegador en play.aao285.gg. El launcher ejecuta el mismo juego en su propia ventana, a pantalla completa, y abre los enlaces de servidores de aao285.gg.',
      q3: '¿Qué cuenta uso?', a3: 'Tu cuenta de AAO285. La creas gratis en el launcher o en play.aao285.gg.',
      q4: '¿Cómo compruebo el archivo?', a4: 'Compara el SHA-256 del archivo descargado con el de abajo.',
      itchAlso: 'El mismo launcher también en itch.io. Se actualiza solo en ambos casos.', q5: '¿Es seguro el launcher?', a5: 'La descarga contiene solo el launcher de AAO285, los mismos programas aquí y en itch.io. Windows y macOS pueden avisar la primera vez porque el launcher aún no está firmado digitalmente (requiere un certificado de pago): el aviso es por la falta de firma, no por un virus. La insignia verde de VirusTotal junto a una descarga abre el informe completo del análisis de unos 70 antivirus.',
      scanOk: 'Limpio: revisado por {n} antivirus', scanLink: 'Informe completo en VirusTotal',
      reqWinAll: '10 / 11, también XP – 8 (Classic)',
      intel: '¿Mac con Intel?', silicon: '¿Mac con Apple silicon?', ios: 'En iPhone y iPad se juega en Safari: abre la página, toca Compartir y luego Añadir a pantalla de inicio.', iosBtn: 'Abrir play.aao285.gg' },
    fr: { playOnline: 'Jouer en ligne', eyebrow: 'Télécharger', title: 'Launcher', lead: "America's Army 2.8.5 dans sa propre fenêtre. Gratuit, se met à jour tout seul.",
      download: 'Télécharger', for: 'pour', all: 'Autres systèmes', reqWin: 'Windows 10 / 11, 64 bits', reqXp: 'XP SP3, Vista, 7, 8 · Launcher Classic', reqMac: 'Apple silicon ou Intel', reqLinux: 'x86-64, AppImage',
      reqAndroid: 'Téléphones et tablettes, APK', browserQ: 'iPhone, iPad ou sans installation ?', browserA: 'Jouer dans le navigateur', faq: 'Questions',
      q1: 'AAO285 est-il gratuit ?', a1: "Oui. Le launcher, le jeu et les serveurs sont gratuits.",
      q2: 'Dois-je télécharger quelque chose ?', a2: "Non. Tu peux aussi jouer dans ton navigateur sur play.aao285.gg. Le launcher lance le même jeu dans sa propre fenêtre, en plein écran, et ouvre les liens de serveurs d'aao285.gg.",
      q3: 'Quel compte utiliser ?', a3: "Ton compte AAO285. Tu le crées gratuitement dans le launcher ou sur play.aao285.gg.",
      q4: 'Comment vérifier le fichier ?', a4: 'Compare le SHA-256 du fichier téléchargé avec celui ci-dessous.',
      itchAlso: 'Le même launcher aussi sur itch.io. Il se met à jour tout seul dans les deux cas.', q5: 'Le launcher est-il sûr ?', a5: 'Le téléchargement contient uniquement le launcher AAO285, les mêmes programmes ici et sur itch.io. Windows et macOS peuvent afficher un avertissement au premier lancement car le launcher n\'est pas encore signé numériquement (il faut un certificat payant) : l\'avertissement concerne l\'absence de signature, pas un virus. Le badge vert VirusTotal à côté d\'un téléchargement ouvre le rapport complet d\'analyse d\'environ 70 antivirus.',
      scanOk: 'Sain : vérifié par {n} antivirus', scanLink: 'Rapport complet sur VirusTotal',
      reqWinAll: '10 / 11, aussi XP – 8 (Classic)',
      intel: 'Mac Intel ?', silicon: 'Mac Apple silicon ?', ios: "Sur iPhone et iPad, on joue dans Safari : ouvre la page, touche Partager puis Sur l'écran d'accueil.", iosBtn: 'Ouvrir play.aao285.gg' }
  };
  let lang = 'en';
  const t = k => (T[lang] && T[lang][k]) || T.en[k];

  // Platforms: file key in latest.json, name, version key, SHA key.
  const BASE = 'https://aao285.gg/downloads/';
  const P = {
    win: { name: 'Windows', ver: 'winVersion', sha: 'winZipSha256' },
    xp: { name: 'Windows XP – 8', label: 'Classic', ver: 'xpVersion', sha: 'xpZipSha256' },
    mac: { name: 'macOS', label: 'Apple silicon', ver: 'macVersion', sha: 'macSha256' },
    macIntel: { name: 'macOS', label: 'Intel', ver: 'macVersion', sha: 'macIntelSha256' },
    linux: { name: 'Linux', ver: 'linuxVersion', sha: 'linuxSha256' },
    android: { name: 'Android', ver: 'androidVersion', sha: 'androidSha256' }
  };
  // Start values = the links written in the page (crawlers and no-JS visitors get the same files).
  const info = {};
  let scans = {};   // scans.json: VirusTotal results checked by the owner, keyed by SHA-256
  const scanOf = f => { const r = scans[info[f]?.sha]; return r && r.detected === 0 && r.engines ? r : null; };
  const vtUrl = sha => 'https://www.virustotal.com/gui/file/' + sha;
  for (const a of $$('[data-file]')) info[a.dataset.file] = { url: a.href, version: (a.querySelector('.dl-v')?.textContent || '').split(' · ')[0], size: (a.querySelector('.dl-v')?.textContent || '').split(' · ')[1] || '', sha: '' };

  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const os = ios ? 'ios' : /Android/.test(ua) ? 'android' : /Windows NT (5\.|6\.[0-3])/.test(ua) ? 'xp' : /Mac OS X|Macintosh/.test(ua) ? 'mac' : /Linux|X11|CrOS/.test(ua) ? 'linux' : 'win';
  let macFile = 'mac';   // Apple silicon unless the browser says x86 (Chromium tells, Safari does not: the other one is one click away)

  const mb = n => n >= 1e6 ? (n / 1048576).toFixed(n >= 1e8 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ext = url => (/\.([a-z]+)$/i.exec(url) || [])[1]?.toUpperCase() || '';
  const meta = f => [info[f].version, info[f].size, ext(info[f].url)].filter(Boolean).join(' · ');

  function paintCards() {
    for (const a of $$('[data-file]')) {
      const f = a.dataset.file, i = info[f];if (!i) continue;
      a.href = i.url;const v = a.querySelector('.dl-v');if (v) v.textContent = [i.version, i.size].filter(Boolean).join(' · ');
    }
    for (const c of $$('.dl-card')) {
      c.classList.toggle('is-you', c.dataset.os === os || (os === 'xp' && c.dataset.os === 'win'));
      const chip = c.querySelector('.dl-card-scan'), f = c.querySelector('.dl-get')?.dataset.file, r = f && scanOf(f);
      if (chip) { chip.hidden = !r;if (r) { chip.href = vtUrl(info[f].sha);chip.lastChild.textContent = ` VirusTotal ${r.detected}/${r.engines}`; } }
    }
  }

  function paintMain() {
    const ico = $('#dlMainIco'), forEl = $('#dlMainFor'), m = $('#dlMeta') || $('#dlMainMeta'), btn = $('#dlMainBtn'), alt = $('#dlMainAlt');
    alt.replaceChildren();alt.hidden = true;
    if (os === 'ios') {
      $('#dlScan').hidden = true;
      ico.innerHTML = '';forEl.textContent = 'iPhone / iPad';m.textContent = t('ios');m.classList.remove('mono');
      btn.textContent = t('iosBtn');btn.href = 'https://play.aao285.gg/';return;
    }
    const f = os === 'mac' ? macFile : os, card = document.querySelector(`.dl-card[data-os="${os === 'xp' ? 'win' : os}"] .dl-ico svg`);
    ico.innerHTML = card ? card.outerHTML : '';
    forEl.textContent = P[f].name + (P[f].label ? ' · ' + P[f].label : '');
    m.textContent = meta(f);btn.href = info[f].url;btn.textContent = t('download');
    const sc = $('#dlScan'), r = scanOf(f);sc.hidden = !r;
    if (r) { sc.href = vtUrl(info[f].sha);sc.querySelector('.dl-scan-n').textContent = `${r.detected}/${r.engines}`;
      sc.querySelector('.dl-scan-t').textContent = t('scanOk').replace('{n}', r.engines);sc.querySelector('.dl-scan-l').textContent = t('scanLink') + ' ›'; }
    if (os === 'mac') {   // the other Mac build, one click away
      const other = macFile === 'mac' ? 'macIntel' : 'mac', a = document.createElement('a');
      a.href = info[other].url;a.textContent = P[other].label;
      alt.append(t(other === 'macIntel' ? 'intel' : 'silicon') + ' ', a);alt.hidden = false;
      const note = document.createElement('span');note.className = 'dl-alt-note';note.textContent = t('macGate');alt.append(note);
    }
  }

  function setLang(l) {
    lang = L.ok(l) ? (l === 'en-GB' ? 'en' : l) : 'en';
    for (const n of $$('[data-t]')) { if (n.dataset.t0 === undefined) n.dataset.t0 = n.textContent;n.textContent = t(n.dataset.t) || n.dataset.t0; }
    document.title = `${t('download')} · AAO285 Launcher · America's Army 2.8.5`;
    paintMain();showLang(l);
  }
  const showLang = L.picker($('.lang-current'), $('.lang-menu'), l => setLang(l));
  setLang(L.initial());

  // Apple silicon or Intel (Chromium only).
  if (os === 'mac' && navigator.userAgentData?.getHighEntropyValues)
    navigator.userAgentData.getHighEntropyValues(['architecture']).then(v => { if (v.architecture === 'x86') { macFile = 'macIntel';paintMain(); } }).catch(() => {});

  // Current files: latest.json, then the size of each file (HEAD, same site).
  fetch('/downloads/latest.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(async j => {
    if (!j) return;
    if (j.xp && j.xp.version) j.xpVersion = j.xp.version;   // Classic launcher (Windows XP to 8): {version, url, sha256} for its updater, zip for the page
    // Stable names (owner, 7 Nov 2026): the same file name every release ("AAO285 Launcher.zip" holds the Windows 10-11
    // installer and the Classic launcher for XP-8), so download counts and file reputation add up. stable.json
    // (deploy/downloads/stable-downloads.py) carries the SHA-256 of the combined zip; the others come from latest.json.
    const st = await fetch('/downloads/stable.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    scans = await fetch('/downloads/scans.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({})) || {};
    const url = { win: `${BASE}AAO285-Launcher.zip`, xp: `${BASE}AAO285-Launcher.zip`, mac: `${BASE}AAO285-Launcher-macOS.zip`, macIntel: `${BASE}AAO285-Launcher-macOS-Intel.zip`, linux: BASE + (st?.linux?.name || 'AAO285-Launcher-Linux.AppImage'), android: j.android };
    for (const [f, p] of Object.entries(P)) {
      if (!/^https:\/\/aao285\.gg\/downloads\//.test(url[f] || '')) continue;
      const lz = (f === 'win' || f === 'xp') ? st?.launcherZip : null;
      info[f] = { url: url[f], version: j[p.ver] || '', size: info[f]?.size || '', sha: lz ? lz.sha256 : (j[p.sha] || '') };
    }
    await Promise.all(Object.keys(info).map(f => fetch(info[f].url, { method: 'HEAD' })
      .then(r => { const n = +r.headers.get('content-length'); if (r.ok && n) info[f].size = mb(n); }).catch(() => {})));
    paintCards();paintMain();
  }).catch(() => {});
  paintCards();
})();

// Server package (server_package.py writes /downloads/server/server.json): version, size, game files size.
fetch('/downloads/server/server.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
  if (!j || !j.zip) return;
  const b = document.getElementById('srvPkgBtn'); if (b) b.href = j.zip;
  const v = document.getElementById('srvPkgV'); if (v) v.textContent = j.version + ' · ' + (j.size / 1e6).toFixed(1) + ' MB';
  const m = document.getElementById('srvPkgMeta'); if (m) m.textContent = 'aao285-server · ZIP · SHA-256 ' + j.sha256.slice(0, 16) + '…';
  const g = document.getElementById('srvGameMeta'); if (g && j.game) g.textContent = j.game.files + ' files · ' + (j.game.bytes / 1e9).toFixed(2) + ' GB';
}).catch(() => {});
