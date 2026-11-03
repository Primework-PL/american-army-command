// aao285.gg/tracker: the public Tracker (players, ranks, clans) and personnel jackets, read live from the launcher's
// stats API on play.aao285.gg (the same data the launcher shows). State lives in the URL hash so links can be shared:
//   #players?q=&country=&map=&period=all&page=1   #ranks   #clans   #player/<name>
(() => {
  const API = 'https://play.aao285.gg/api/stats/';
  const FLAGS = 'at be br cz de fi fr gb hu it lt nl pl pt ro se ua us'.split(' ');
  const COUNTRY = { at:'Austria',be:'Belgium',br:'Brazil',cz:'Czechia',de:'Germany',fi:'Finland',fr:'France',gb:'United Kingdom',hu:'Hungary',it:'Italy',lt:'Lithuania',nl:'Netherlands',pl:'Poland',pt:'Portugal',ro:'Romania',se:'Sweden',ua:'Ukraine',us:'United States' };
  const PL = { eyebrow:"America's Army 2.8.5 · publiczne statystyki",tabPlayers:'Gracze',tabRanks:'Stopnie',tabClans:'Klany',allCountries:'Wszystkie kraje',allMaps:'Wszystkie mapy',
    allTime:'Od początku',d30:'30 dni',d7:'7 dni',loading:'Wczytywanie...',playOnline:'Graj online',home:'Strona główna',
    note:'Liczą się tylko serwery rankingowe i rundy z co najmniej trzema graczami. Historia zaimportowana z Battletrackera / AATrackera jest oznaczona w jackecie.',
    footNote:"Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. America's Army jest znakiem towarowym armii USA." };
  const W = { en:{ search:'Search player',summary:(p,k)=>`Tracking ${p} players with ${k} kills. Only ranked servers count.`,player:'Player',honor:'Honor',kills:'Kills',deaths:'Deaths',score:'Score',time:'Time played',
      page:(a,b)=>`Page ${a} of ${b}`,rank:'Rank',from:'From Honor',players:'Players',activity:'Activity',popularity:'Popularity',experience:'Experience',clan:'Clan',members:'Members',
      noClans:'No clans yet. Clans arrive with the launcher clan tools.',none:'Nobody found.',close:'Close',hours:'Hours',rounds:'Rounds',kph:'Kills / hour',position:'Position',global:'Global',country:'Country',
      honorNext:(n,lv)=>`${n} honor points to Honor ${lv}`,maps:'Maps',map:'Map',names:'Name history',since:'Tracked since',imported:'Imported history',lastSeen:'Last tracked',open:'Open in launcher',err:'Stats are not reachable right now.' },
    pl:{ search:'Szukaj gracza',summary:(p,k)=>`Śledzimy ${p} graczy i ${k} zabójstw. Liczą się tylko serwery rankingowe.`,player:'Gracz',honor:'Honor',kills:'Zabójstwa',deaths:'Śmierci',score:'Wynik',time:'Czas gry',
      page:(a,b)=>`Strona ${a} z ${b}`,rank:'Stopień',from:'Od Honoru',players:'Gracze',activity:'Aktywność',popularity:'Popularność',experience:'Doświadczenie',clan:'Klan',members:'Członkowie',
      noClans:'Na razie nie ma klanów. Pojawią się z narzędziami klanowymi w launcherze.',none:'Nikogo nie znaleziono.',close:'Zamknij',hours:'Godziny',rounds:'Rundy',kph:'Zabójstwa / h',position:'Pozycja',global:'Globalnie',country:'W kraju',
      honorNext:(n,lv)=>`${n} pkt honoru do Honoru ${lv}`,maps:'Mapy',map:'Mapa',names:'Historia nicków',since:'Śledzony od',imported:'Zaimportowana historia',lastSeen:'Ostatnio',open:'Otwórz w launcherze',err:'Statystyki są teraz niedostępne.' } };
  let lang = 'en';const w = k => W[lang][k];
  const nodes = [...document.querySelectorAll('[data-i18n]')];const EN = Object.fromEntries(nodes.map(n => [n.dataset.i18n, n.textContent]));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => n == null ? '-' : Number(n).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-US');
  const hm = s => { s = Math.round(s || 0); return Math.floor(s / 3600) + 'h' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + 'm'; };
  const flag = c => c && FLAGS.includes(String(c).toLowerCase()) ? `../assets/flags/${String(c).toLowerCase()}.svg` : '';
  const ins = i => `../assets/ranks/${esc(i || 'recruit')}.svg`;
  const kd = k => `<span class="kd ${k >= 1.2 ? 'good' : k >= 1 ? 'mid' : 'bad'}">${(k ?? 0).toFixed(2)}</span>`;
  const date = ts => ts ? new Date(ts * 1000).toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '-';
  const $ = s => document.querySelector(s);

  // Language picker (same as the website)
  const lbtn = $('.lang-current'), lmenu = $('.lang-menu');
  function setLang(l) {
    lang = l === 'pl' ? 'pl' : 'en';for (const n of nodes) n.textContent = (lang === 'pl' ? PL : EN)[n.dataset.i18n] || EN[n.dataset.i18n];
    $('#q').placeholder = w('search');document.documentElement.lang = lang;
    for (const b of lmenu.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    lbtn.querySelector('.lang-name').textContent = lang === 'pl' ? 'Polski' : 'English';lbtn.querySelector('.lang-flag').src = `../assets/icons/flag-${lang}-small.svg`;
    try { localStorage.setItem('aaoLang', lang); } catch {}
    fillCountries();route();
  }
  lbtn.onclick = e => { e.stopPropagation(); lmenu.hidden = !lmenu.hidden; };
  document.addEventListener('click', e => { if (!e.target.closest('.lang')) lmenu.hidden = true; });
  for (const b of lmenu.querySelectorAll('[data-lang]')) b.onclick = () => { setLang(b.dataset.lang); lmenu.hidden = true; };

  // State in the hash
  const state = { tab: 'players', q: '', country: '', map: '', period: 'all', page: 1 };
  function readHash() {
    const h = decodeURIComponent(location.hash.slice(1));const m = /^player\/(.+)$/.exec(h);if (m) return { player: m[1] };
    const [tab, qs] = h.split('?');const p = new URLSearchParams(qs || '');
    return { tab: ['players', 'ranks', 'clans'].includes(tab) ? tab : 'players', q: p.get('q') || '', country: p.get('country') || '', map: p.get('map') || '', period: p.get('period') || 'all', page: Number(p.get('page') || 1) };
  }
  const writeHash = () => { const p = new URLSearchParams();for (const k of ['q', 'country', 'map']) if (state[k]) p.set(k, state[k]);if (state.period !== 'all') p.set('period', state.period);if (state.page > 1) p.set('page', state.page);
    const h = state.tab + (p.toString() ? '?' + p : '');if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);load(); };

  function fillCountries() {
    const sel = $('#country'), cur = state.country;sel.length = 1;
    for (const c of FLAGS.slice().sort((a, b) => COUNTRY[a].localeCompare(COUNTRY[b]))) sel.add(new Option(COUNTRY[c], c));sel.value = cur;
  }
  let mapsFilled = false;
  function fillMaps(maps) { if (mapsFilled || !maps) return;const sel = $('#map');for (const m of maps) sel.add(new Option(m, m));sel.value = state.map;mapsFilled = true; }

  let timer = 0;
  $('#q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = $('#q').value.trim(); state.page = 1; writeHash(); }, 300); });
  $('#filters').addEventListener('submit', e => e.preventDefault());
  $('#country').onchange = () => { state.country = $('#country').value; state.page = 1; writeHash(); };
  $('#map').onchange = () => { state.map = $('#map').value; state.page = 1; writeHash(); };
  for (const b of document.querySelectorAll('[data-period]')) b.onclick = () => { state.period = b.dataset.period; state.page = 1; writeHash(); };
  for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { state.tab = b.dataset.tab; state.page = 1; writeHash(); };

  async function api(path) { const r = await fetch(API + path, { credentials: 'omit' }); if (!r.ok) throw new Error(r.status); return r.json(); }

  async function load() {
    for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
    for (const b of document.querySelectorAll('[data-period]')) b.setAttribute('aria-pressed', String(b.dataset.period === state.period));
    $('#filters').style.display = state.tab === 'players' ? '' : 'none';$('#q').value = state.q;$('#country').value = state.country;
    const qs = new URLSearchParams({ tab: state.tab, period: state.period, country: state.country, map: state.map, q: state.q, page: state.page });
    let d;try { d = await api('ranking?' + qs); } catch { $('#table tbody').innerHTML = `<tr><td class="empty">${w('err')}</td></tr>`; return; }
    fillMaps(d.maps);$('#summary').textContent = w('summary')(num(d.totals?.players), num(d.totals?.kills));
    const head = $('#table thead'), body = $('#table tbody');
    $('#podium').innerHTML = '';$('#pager').innerHTML = '';$('#pageInfo').textContent = '';
    if (state.tab === 'players') {
      head.innerHTML = `<tr><th>#</th><th>${w('player')}</th><th class="n">${w('honor')}</th><th class="n">${w('kills')}</th><th class="n hide-sm">${w('deaths')}</th><th class="n">K/D</th><th class="n hide-sm">${w('score')}</th><th class="n hide-sm">${w('time')}</th></tr>`;
      body.innerHTML = d.rows.length ? d.rows.map(r => `<tr><td>${r.position}</td><td><span class="pl" data-player="${esc(r.name)}">${flag(r.country) ? `<img class="f" src="${flag(r.country)}" alt="">` : ''}<img class="i" src="${ins(r.rank?.icon)}" alt="" title="${esc(r.rank?.name || '')}">${esc(r.name)}${r.clan ? ` <span class="chip">${esc(r.clan)}</span>` : ''}</span></td>
        <td class="n honor">${r.honor}</td><td class="n kills">${num(r.kills)}</td><td class="n deaths hide-sm">${num(r.deaths)}</td><td class="n">${kd(r.kd)}</td><td class="n score hide-sm">${num(r.score)}</td><td class="n time hide-sm">${hm(r.seconds)}</td></tr>`).join('') : `<tr><td colspan="8" class="empty">${w('none')}</td></tr>`;
      if (state.page === 1 && !state.q && !state.country && !state.map && state.period === 'all') $('#podium').innerHTML = d.rows.slice(0, 3).map((r, i) => `<div class="pod p${i + 1}" data-player="${esc(r.name)}" style="cursor:pointer"><span class="pos">${r.position}</span><img class="ins" src="${ins(r.rank?.icon)}" alt="">
        <div class="who"><strong>${flag(r.country) ? `<img src="${flag(r.country)}" alt="">` : ''}${esc(r.name)}</strong><span>${esc(r.rank?.name || '')} · Honor ${r.honor}</span><b>${num(r.kills)} ${w('kills').toLowerCase()} · K/D ${(r.kd ?? 0).toFixed(2)}</b></div></div>`).join('');
      $('#pageInfo').textContent = w('page')(d.page, d.pages);
      if (d.pages > 1) $('#pager').innerHTML = Array.from({ length: d.pages }, (_, i) => `<button type="button" data-page="${i + 1}" ${i + 1 === d.page ? 'aria-current="page"' : ''}>${i + 1}</button>`).join('');
      for (const b of document.querySelectorAll('[data-page]')) b.onclick = () => { state.page = Number(b.dataset.page); writeHash(); scrollTo({ top: 0, behavior: 'smooth' }); };
    } else if (state.tab === 'ranks') {
      const ind = (v, c) => v == null ? '-' : `<span class="ind ${c}"><span style="width:${v}%"></span></span>`;
      head.innerHTML = `<tr><th></th><th>${w('rank')}</th><th class="n">${w('from')}</th><th class="n">${w('players')}</th><th class="hide-sm">${w('activity')}</th><th class="hide-sm">${w('popularity')}</th><th class="hide-sm">${w('experience')}</th></tr>`;
      body.innerHTML = d.rows.map(r => `<tr><td><img src="${ins(r.icon)}" alt="" style="width:30px;height:30px"></td><td class="name">${esc(r.name)} <span class="chip">${esc(r.abbr)}</span></td><td class="n honor">${r.score}</td><td class="n">${num(r.players)}</td>
        <td class="hide-sm">${ind(r.indicators?.activity, 'a')}</td><td class="hide-sm">${ind(r.indicators?.popularity, 'p')}</td><td class="hide-sm">${ind(r.indicators?.experience, 'e')}</td></tr>`).join('');
    } else {
      head.innerHTML = `<tr><th>#</th><th>${w('clan')}</th><th class="n">${w('members')}</th><th class="n">${w('kills')}</th><th class="n">K/D</th></tr>`;
      body.innerHTML = d.rows.length ? d.rows.map((r, i) => `<tr><td>${i + 1}</td><td class="name">${esc(r.tag)} ${esc(r.name || '')}</td><td class="n">${num(r.members)}</td><td class="n kills">${num(r.kills)}</td><td class="n">${kd(r.kd)}</td></tr>`).join('') : `<tr><td colspan="5" class="empty">${w('noClans')}</td></tr>`;
    }
    for (const el of document.querySelectorAll('[data-player]')) el.onclick = () => { location.hash = 'player/' + encodeURIComponent(el.dataset.player); };
  }

  // Personnel jacket
  async function jacket(name) {
    const box = $('#jacket'), scrim = $('#scrim');box.hidden = false;scrim.hidden = false;box.innerHTML = `<p class="empty">${EN.loading}</p>`;
    let p;try { p = await api('player/' + encodeURIComponent(name)); } catch { box.innerHTML = `<p class="empty">${w('none')}</p><button class="btn btn-outline" data-close>${w('close')}</button>`; box.querySelector('[data-close]').onclick = closeJacket; return; }
    const s = p.stats || {}, h = s.honor || {}, rk = s.rank || {};
    box.innerHTML = `<div class="j-top"><div class="j-name"><img class="ins" src="${ins(rk.icon)}" alt=""><div><h2>${esc(p.name)}</h2>
      <p>${flag(p.country) ? `<img src="${flag(p.country)}" alt="">` : ''}${esc(rk.name || '')} · Honor ${h.level ?? '-'}${p.clan ? ` · ${esc(p.clan.tag)}` : ''}${p.vip ? ' · VIP' : ''}</p></div></div>
      <button class="btn btn-outline" type="button" data-close>${w('close')}</button></div>
      <div class="honorbar"><div class="row"><span>Honor ${h.level ?? '-'}</span><span>${h.toGo != null ? w('honorNext')(num(h.toGo), (h.level || 0) + 1) : ''}</span></div><div class="bar"><span style="width:${h.percent || 0}%"></span></div></div>
      <div class="j-tiles">
        <div class="tile"><span class="label">${w('kills')}</span><span class="mono big kills">${num(s.kills)}</span></div>
        <div class="tile"><span class="label">${w('deaths')}</span><span class="mono big" style="color:#f07a74">${num(s.deaths)}</span></div>
        <div class="tile"><span class="label">K/D</span><span class="mono big">${(s.kd ?? 0).toFixed(2)}</span></div>
        <div class="tile"><span class="label">${w('score')}</span><span class="mono big gold">${num(s.score)}</span></div>
        <div class="tile"><span class="label">${w('hours')}</span><span class="mono big">${num(Math.round(s.hours || 0))}</span></div>
        <div class="tile"><span class="label">${w('position')}</span><span class="mono big">${p.positions ? '#' + p.positions.global : '-'}</span></div>
      </div>
      ${(p.maps || []).length ? `<section class="j-sec"><h3>${w('maps')}</h3><table class="rk j-maps"><thead><tr><th>${w('map')}</th><th class="n">${w('score')}</th><th class="n">${w('kills')}</th><th class="n">${w('time')}</th></tr></thead><tbody>
        ${p.maps.slice(0, 15).map(m => `<tr><td>${esc(m.map)}</td><td class="n score">${num(m.score)}</td><td class="n kills">${num(m.kills)}</td><td class="n">${hm(m.seconds)}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${(p.nameHistory || []).length > 1 ? `<section class="j-sec"><h3>${w('names')}</h3>${p.nameHistory.map(n => `<span class="chip">${esc(n.name)}</span>`).join('')}</section>` : ''}
      <p class="disclaimer left">${p.imported ? `${w('imported')}: ${esc(p.imported.source)} · ` : ''}${w('since')} ${date(p.created || p.imported?.trackedSince)}${p.lastTracked ? ` · ${w('lastSeen')} ${date(p.lastTracked.at)} (${esc(p.lastTracked.map)})` : ''}</p>
      <a class="btn btn-play" style="font-size:20px;height:56px" href="https://play.aao285.gg/">${EN.playOnline}</a>`;
    box.querySelector('[data-close]').onclick = closeJacket;
  }
  const closeJacket = () => { $('#jacket').hidden = true; $('#scrim').hidden = true; if (/^#player\//.test(location.hash)) history.replaceState(null, '', '#' + state.tab); };
  $('#scrim').onclick = closeJacket;addEventListener('keydown', e => { if (e.key === 'Escape') closeJacket(); });

  function route() { const h = readHash(); if (h.player) { jacket(h.player); if (!$('#table tbody').dataset.loaded) { $('#table tbody').dataset.loaded = 1; load(); } return; } Object.assign(state, h); closeJacket(); load(); }
  addEventListener('hashchange', route);
  let saved = null; try { saved = localStorage.getItem('aaoLang'); } catch {}
  setLang(saved || ((navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en'));
})();
