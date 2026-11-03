// aao285.gg website: language picker (English default, Polski), live data from the launcher API (players online,
// servers, Tracker podium and top 10), rank ladder, header state, map strip, reveal-on-scroll. No frameworks, no tracking.
(() => {
  const PLAY = 'https://play.aao285.gg';
  const RANKS = [['Recruit','RCT','recruit',10],['Private','PVT','pvt',20],['Private First Class','PFC','pfc',30],['Corporal','CPL','cpl',40],['Sergeant','SGT','sgt',50],
    ['Staff Sergeant','SSG','ssg',60],['Sergeant First Class','SFC','sfc',70],['Master Sergeant','MSG','msg',80],['Sergeant Major','SGM','sgm',90],['Lieutenant','LT','1lt',100],
    ['Captain','CPT','cpt',104],['Major','MAJ','maj',107],['General','GEN','gen',110]];
  const PL = {
    tracker:'Tracker',donate:'Wesprzyj',help:'Pomoc',signIn:'Zaloguj',heroEyebrow:"America's Army 2.8.5 w przeglądarce",heroL1:'Klasyk wraca!',heroHooah:'Hooah,',heroL2:'żołnierzu!',testServer:'Serwer testowy',f2p:'Free to play',
    heroLead:"Klasyczne America's Army uruchomione w przeglądarce. Jedno konto, Twoja nazwa w grze i serwery społeczności.",playOnline:'Graj online',playersOnline:'Graczy online',
    liveServer:'Serwer na żywo',official:'Oficjalny',players:'graczy',disclaimer:"Projekt fanowski, niezwiązany z armią USA. America's Army jest znakiem towarowym armii USA.",
    tPlayers:'Graczy w Trackerze',tKills:'Zabójstw w statystykach',tServers:'Serwerów online',tMaps:'Klasycznych map',
    srvEyebrow:'Teraz na froncie',srvTitle:'Serwery',openBrowser:'Otwórz listę serwerów',colServer:'Serwer',colMap:'Mapa',colPlayers:'Gracze',loading:'Wczytywanie...',
    rkEyebrow:'Personnel Jacket · Honor · jak w Battletrackerze',fullTracker:'Pełny Tracker',colPlayer:'Gracz',colHonor:'Honor',colKills:'Zabójstwa',colDeaths:'Śmierci',colScore:'Wynik',
    howEyebrow:'Trzy kroki do akcji',howTitle:'Z przeglądarki prosto na linię frontu',s1t:'Zaciąg',s1:'Załóż konto z nazwą gracza albo zaloguj się przez Discord lub Google. To Twoja nazwa w grze, w tabeli wyników i w Personnel Jacket.',
    s2t:'Wybierz serwer',s2:'Zobacz mapę, graczy i ping, dołącz jednym kliknięciem. Treningi uczą podstaw, a tryb free roam pozwala pochodzić po mapach.',
    s3t:'Do boju',s3:'Gra ładuje się w karcie. Wybierz drużynę i klasę uzbrojenia, przestrzegaj zasad ROE i wykonaj misję razem z drużyną.',
    featEyebrow:'Dlaczego AAO285',featTitle:'Gra, którą pamiętasz, bez kombinowania',fOrigTag:'Klient 2.8.5',f1t:'Oryginał, nie remake',
    f1:'W przeglądarce działa sama gra 2.8.5: te same mapy, bronie, balistyka, ROE i przebieg rund, które pamiętasz. Otwierasz link i jesteś na froncie.',
    f2t:'Honor i Personnel Jacket',f2:'Honor, insygnia stopni, statystyki na każdej mapie i historia nicków, jak za czasów Battletrackera. Każda runda z serwera z Trackerem trafia do Twojego jacketu.',
    f3t:'Jeden świat, każde urządzenie',f3:'Gracze z przeglądarki, z launchera na PC (Windows XP do 11) i z telefonów spotykają się na tych samych serwerach, z tymi samymi kontami.',
    f4t:'Przede wszystkim fair play',f4:'Zasady ROE, Leavenworth dla teamkillerów, zgłoszenia cheatów i griefingu oraz ekipa moderatorów na czacie i serwerach.',
    f5t:'Ustawienia idą za Tobą',f5:'Rozdzielczość, mysz, dźwięk i pliki ini zapisują się na koncie i wczytują na każdym komputerze, na którym się zalogujesz.',
    ranksEyebrow:'Od rekruta do generała',ranksTitle:'Stopnie według Honoru',ranksLead:'Stopień wynika z Honoru, tak jak w oryginalnej grze. Honor rośnie tylko na serwerach z Trackerem z co najmniej trzema graczami; wynik i cele go podnoszą, kary ROE obniżają.',
    mapsEyebrow:'Klasyczne mapy',mapsTitle:'Każdy teatr działań, w którym walczyłeś',commEyebrow:'Społeczność',commTitle:'Zbierz drużynę',
    dText:'Znajdź drużynę, umawiaj mecze klanowe i scrimy, zgłaszaj błędy i dowiaduj się pierwszy o nowych serwerach i mapach.',dBtn:'Dołącz do Discorda',
    vTitle:'Wesprzyj projekt',vText:'AAO285 jest darmowe i takie zostanie. Wpłaty od 1 do 1000 USD, każdy darczyńca dostaje podziękowanie na czacie. Pieniądze idą na:',
    u1:'Rozwój platformy',u2:'Utrzymanie serwerów',u3:'Działania marketingowe',u4:'Pule nagród w scrimach i turniejach',
    pcTitle:'Launcher na PC',pcText:'Wolisz natywnego klienta? Launcher instaluje i uruchamia oryginalną wersję 2.8.5 na Windows XP SP3 do Windows 11 i łączy z tymi samymi serwerami.',soon:'Wkrótce',
    faqTitle:'Pytania z koszar',q1:'Czy to jest darmowe?',a1:'Tak. Gra jest darmowa i nie ma płatnych przewag w grze.',
    q2:'Czego potrzebuję, żeby grać?',a2:'Komputera z Windows, macOS lub Linuksem oraz Chrome albo Edge. Przy pierwszym starcie gra pobiera i zapisuje pliki (około 1,2 GB); kolejne starty są dużo szybsze.',
    q3:'Jakie przeglądarki i komputery są obsługiwane?',a3:'Najlepiej działają aktualne Chrome, Edge i Firefox; Safari jest obsługiwane. Wystarczy każdy współczesny komputer lub laptop, zalecane klawiatura i mysz. Na telefonach jest sterowanie dotykowe.',
    q4:'Czy działa moje stare konto?',a4:'Oryginalne serwery logowania już nie istnieją, więc konta są na naszych serwerach. Załóż nowe konto; możesz zachować dawną nazwę gracza, jeśli jest wolna.',
    q5:'Czy to oficjalna gra?',a5:'Nie. AAO285 to niekomercyjny projekt fanowski, który utrzymuje przy życiu społeczność 2.8.5. Nie jest związany z armią USA ani przez nią wspierany.',
    q6:'Czy mogę postawić własny serwer?',a6:'Tak, poradnik do serwera dedykowanego jest w przygotowaniu. Serwery społeczności pojawiają się w tej samej liście serwerów dla wszystkich graczy.',
    ctaTitle:'Twoja drużyna czeka.',footNote:"Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. America's Army jest znakiem towarowym armii USA. Treści gry należą do ich właścicieli.",
    noServers:'Serwery wkrótce wrócą online.',join:'Dołącz',honorShort:'Honor',kills:'zabójstw'
  };
  const nodes = [...document.querySelectorAll('[data-i18n]')];
  const EN = Object.fromEntries(nodes.map(n => [n.dataset.i18n, n.textContent]));
  Object.assign(EN, { noServers: 'Servers will be back online soon.', join: 'Join', honorShort: 'Honor', kills: 'kills' });
  let lang = 'en';const t = k => (lang === 'pl' ? PL : EN)[k] || EN[k] || k;
  const btn = document.querySelector('.lang-current'), menu = document.querySelector('.lang-menu');
  function setLang(l) {
    lang = l === 'pl' ? 'pl' : 'en';for (const n of nodes) { const v = (lang === 'pl' ? PL : EN)[n.dataset.i18n]; if (v) n.textContent = v; }
    document.documentElement.lang = lang;
    for (const b of menu.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    btn.querySelector('.lang-name').textContent = lang === 'pl' ? 'Polski' : 'English';btn.querySelector('.lang-flag').src = `assets/icons/flag-${lang}-small.svg`;
    try { localStorage.setItem('aaoLang', lang); } catch {}
    renderRanks();renderLive();
  }
  const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
  document.addEventListener('click', e => { if (!e.target.closest('.lang')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  for (const b of menu.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { setLang(b.dataset.lang); closeMenu(); });

  const onScroll = () => document.body.classList.toggle('scrolled', scrollY > 40);addEventListener('scroll', onScroll, { passive: true });onScroll();
  const strip = document.getElementById('mapStrip');
  for (const b of document.querySelectorAll('[data-scroll]')) b.addEventListener('click', () => strip.scrollBy({ left: Number(b.dataset.scroll) * strip.clientWidth * 0.8, behavior: 'smooth' }));
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' }) : null;
  const reveal = () => { for (const el of document.querySelectorAll('.tile,.step,.feature,.map-tile,.comm,.qa,.cta,.pod,.rank,.panel')) if (io && !el.classList.contains('reveal')) { el.classList.add('reveal'); io.observe(el); } };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Number(n || 0).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-US');
  const thumb = m => 'assets/maps/' + String(m || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.jpg';
  const flag = c => c ? `assets/flags/${esc(String(c).toLowerCase())}.svg` : '';
  const kdClass = k => k >= 1.2 ? 'good' : k >= 1 ? 'mid' : 'bad';

  function renderRanks() {
    document.getElementById('ranks').innerHTML = RANKS.map(([n, a, i, h]) => `<div class="rank"><img src="assets/ranks/${i}.svg" alt=""><strong>${a}</strong><span>${esc(n)}<br>${t('honorShort')} ${h}+</span></div>`).join('');
  }
  let live = { servers: null, tracker: null, online: 0 };
  function renderLive() {
    document.getElementById('statOnline').textContent = num(live.online);
    const list = live.servers;
    if (list) {
      document.getElementById('tServers').textContent = num(list.filter(s => s.status === 'online').length);
      const best = [...list].filter(s => s.status === 'online').sort((a, b) => b.players - a.players)[0];
      if (best) { document.getElementById('heroMap').textContent = best.map; document.getElementById('heroShot').src = thumb(best.map); document.getElementById('heroPlayers').textContent = `${best.players} / ${best.maxPlayers}`; }
      document.getElementById('serverRows').innerHTML = list.length ? list.map(s => { const full = s.players >= s.maxPlayers;
        return `<a class="srow" href="${PLAY}/"><img class="thumb" src="${thumb(s.map)}" alt="" onerror="this.src='assets/maps/urban-assault.jpg'"><img class="flag" src="${flag(s.country)}" alt="">
        <span class="sname"><strong>${esc(s.name)}</strong><span class="tags">${s.official ? `<span class="tag tag-official">${t('official')}</span>` : ''}${s.test ? '<span class="tag tag-test">Test</span>' : ''}</span></span>
        <span class="smap">${esc(s.map)}</span><span class="fill"><span class="mono">${s.players} / ${s.maxPlayers}</span><span class="meter${full ? ' full' : ''}"><span style="width:${Math.round(100 * Math.min(1, s.players / s.maxPlayers))}%"></span></span></span>
        <span class="btn btn-outline go">${t('join')}</span></a>`; }).join('') : `<p class="empty">${t('noServers')}</p>`;
    }
    const rk = live.tracker;
    if (rk) {
      document.getElementById('tPlayers').textContent = num(rk.totals?.players);document.getElementById('tKills').textContent = num(rk.totals?.kills);
      const rows = rk.rows || [];
      document.getElementById('podium').innerHTML = rows.slice(0, 3).map((r, i) => `<div class="pod p${i + 1}"><span class="pos">${r.position}</span><img class="ins" src="assets/ranks/${esc(r.rank?.icon || 'recruit')}.svg" alt="">
        <div class="who"><strong>${r.country ? `<img src="${flag(r.country)}" alt="">` : ''}${esc(r.name)}</strong><span>${esc(r.rank?.name || '')} · ${t('honorShort')} ${r.honor}</span><b>${num(r.kills)} ${t('kills')} · K/D ${r.kd.toFixed(2)}</b></div></div>`).join('');
      document.querySelector('#rkTable tbody').innerHTML = rows.slice(0, 10).map(r => `<tr><td>${r.position}</td><td><span class="pl">${r.country ? `<img class="f" src="${flag(r.country)}" alt="">` : ''}<img class="i" src="assets/ranks/${esc(r.rank?.icon || 'recruit')}.svg" alt="">${esc(r.name)}</span></td>
        <td class="n honor">${r.honor}</td><td class="n kills">${num(r.kills)}</td><td class="n deaths hide-sm">${num(r.deaths)}</td><td class="n"><span class="kd ${kdClass(r.kd)}">${r.kd.toFixed(2)}</span></td><td class="n score hide-sm">${num(r.score)}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">-</td></tr>`;
    }
    reveal();
  }
  async function load() {
    try { const r = await fetch(PLAY + '/api/servers', { credentials: 'omit' }); if (r.ok) { const d = await r.json(); live.servers = (d.servers || []).filter(s => !s.demo); live.online = d.online || 0; } } catch {}
    try { const r = await fetch(PLAY + '/api/stats/tracker?tab=players&page=1', { credentials: 'omit' }); if (r.ok) live.tracker = await r.json(); } catch {}
    renderLive();
  }
  let saved = null; try { saved = localStorage.getItem('aaoLang'); } catch {}
  setLang(saved || ((navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en'));
  load();setInterval(load, 60000);
})();
