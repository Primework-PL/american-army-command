// aao285.gg website: language switch (EN default, PL second), live server numbers from the launcher API,
// header state, mobile menu, map strip buttons and reveal-on-scroll. No frameworks, no tracking.
(() => {
  const PLAY = 'https://play.aao285.gg';
  const PL = {
    navHow:'Jak grać',navServers:'Serwery',navMaps:'Mapy',navCommunity:'Społeczność',navFaq:'FAQ',play:'Graj',
    heroEyebrow:'Klasyczna taktyczna strzelanka 2.8.5 · w przeglądarce',heroTitle1:'Z powrotem',heroTitle2:'na froncie.',
    heroLead:'Oryginalna gra 2.8.5, nie remake, uruchomiona w przeglądarce. Załóż konto, wybierz serwer i po chwili jesteś w drużynie. Bez instalacji, bez łatek, bez szukania starych plików.',
    playBrowser:'Graj w przeglądarce',howItWorks:'Jak to działa',statOnline:'Graczy online',statServers:'Serwery',statMaps:'Klasyczne mapy',
    statPrice:'Cena',free:'Za darmo',heroFine:'Działa w Chrome, Edge, Safari i Firefox na komputerze i laptopie. Projekt fanowski, niezwiązany z armią USA.',
    frontTitle:'Teraz na froncie',frontLive:'Na żywo',soonServer:'Kolejne serwery',soonMaps:'Bridge Crossing, Pipeline, SF Hospital',soon:'Wkrótce',
    joinServer:'Dołącz do serwera',howEyebrow:'Trzy kroki do akcji',howTitle:'Z przeglądarki prosto na linię frontu',
    step1Title:'Zaciąg',step1Text:'Załóż konto z nazwą gracza. To Twoja nazwa w grze, w tabeli wyników i w Personnel Jacket.',
    step2Title:'Wybierz serwer',step2Text:'Przeglądaj serwery, zobacz mapę, graczy i ping, dołącz jednym kliknięciem. Mapy treningowe pomogą nauczyć się podstaw.',
    step3Title:'Do boju',step3Text:'Gra ładuje się w karcie. Wybierz drużynę i klasę uzbrojenia, przestrzegaj zasad ROE i wykonaj misję razem z drużyną.',
    featEyebrow:'Dlaczego AAO285',featTitle:'Gra, którą pamiętasz, bez kombinowania',
    f1Title:'Oryginał, nie remake',f1Text:'W przeglądarce działa sam klient 2.8.5: te same mapy, bronie, balistyka, ROE i przebieg rund. Przetłumaczony na WebAssembly i rysowany przez WebGL, więc startuje z linku.',
    f2Title:'Honor i Personnel Jacket',f2Text:'Honor, insygnia stopni, statystyki na każdej mapie i historia nicków, jak za czasów Battletrackera. Każda runda trafia do Twojego jacketu.',
    f3Title:'Jeden świat, każde urządzenie',f3Text:'Gracze z przeglądarki, z launchera na PC (Windows XP do 11) i z telefonów spotykają się na tych samych serwerach, z tymi samymi kontami.',
    f4Title:'Przede wszystkim fair play',f4Text:'Zasady ROE, zgłoszenia cheatów i griefingu oraz ekipa moderatorów na czacie i serwerach. VIP jest wyłącznie kosmetyczny, nigdy nie daje przewagi.',
    f5Title:'Ustawienia idą za Tobą',f5Text:'Rozdzielczość, mysz, dźwięk i pliki ini zapisują się na koncie i wczytują na każdym komputerze, na którym się zalogujesz.',
    mapsEyebrow:'Klasyczne mapy',mapsTitle:'Każdy teatr działań, w którym walczyłeś',commEyebrow:'Społeczność',commTitle:'Zbierz drużynę',
    discordTitle:'Discord',discordText:'Znajdź drużynę, umawiaj mecze klanowe, zgłaszaj błędy i dowiaduj się pierwszy o nowych serwerach i mapach.',discordBtn:'Dołącz do Discorda',
    vipTitle:'Wesprzyj projekt',vipText:'Serwery kosztują co miesiąc. Comiesięczna wpłata daje odznakę VIP, wyróżnioną nazwę na czacie, kanał VIP na Discordzie i wcześniejszy dostęp do serwerów testowych. Bez przewagi w grze.',vipBtn:'Wesprzyj',
    pcTitle:'Launcher na PC',pcText:'Wolisz natywnego klienta? Launcher instaluje i uruchamia oryginalną wersję 2.8.5 na Windows XP SP3 do Windows 11 i łączy z tymi samymi serwerami.',
    faqTitle:'Pytania z koszar',q1:'Czy to jest darmowe?',a1:'Tak. Gra jest darmowa. Wpłaty utrzymują serwery i dają tylko kosmetyczne dodatki VIP.',
    q2:'Czy muszę coś instalować?',a2:'Nie. Gra działa w karcie przeglądarki. Przy pierwszym uruchomieniu pobiera pliki gry raz i trzyma je w przeglądarce, więc kolejny start jest dużo szybszy.',
    q3:'Jakie przeglądarki i komputery są obsługiwane?',a3:'Aktualne Chrome, Edge, Safari i Firefox na Windows, macOS i Linuksie, z kartą graficzną obsługującą WebGL2. Zalecane klawiatura i mysz; na telefonach jest sterowanie dotykowe.',
    q4:'Czy działa moje stare konto?',a4:'Oryginalne serwery logowania już nie istnieją, więc konta są na naszych serwerach. Załóż nowe konto w launcherze; możesz zachować dawną nazwę gracza, jeśli jest wolna.',
    q5:'Czy to oficjalna gra?',a5:'Nie. AAO285 to niekomercyjny projekt fanowski, który utrzymuje przy życiu społeczność 2.8.5. Nie jest związany z armią USA ani przez nią wspierany.',
    q6:'Czy mogę postawić własny serwer?',a6:'Tak, poradnik do serwera dedykowanego jest w przygotowaniu. Serwery społeczności pojawiają się w tej samej przeglądarce serwerów dla wszystkich graczy.',
    ctaTitle:'Twoja drużyna czeka.',footNote:'Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. Treści gry należą do ich właścicieli.'
  };
  const nodes = [...document.querySelectorAll('[data-i18n]')];
  const EN = Object.fromEntries(nodes.map(n => [n.dataset.i18n, n.textContent]));
  const setLang = lang => {
    const dict = lang === 'pl' ? PL : EN;
    for (const n of nodes) { const v = dict[n.dataset.i18n]; if (v) n.textContent = v; }
    document.documentElement.lang = lang;
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    try { localStorage.setItem('aaoLang', lang); } catch {}
  };
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
  let saved = null; try { saved = localStorage.getItem('aaoLang'); } catch {}
  setLang(saved || ((navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en'));

  // Header: solid glass after scrolling; mobile menu.
  const top = document.querySelector('.top'), nav = document.querySelector('.nav'), menu = document.querySelector('.menu-btn');
  const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  menu.addEventListener('click', () => { const open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); } });

  // Map strip buttons.
  const strip = document.getElementById('mapStrip');
  for (const b of document.querySelectorAll('[data-scroll]')) b.addEventListener('click', () => strip.scrollBy({ left: Number(b.dataset.scroll) * strip.clientWidth * 0.8, behavior: 'smooth' }));

  // Reveal sections as they come into view.
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -10% 0px' }) : null;
  for (const el of document.querySelectorAll('.step,.feature,.map,.comm,.qa,.cta')) { if (io) { el.classList.add('reveal'); io.observe(el); } }

  // Live numbers from the launcher API (players online, servers with players). Quietly keeps the placeholders if the
  // API is unreachable (e.g. while play.aao285.gg is password-protected).
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thumb = map => 'assets/maps/' + String(map || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.jpg';
  async function live() {
    try {
      const r = await fetch(PLAY + '/api/servers', { credentials: 'omit' });
      if (!r.ok) return;
      const d = await r.json(), list = (d.servers || []).filter(s => !s.demo);
      document.getElementById('statOnline').textContent = String(d.online ?? '-');
      document.getElementById('statServers').textContent = String(list.length);
      const rows = list.slice(0, 4).map(s => `<li class="front-row"><img src="${esc(thumb(s.map))}" alt="" loading="lazy" onerror="this.src='assets/maps/urban-assault.jpg'">` +
        `<div class="front-name"><strong>${esc(s.name)}</strong><span>${esc(s.map)}</span></div><span class="mono front-players">${esc(s.players)}/${esc(s.maxPlayers)}</span></li>`);
      if (rows.length) document.getElementById('frontList').innerHTML = rows.join('');
    } catch {}
  }
  live(); setInterval(live, 60000);
})();
