// aao285.gg/servers: the play.aao285.gg server browser on the website. The render code below is the launcher's
// (work/input-probe/launcher/launcher.js: visibleServers, renderServers, renderMapOptions, renderDetail) with the same
// markup and classes; styles, map pictures and texts come from play-data.js / play-browser.css (sync-play.py).
// Differences: no account here, so no Friends figure, password or admin fields; Join is a link into play
// (https://play.aao285.gg/?server=<address>), which selects the server and opens its browser.
(() => {
  const PLAY = 'https://play.aao285.gg', D = window.PLAY_DATA || { mapThumbs: [], mapAliases: {}, strings: {} };
  const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : PLAY;// local preview: a proxy on the same origin
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  // Website texts (header, footer, notes) in the site's dictionaries; server browser texts are the launcher's.
  const W = {
    en: { eyebrow: "America's Army 2.8.5 · live servers", playOnline: 'Play online', home: 'Home', loading: 'Loading...',
      footNote: "Fan project, non-commercial, not affiliated with or endorsed by the U.S. Army. America's Army is a trademark of the U.S. Army.",
      listDown: 'The server list is not reachable right now. Try again in a moment.', srvAuthShort: 'Authorized', srvTracked: 'Tracked', srvUntracked: 'Non-tracked', colStats: 'Stats' },
    pl: { eyebrow: "America's Army 2.8.5 · serwery na żywo", playOnline: 'Graj online', home: 'Start', loading: 'Wczytywanie...',
      footNote: 'Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. America\'s Army jest znakiem towarowym armii USA.',
      listDown: 'Lista serwerów jest teraz niedostępna. Spróbuj za chwilę.', srvAuthShort: 'Autoryzowany', srvTracked: 'Tracked', srvUntracked: 'Non-tracked', colStats: 'Statystyki' },
    /*I18N-MORE*/
    de: {"eyebrow":"America's Army 2.8.5 · Live-Server","playOnline":"Online spielen","home":"Start","loading":"Lädt...","footNote":"Fanprojekt, nichtkommerziell, nicht mit der U.S. Army verbunden oder von ihr unterstützt. America's Army ist eine Marke der U.S. Army.","listDown":"Die Serverliste ist gerade nicht erreichbar. Versuch es gleich noch mal."},
    nl: {"eyebrow":"America's Army 2.8.5 · live servers","playOnline":"Online spelen","home":"Home","loading":"Laden...","footNote":"Fanproject, niet-commercieel, niet gelieerd aan of goedgekeurd door het U.S. Army. America's Army is een handelsmerk van het U.S. Army.","listDown":"De serverlijst is nu niet bereikbaar. Probeer het zo opnieuw."},
    cs: {"eyebrow":"America's Army 2.8.5 · servery živě","playOnline":"Hrát online","home":"Domů","loading":"Načítání...","footNote":"Fanouškovský projekt, nekomerční, bez vazby na U.S. Army a bez její podpory. America's Army je ochranná známka U.S. Army.","listDown":"Seznam serverů teď není dostupný. Zkus to za chvíli."},
    hr: {"eyebrow":"America's Army 2.8.5 · serveri uživo","playOnline":"Igraj online","home":"Početna","loading":"Učitavanje...","footNote":"Projekt obožavatelja, nekomercijalan, nije povezan s U.S. Army niti ga ona podržava. America's Army zaštitni je znak U.S. Army.","listDown":"Popis servera trenutno nije dostupan. Pokušaj ponovno za trenutak."},
    es: {"eyebrow":"America's Army 2.8.5 · servidores en directo","playOnline":"Jugar online","home":"Inicio","loading":"Cargando...","footNote":"Proyecto de fans sin ánimo de lucro, no afiliado ni respaldado por el U.S. Army. America's Army es una marca registrada del U.S. Army.","listDown":"La lista de servidores no está disponible ahora mismo. Inténtalo de nuevo en un momento."},
    fr: {"eyebrow":"America's Army 2.8.5 · serveurs en direct","playOnline":"Jouer en ligne","home":"Accueil","loading":"Chargement...","footNote":"Projet de fans, non commercial, ni affilié à l'U.S. Army ni approuvé par elle. America's Army est une marque de l'U.S. Army.","listDown":"La liste des serveurs est injoignable pour le moment. Réessaie dans un instant."},
    /*I18N-END*/
  };
  let lang = 'en';
  const t = (k, vars) => { const e = D.strings[k]; let v = e ? (e[lang] ?? e.en) : (W[lang]?.[k] ?? W.en[k] ?? k); if (vars) for (const [a, b] of Object.entries(vars)) v = v.replace('{' + a + '}', b); return v; };
  const countryName = c => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(c.toUpperCase()); } catch { return c.toUpperCase(); } };

  // Language picker (lang.js, same as the other site pages; the choice is shared through localStorage aaoLang).
  const showLang = window.AAO_LANG.picker($('.lang-current'), $('.lang-menu'), l => setLang(l));
  function setLang(l) {
    lang = window.AAO_LANG.ok(l) ? l : 'en';
    for (const n of $$('[data-i18n]')) n.textContent = t(n.dataset.i18n);
    for (const n of $$('[data-t]')) n.textContent = t(n.dataset.t);
    for (const n of $$('[data-t-placeholder]')) { n.placeholder = t(n.dataset.tPlaceholder); n.setAttribute('aria-label', n.placeholder); }
    for (const n of $$('[data-t-aria]')) { n.setAttribute('aria-label', t(n.dataset.tAria)); if (n.hasAttribute('title')) n.title = t(n.dataset.tAria); }
    showLang(lang);
    renderServers();
  }

  // ---- from launcher.js (server browser) ----
  const MAP_THUMBS = new Set(D.mapThumbs), MAP_ALIASES = D.mapAliases;
  const slug = m => m.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const PH_TONES = ['#2b3138', '#2a2f37', '#352e23', '#2b3440', '#30332b', '#2e2a33'];
  const placeholder = m => { const w = m.replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(x => x && x !== 'SF'); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
  let servers = [], selectedServer = null, online = 0, loaded = false, failed = false;
  const sbFilter = { type: 'all', q: '', map: '', country: '', hideEmpty: false, hideFull: false };
  const sbSort = { key: 'players', dir: 'desc' };const sortDefault = () => sbSort.key === 'players' && sbSort.dir === 'desc';
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function flagImg(c, alt = '') { const i = el('img', 'flag'); i.src = '../assets/flags/' + c + '.svg'; i.alt = alt; return i; }
  function mapThumbKey(name) { if (!name) return null; let k = slug(name); if (MAP_THUMBS.has(k)) return k; if (MAP_ALIASES[k] && MAP_THUMBS.has(MAP_ALIASES[k])) return MAP_ALIASES[k];
    const base = slug(String(name).replace(/^\s*(\[[^\]]+\]|SMU GH|ESL)\s*/i, '')); if (MAP_THUMBS.has(base)) return base; if (MAP_ALIASES[base] && MAP_THUMBS.has(MAP_ALIASES[base])) return MAP_ALIASES[base];
    const noSE = base.replace(/-se$/, ''); return MAP_THUMBS.has(noSE) ? noSE : null; }
  const mapThumbEl = name => thumbEl({ map: name, thumb: mapThumbKey(name) });
  // ES2 server: the ES2 picture of a map with ES2 objects (as in the launcher)
  const serverThumbKey = s => { const k = mapThumbKey(s.map); return s.kind === 'es2' && k && !k.startsWith('es2-') && MAP_THUMBS.has('es2-' + k) ? 'es2-' + k : k; };
  function thumbEl(s) { const th = el('span', 'thumb'); th.setAttribute('aria-hidden', 'true');
    if (s.thumb) { const i = el('img'); i.src = '../assets/maps/' + s.thumb + '.jpg'; i.alt = ''; th.appendChild(i); }
    else { th.style.background = PH_TONES[[...s.map].reduce((a, c) => a + c.charCodeAt(0), 0) % PH_TONES.length]; th.appendChild(el('span', 'ph', placeholder(s.map))); } return th; }
  const pingClass = p => p < 60 ? 'good' : p < 150 ? 'mid' : 'bad';
  const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9zm3 4a2 2 0 0 1 1 3.7V19h-2v-1.3A2 2 0 0 1 12 14z"/></svg>';
  function serverTags(s) { const out = []; if (s.test) out.push(['tag-test', 'test']); if (s.official) out.push(['tag-official', 'official']); if (s.class === 'authorized') out.push(['tag-official', 'srvAuthShort']); return out; }
  function visibleServers() { const q = sbFilter.q.trim().toLowerCase(); return servers.filter(s =>
    (sbFilter.type === 'all' || (sbFilter.type === 'official') === !!s.official) && (!q || s.name.toLowerCase().includes(q) || s.map.toLowerCase().includes(q)) &&
    (!sbFilter.map || s.map === sbFilter.map) && (!sbFilter.country || s.country === sbFilter.country) && !(sbFilter.hideEmpty && s.players === 0) && !(sbFilter.hideFull && s.players >= s.maxPlayers))
    .sort((a, b) => { const m = sbSort.dir === 'desc' ? -1 : 1; if (sbSort.key === 'ping') return m * ((a.ping ?? 9999) - (b.ping ?? 9999)) || (b.players - a.players);
      return m * ((a.players / a.maxPlayers) - (b.players / b.maxPlayers)) || m * (a.players - b.players) || ((+(/#(\d+)/.exec(a.name) || [])[1] || 999) - (+(/#(\d+)/.exec(b.name) || [])[1] || 999)) || String(a.name).localeCompare(String(b.name), undefined, { numeric: true }) || ((a.ping ?? 9999) - (b.ping ?? 9999)); }); }
  function renderHeader() { $('#sbOnline').textContent = online; $('#sbServers').textContent = servers.length;
    const mark = (id, n, redWhenZero) => { const e = $(id); e.classList.toggle('up', n > 0); e.classList.toggle('down', redWhenZero && !(n > 0)); };
    mark('#figOnline', online, false); mark('#figServers', servers.length, true); }
  function renderServers() { const box = $('#serverList'); renderHeader(); renderMapOptions(); if (!loaded) return; box.innerHTML = ''; const list = visibleServers();
    if (!list.length) box.appendChild(el('div', 'empty', failed ? t('listDown') : t(servers.length ? 'no_server_matches_the_filters' : 'noServer')));
    for (const s of list) { const b = el('button', 'srow'); b.type = 'button'; b.setAttribute('role', 'row'); b.setAttribute('aria-selected', String(s.id === selectedServer));
      const who = el('span', 'who'), line = el('span', 'line'); line.appendChild(el('span', 'sname', s.name));
      if (s.password) { const lk = el('span', 'lock'); lk.innerHTML = LOCK_SVG; lk.title = t('passwordProtected'); lk.setAttribute('role', 'img'); lk.setAttribute('aria-label', t('passwordProtected')); line.appendChild(lk); }
      for (const [cls, k] of serverTags(s)) line.appendChild(el('span', 'tag ' + cls, t(k)));
      who.append(line, el('span', 'sub smapline', s.map));
      const full = s.players >= s.maxPlayers, fill = el('span', 'fill'), meter = el('span', 'meter' + (full ? ' full' : '')), bar = el('span');
      bar.style.width = Math.round(Math.min(1, s.players / s.maxPlayers) * 100) + '%'; meter.appendChild(bar); fill.append(el('span', 'mono', s.players + ' / ' + s.maxPlayers), meter);
      const tr = el('span', 'strack'); tr.appendChild(el('span', 'tag ' + (s.tracked !== false ? 'tag-tracked' : 'tag-untracked'), t(s.tracked !== false ? 'srvTracked' : 'srvUntracked')));
      b.append(thumbEl(s), flagImg(s.country, countryName(s.country)), who, el('span', 'smap', s.map), fill, tr, el('span', 'ping ' + pingClass(s.ping), String(s.ping)));
      b.onclick = () => { selectedServer = s.id; renderServers(); if (matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => $('#serverDetail')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })); }; b.ondblclick = () => { selectedServer = s.id; renderServers(); const go = $('#playGo'); if (go.getAttribute('aria-disabled') !== 'true') location.href = go.href; };
      box.appendChild(b); }
    renderDetail(); }
  // Map and country pickers: drop-downs with map pictures / flags and how many servers use each.
  function renderMapOptions() { const maps = [...new Set(servers.map(s => s.map))].sort(); if (!maps.includes(sbFilter.map)) sbFilter.map = '';
    const count = m => servers.filter(s => s.map === m).length;
    const btn = $('#sbMapBtn'); btn.replaceChildren(); if (sbFilter.map) btn.append(mapThumbEl(sbFilter.map), el('span', 'pk-t', sbFilter.map)); else btn.append(el('span', 'pk-t', t('all_maps'))); btn.append(el('i', 'pk-caret'));
    const pop = $('#sbMapPop'); pop.replaceChildren(); const opt = (value, kids) => { const o = el('button', 'pk-opt' + (sbFilter.map === value ? ' on' : '')); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(sbFilter.map === value)); o.append(...kids); o.onclick = () => { sbFilter.map = value; closePicks(); renderServers(); }; return o; };
    pop.append(opt('', [el('span', 'pk-all', t('all_maps')), el('span', 'pk-n', String(servers.length))]));
    for (const m of maps) pop.append(opt(m, [mapThumbEl(m), el('span', 'pk-name', m), el('span', 'pk-n', String(count(m)))]));
    const countries = [...new Set(servers.map(s => s.country).filter(Boolean))].sort((a, b) => countryName(a).localeCompare(countryName(b))); if (!countries.includes(sbFilter.country)) sbFilter.country = '';
    const cb = $('#sbCountryBtn'); cb.replaceChildren(); if (sbFilter.country) cb.append(flagImg(sbFilter.country, ''), el('span', 'pk-t', countryName(sbFilter.country))); else cb.append(el('span', 'pk-t', t('allCountries'))); cb.append(el('i', 'pk-caret'));
    const cp = $('#sbCountryPop'); cp.replaceChildren(); const copt = (value, kids) => { const o = el('button', 'pk-opt' + (sbFilter.country === value ? ' on' : '')); o.type = 'button'; o.setAttribute('role', 'option'); o.append(...kids); o.onclick = () => { sbFilter.country = value; closePicks(); renderServers(); }; return o; };
    cp.append(copt('', [el('span', 'pk-all', t('allCountries')), el('span', 'pk-n', String(servers.length))]));
    for (const c of countries) cp.append(copt(c, [flagImg(c, ''), el('span', 'pk-name', countryName(c)), el('span', 'pk-n', String(servers.filter(s => s.country === c).length))]));
    for (const h of $$('#play .sort-h')) { const on = h.dataset.sort === sbSort.key; h.classList.toggle('on', on); h.dataset.dir = on ? sbSort.dir : ''; h.setAttribute('aria-sort', on ? (sbSort.dir === 'desc' ? 'descending' : 'ascending') : 'none'); }
    $('#sortReset').classList.toggle('hidden', sortDefault()); }
  function closePicks() { for (const id of ['sbMap', 'sbCountry']) { $('#' + id + 'Pop').classList.add('hidden'); $('#' + id + 'Btn').setAttribute('aria-expanded', 'false'); } }
  for (const id of ['sbMap', 'sbCountry']) $('#' + id + 'Btn').onclick = e => { e.stopPropagation(); const pop = $('#' + id + 'Pop'), open = pop.classList.contains('hidden'); closePicks(); pop.classList.toggle('hidden', !open); $('#' + id + 'Btn').setAttribute('aria-expanded', String(open)); };
  document.addEventListener('click', e => { if (!e.target.closest('.pick')) closePicks(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closePicks(); });
  for (const h of $$('#play .sort-h')) h.onclick = () => { const k = h.dataset.sort; if (sbSort.key === k) sbSort.dir = sbSort.dir === 'desc' ? 'asc' : 'desc'; else { sbSort.key = k; sbSort.dir = k === 'ping' ? 'asc' : 'desc'; } renderServers(); };
  $('#sortReset').onclick = () => { sbSort.key = 'players'; sbSort.dir = 'desc'; renderServers(); };
  function renderDetail() { const s = servers.find(x => x.id === selectedServer); $('#serverDetail').classList.toggle('hidden', !s); if (!s) return;
    const mapBox = $('#sdMap'); mapBox.querySelector('img')?.remove(); mapBox.style.background = '';
    if (s.thumb) { const i = el('img'); i.src = '../assets/maps/' + s.thumb + '.jpg'; i.alt = t('map_thumbnail') + ' ' + s.map; mapBox.prepend(i); }
    else mapBox.style.background = PH_TONES[[...s.map].reduce((a, c) => a + c.charCodeAt(0), 0) % PH_TONES.length];
    $('#sdMapName').textContent = s.map; const flag = $('#sdFlag'); flag.src = '../assets/flags/' + s.country + '.svg'; flag.alt = countryName(s.country);
    $('#sdName').textContent = s.name; $('#sdAddr').textContent = s.address || ''; $('#sdAddr').classList.toggle('hidden', !s.address);
    $('#sdPlayers').textContent = s.players + ' / ' + s.maxPlayers; $('#sdRound').textContent = s.round || '-'; $('#sdTime').textContent = s.timeLeft || '-';
    const full = s.players >= s.maxPlayers, st = $('#sdStatus');
    [st.textContent, st.className] = full ? [t('server_full'), 'detail-status bad'] : s.password ? [t('password_required'), 'detail-status warn'] : [t('ready_to_join'), 'detail-status'];
    const pl = $('#sdPlayerList'); pl.innerHTML = '';
    if (s.playerList?.length) { const h = el('div', 'prow head'); h.setAttribute('aria-hidden', 'true'); h.append(el('span'), el('span', 'label', t('player')), el('span', 'label r', t('honor')), el('span', 'label r', t('kills')), el('span', 'label r', t('kia'))); pl.appendChild(h);
      for (const p of s.playerList) { const r = el('div', 'prow'); r.append(p.country ? flagImg(p.country) : el('span', 'flag'), el('span', 'pn', p.name), el('span', 'mono h', String(p.honor)), el('span', 'mono k', String(p.kills)), el('span', 'mono d', String(p.kia))); pl.appendChild(r); }
      if (s.morePlayers) pl.appendChild(el('span', 'more', t('and_x_more_players').replace('{{sel.more}}', s.morePlayers))); }
    else if (s.players === 0) pl.appendChild(el('span', 'empty', t('server_is_empty_be_the_first_to_start_a_round')));
    $('#sdName').classList.toggle('locked', !!s.password);
    const go = $('#playGo'); go.href = PLAY + '/?server=' + encodeURIComponent(s.address || s.name); go.setAttribute('aria-disabled', String(full)); }
  $$('#play .seg [data-type]').forEach(b => b.onclick = () => { sbFilter.type = b.dataset.type; $$('#play .seg [data-type]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderServers(); });
  $('#sbSearch').oninput = e => { sbFilter.q = e.target.value; renderServers(); };
  $('#sbRefresh').onclick = async () => { const b = $('#sbRefresh'); if (b.classList.contains('spin')) return; b.classList.add('spin'); const t0 = Date.now(); try { await refreshServers(); } finally { setTimeout(() => b.classList.remove('spin'), Math.max(0, 600 - (Date.now() - t0))); } };
  $('#serverList').addEventListener('keydown', e => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); const rows = $$('#serverList .srow'); const i = rows.findIndex(r => r === document.activeElement);
    const n = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (n) { n.click(); $$('#serverList .srow')[rows.indexOf(n)]?.focus(); } });
  // ---- end of the launcher code ----

  // Same list as play: /api/servers (public, CORS for aao285.gg); ping is this page's round trip to play.
  async function refreshServers() { const t0 = performance.now();
    try { const r = await fetch(API + '/api/servers', { credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const d = await r.json(); const rtt = Math.round(performance.now() - t0);
      servers = (d.servers || []).filter(s => !s.demo).map(s => ({ ...s, ping: s.ping ?? rtt, thumb: serverThumbKey(s) })); online = d.online || 0; failed = false; }
    catch { failed = true; }
    loaded = true; if (!servers.some(s => s.id === selectedServer)) selectedServer = servers[0]?.id ?? null; renderServers(); }
  setLang(window.AAO_LANG.initial());
  refreshServers(); setInterval(() => { if (!document.hidden) refreshServers(); }, 30000);
})();
