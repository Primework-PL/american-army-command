// admin.aao285.gg console: dashboard, players (roles, VIP, bans), game servers (start/stop/restart/new, logs), reports,
// chat moderation and announcements, stats tracker, audit log. Talks only to /api/admin/* (cookie for this host only,
// X-AAC-Admin header on every change). No frameworks.
(() => {
  const $ = s => document.querySelector(s), main = $('#main');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' }) : '-';
  const ago = ts => { if (!ts) return '-'; const s = Date.now() / 1000 - ts; return s < 90 ? 'teraz' : s < 3600 ? Math.round(s / 60) + ' min temu' : s < 86400 ? Math.round(s / 3600) + ' h temu' : Math.round(s / 86400) + ' dni temu'; };
  const gb = b => (b / 1073741824).toFixed(1) + ' GB', hrs = s => (s / 3600).toFixed(1) + ' h';
  const ROLES = { player: 'Gracz', chat_mod: 'Moderator czatu', moderator: 'Moderator', game_admin: 'Admin gry', head_admin: 'Head admin', owner: 'Właściciel' };
  const toast = (msg, bad) => { const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3500); };

  async function api(path, body) {
    const opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AAC-Admin': '1' }, body: JSON.stringify(body) };
    const r = await fetch('/api/admin/' + path, { credentials: 'same-origin', ...opt });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== 'login') { showLogin(); throw new Error('Sesja wygasła'); }
    if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
    return d;
  }
  const act = async (path, body, ok) => { try { const d = await api(path, body); if (ok) toast(ok); return d; } catch (e) { toast(e.message, true); throw e; } };

  // Sign-in
  function showLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); $('#loginForm [name=name]').focus(); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, err = $('#loginError'); err.classList.add('hidden');
    try { await api('login', { name: f.name.value, password: f.password.value, code: f.code.value.replace(/\s/g, '') }); f.password.value = ''; f.code.value = ''; start(); }
    catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
  });
  $('#logout').addEventListener('click', async () => { try { await api('logout', {}); } catch {} showLogin(); });

  async function start() {
    try { const me = await api('me'); $('#whoami').textContent = 'Zalogowany: ' + me.name; } catch { return showLogin(); }
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); route();
  }
  addEventListener('hashchange', route);
  function route() {
    const view = (location.hash || '#dashboard').slice(1).split('/')[0];
    for (const a of document.querySelectorAll('#nav a')) a.classList.toggle('active', a.dataset.view === view);
    (VIEWS[view] || VIEWS.dashboard)(); main.focus();
  }

  const VIEWS = {
    async dashboard() {
      const d = await api('dashboard'), s = d.system, memUsed = s.memTotal - s.memAvailable;
      $('#navReports').textContent = d.reportsOpen || '';
      main.innerHTML = `<div class="head"><h2>Pulpit</h2><span class="sub">Odświeżono ${new Date().toLocaleTimeString('pl-PL')}</span></div>
      <div class="kpis">
        <div class="kpi"><div class="l">Online w launcherze</div><div class="v ok">${d.online}</div></div>
        <div class="kpi"><div class="l">W grze</div><div class="v">${d.onlineGame}</div></div>
        <div class="kpi"><div class="l">Konta</div><div class="v">${d.accounts}</div></div>
        <div class="kpi"><div class="l">Nowe (24 h)</div><div class="v">${d.newToday}</div></div>
        <div class="kpi"><div class="l">VIP</div><div class="v gold">${d.vip}</div></div>
        <div class="kpi"><div class="l">Ekipa</div><div class="v">${d.staff}</div></div>
        <div class="kpi"><div class="l">Zbanowani</div><div class="v bad">${d.banned}</div></div>
        <div class="kpi"><div class="l">Otwarte zgłoszenia</div><div class="v ${d.reportsOpen ? 'bad' : ''}">${d.reportsOpen}</div></div>
      </div>
      <div class="grid2">
        <section class="glass panel"><h3>Serwery gry</h3>${serverTable(d.servers, false)}</section>
        <section class="glass panel"><h3>Maszyna (VDS)</h3>
          <div class="kpis">
            <div class="kpi"><div class="l">Obciążenie (1/5/15 min)</div><div class="v">${s.load.map(x => x.toFixed(2)).join(' ')}</div><div class="bar"><span style="width:${Math.min(100, 100 * s.load[0] / s.cpus)}%"></span></div></div>
            <div class="kpi"><div class="l">RAM</div><div class="v">${gb(memUsed)}</div><div class="bar"><span style="width:${100 * memUsed / s.memTotal}%"></span></div></div>
            <div class="kpi"><div class="l">Dysk wolny</div><div class="v">${gb(s.diskFree)}</div><div class="bar"><span style="width:${100 * (1 - s.diskFree / s.diskTotal)}%"></span></div></div>
            <div class="kpi"><div class="l">Uptime</div><div class="v">${hrs(s.uptime)}</div></div>
          </div>
          <p class="fine" style="margin-top:12px">Tracker: ${d.tracker.players} graczy z danymi, ostatni odczyt ${ago(d.tracker.lastAt)}, punkty od ${d.tracker.minPlayers} graczy.</p>
        </section>
      </div>`;
      bindServerButtons();
    },

    async players() {
      const q = new URLSearchParams(location.hash.split('?')[1] || '');
      main.innerHTML = `<div class="head"><h2>Gracze</h2></div>
      <form class="glass panel row" id="pq"><label>Szukaj (nick lub e-mail)<input name="q" value="${esc(q.get('q') || '')}"></label><button class="btn gold">Szukaj</button></form>
      <section class="glass panel" id="plist"><p class="empty">Ładowanie...</p></section>`;
      $('#pq').addEventListener('submit', e => { e.preventDefault(); location.hash = 'players?q=' + encodeURIComponent(e.target.q.value); });
      const d = await api('players?q=' + encodeURIComponent(q.get('q') || '') + '&page=' + (q.get('page') || 1));
      $('#plist').innerHTML = d.rows.length ? `<table><thead><tr><th>Gracz</th><th>Kraj</th><th>Status</th><th>Założone</th><th>Ostatnio</th></tr></thead><tbody>
        ${d.rows.map(u => `<tr class="click" data-player="${esc(u.username)}"><td><span class="name">${esc(u.username)}</span> ${u.providers.map(p => `<span class="pill">${esc(p)}</span>`).join(' ')}</td>
        <td>${esc((u.country || '').toUpperCase())}</td>
        <td class="actions">${u.role !== 'player' ? `<span class="pill role">${ROLES[u.role]}</span>` : ''}${u.vip ? '<span class="pill vip">VIP</span>' : ''}${u.ban ? '<span class="pill ban">BAN</span>' : ''}${u.online ? '<span class="state ok">online</span>' : ''}</td>
        <td>${fmtDate(u.created)}</td><td>${ago(u.lastSeen)}</td></tr>`).join('')}</tbody></table>
        <p class="fine">${d.total} kont · strona ${d.page} z ${d.pages}</p>` : '<p class="empty">Brak wyników.</p>';
      for (const tr of document.querySelectorAll('[data-player]')) tr.addEventListener('click', () => playerDrawer(tr.dataset.player));
    },

    async servers() {
      const d = await api('servers');
      main.innerHTML = `<div class="head"><h2>Serwery gry</h2><button class="btn" id="srvRefresh">Odśwież</button></div>
      <section class="glass panel">${serverTable(d.servers, true)}</section>
      <form class="glass panel" id="newSrv"><h3>Nowy serwer</h3><div class="row">
        <label>Id (np. pl3)<input name="id" pattern="[a-z0-9]{2,12}" required></label>
        <label>Mapa (pakiet)<input name="map" value="Urban_Assault" required></label>
        <label>Nazwa na liście<input name="name" value="AAO285 #3 · Urban Assault" required></label>
        <button class="btn gold">Utwórz i uruchom</button></div></form>
      <section class="glass panel"><h3>Logi</h3><div class="row"><label>Usługa<select id="logUnit"><option value="aac-launcher">Launcher (backend)</option>${d.servers.map(s => `<option value="${esc(s.unit)}">${esc(s.name || s.id)}</option>`).join('')}</select></label><button class="btn" id="logLoad">Pokaż</button></div><pre class="log" id="logOut">Wybierz usługę.</pre></section>`;
      $('#srvRefresh').onclick = () => VIEWS.servers();
      bindServerButtons();
      $('#newSrv').addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
        if (!confirm(`Utworzyć serwer ${f.id.value} (${f.map.value})?`)) return;
        await act('servers', { id: f.id.value, map: f.map.value, name: f.name.value }, 'Serwer w kolejce do uruchomienia'); setTimeout(() => VIEWS.servers(), 4000); });
      $('#logLoad').onclick = async () => { const d = await act('logs/' + $('#logUnit').value + '?lines=300'); $('#logOut').textContent = d.lines.join('\n') || '(pusto)'; $('#logOut').scrollTop = 1e9; };
    },

    async reports() {
      const st = new URLSearchParams(location.hash.split('?')[1] || '').get('status') || 'open';
      const d = await api('reports?status=' + st);
      main.innerHTML = `<div class="head"><h2>Zgłoszenia</h2><div class="actions">${['open', 'resolved', 'dismissed', 'all'].map(s => `<a class="btn sm ${s === st ? 'gold' : ''}" href="#reports?status=${s}">${{ open: 'Otwarte', resolved: 'Rozwiązane', dismissed: 'Odrzucone', all: 'Wszystkie' }[s]}</a>`).join('')}</div></div>
      <section class="glass panel">${d.rows.length ? `<table><thead><tr><th>#</th><th>Kiedy</th><th>Zgłoszony</th><th>Powód</th><th>Opis</th><th>Zgłaszający</th><th></th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td class="num">${r.id}</td><td>${fmtDate(r.at)}</td><td><a href="#" class="name" data-open="${esc(r.target)}">${esc(r.target)}</a></td><td>${esc(r.category)}${r.kind ? ' · ' + esc(r.kind) : ''}</td><td>${esc(r.details)}${r.note ? `<br><span class="fine">Notatka: ${esc(r.note)} (${esc(r.handledBy)})</span>` : ''}</td><td>${esc(r.reporter)}</td>
      <td class="actions">${r.status === 'open' ? `<button class="btn sm gold" data-rep="${r.id}" data-st="resolved">Rozwiązane</button><button class="btn sm" data-rep="${r.id}" data-st="dismissed">Odrzuć</button>` : `<span class="state">${esc(r.status)}</span>`}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Brak zgłoszeń.</p>'}</section>`;
      for (const b of document.querySelectorAll('[data-rep]')) b.onclick = async () => { const note = prompt('Notatka (co zrobiono):', b.dataset.st === 'resolved' ? 'Ostrzeżenie / ban' : 'Brak podstaw') ?? null; if (note === null) return;
        await act('report/' + b.dataset.rep, { status: b.dataset.st, note }, 'Zapisano'); VIEWS.reports(); };
      for (const a of document.querySelectorAll('[data-open]')) a.onclick = e => { e.preventDefault(); playerDrawer(a.dataset.open); };
    },

    async chat() {
      const d = await api('chat');
      main.innerHTML = `<div class="head"><h2>Czat i ogłoszenia</h2></div>
      <div class="grid2">
        <form class="glass panel" id="ann"><h3>Ogłoszenie na czacie</h3><label>Treść<textarea name="text" rows="3" maxlength="300" required></textarea></label><p></p><button class="btn gold">Opublikuj</button></form>
        <form class="glass panel" id="don"><h3>Zapisz wpłatę (podziękowanie na czacie)</h3><div class="row"><label>Gracz<input name="name"></label><label>Kwota USD<input name="amount" type="number" min="1" max="100000" step="1" required></label></div>
          <p></p><label>Wiadomość darczyńcy<input name="message" maxlength="120"></label><p></p><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="anonymous" style="width:auto"> Anonimowo</label><p></p><button class="btn gold">Dodaj podziękowanie</button></form>
      </div>
      <section class="glass panel"><h3>Ostatnie wiadomości</h3>${d.messages.length ? d.messages.slice().reverse().map(m => `<div class="chatline"><span class="fine">${fmtDate(m.at).split(' ')[1] || ''}</span>
        <span class="name">${m.kind === 'announcement' ? '<span class="pill role">Ogłoszenie</span>' : m.kind === 'donation' ? '<span class="pill vip">Wpłata $' + esc(m.amount) + '</span>' : esc(m.name)}</span><span>${esc(m.kind === 'donation' ? (m.name || 'anonim') + ' ' + (m.text || '') : m.text)}</span>
        <button class="btn sm danger" data-del="${m.id}">Usuń</button></div>`).join('') : '<p class="empty">Czat jest pusty.</p>'}</section>`;
      $('#ann').addEventListener('submit', async e => { e.preventDefault(); await act('chat/announce', { text: e.target.text.value }, 'Opublikowano'); VIEWS.chat(); });
      $('#don').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; await act('donation', { name: f.name.value, amount: Number(f.amount.value), message: f.message.value, anonymous: f.anonymous.checked }, 'Podziękowanie dodane'); VIEWS.chat(); });
      for (const b of document.querySelectorAll('[data-del]')) b.onclick = async () => { await act('chat/delete', { id: Number(b.dataset.del) }, 'Usunięto'); VIEWS.chat(); };
    },

    async tracker() {
      const d = await api('tracker');
      main.innerHTML = `<div class="head"><h2>Tracker statystyk</h2><span class="sub">Punkty liczą się od ${d.minPlayers} aktywnych graczy; poniżej tylko czas gry.</span></div>
      <section class="glass panel">${d.rows.length ? `<table><thead><tr><th>Gracz</th><th>Wynik</th><th>Zabójstwa</th><th>Śmierci</th><th>Rundy</th><th>Czas</th><th>Ostatnio</th></tr></thead><tbody>
      ${d.rows.map(r => `<tr class="click" data-player="${esc(r.name)}"><td class="name">${esc(r.name)}</td><td class="num">${r.score}</td><td class="num">${r.kills}</td><td class="num">${r.deaths}</td><td class="num">${r.rounds}</td><td class="num">${hrs(r.seconds)}</td><td>${r.last ? esc(r.last.map) + ' · ' + ago(r.last.at) : '-'}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Jeszcze nikt nie został zapisany przez tracker.</p>'}</section>`;
      for (const tr of document.querySelectorAll('[data-player]')) tr.addEventListener('click', () => playerDrawer(tr.dataset.player));
    },

    async audit() {
      const d = await api('audit');
      main.innerHTML = `<div class="head"><h2>Dziennik akcji</h2><span class="sub">Ostatnie 300 wpisów, najnowsze na górze.</span></div>
      <section class="glass panel">${d.rows.length ? `<table><thead><tr><th>Kiedy</th><th>Kto</th><th>Akcja</th><th>Cel</th><th>Szczegóły</th><th>IP</th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td>${fmtDate(r.at)}</td><td class="name">${esc(r.who)}</td><td>${esc(r.action)}</td><td>${esc(r.target)}</td><td class="fine">${esc(r.detail ? JSON.stringify(r.detail) : '')}</td><td class="fine">${esc(r.ip)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Pusto.</p>'}</section>`;
    }
  };

  function serverTable(list, full) {
    if (!list.length) return '<p class="empty">Brak serwerów.</p>';
    return `<table><thead><tr><th>Serwer</th><th>Mapa</th><th>Stan</th><th>Gracze</th>${full ? '<th></th>' : ''}</tr></thead><tbody>${list.map(s => `<tr>
      <td class="name">${esc(s.name || s.id)}<br><span class="fine">${esc(s.unit)}</span></td><td>${esc(s.map)}</td>
      <td><span class="state ${s.state === 'active' ? 'ok' : s.state === 'activating' ? 'warn' : 'bad'}">${esc(s.state)}</span>${s.listed ? '' : ' <span class="fine">(niewidoczny na liście)</span>'}</td>
      <td class="num">${s.players ?? 0}${s.maxPlayers ? '/' + s.maxPlayers : ''}</td>
      ${full ? `<td class="actions"><button class="btn sm" data-srv="${esc(s.id)}" data-a="restart">Restart</button>${s.state === 'active' ? `<button class="btn sm danger" data-srv="${esc(s.id)}" data-a="stop">Stop</button>` : `<button class="btn sm gold" data-srv="${esc(s.id)}" data-a="start">Start</button>`}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  }
  function bindServerButtons() {
    for (const b of document.querySelectorAll('[data-srv]')) b.onclick = async () => {
      const label = { restart: 'zrestartować', stop: 'zatrzymać', start: 'uruchomić' }[b.dataset.a];
      if (!confirm(`Na pewno ${label} serwer ${b.dataset.srv}? Gracze na nim zostaną rozłączeni.`)) return;
      await act('server/' + b.dataset.srv + '/' + b.dataset.a, {}, 'Polecenie wysłane'); setTimeout(route, 3000);
    };
  }

  async function playerDrawer(name) {
    document.querySelector('.drawer')?.remove();
    const u = await act('player/' + encodeURIComponent(name)); const d = document.createElement('aside'); d.className = 'drawer glass';
    const st = u.stats || {};
    d.innerHTML = `<div class="head"><h2 style="font-size:32px">${esc(u.username)}</h2><button class="btn ghost sm" data-x>Zamknij</button></div>
      <dl class="kv"><dt>Numer</dt><dd>${esc(u.serviceNo)}</dd><dt>Kraj</dt><dd>${esc((u.country || '-').toUpperCase())}</dd><dt>E-mail</dt><dd>${esc(u.email || '-')}</dd>
      <dt>Logowanie</dt><dd>${u.providers.length ? esc(u.providers.join(', ')) : 'hasło'}</dd><dt>Założone</dt><dd>${fmtDate(u.created)}</dd><dt>Ostatnio</dt><dd>${ago(u.lastSeen)}${u.online ? ' · <span class="state ok">online</span>' : ''}</dd>
      <dt>Rola</dt><dd>${ROLES[u.role]}</dd><dt>VIP</dt><dd>${u.vip ? 'do ' + fmtDate(u.vipUntil) : 'nie'}</dd>
      <dt>Ban</dt><dd>${u.ban ? `<span class="state bad">${u.ban.until ? 'do ' + fmtDate(u.ban.until) : 'na stałe'}</span> · ${esc(u.ban.reason)} (${esc(u.ban.by)})` : 'brak'}</dd>
      <dt>Statystyki</dt><dd>${st.kills ?? 0} zabójstw · ${st.deaths ?? 0} śmierci · K/D ${st.kd ?? 0} · Honor ${st.honor?.level ?? '-'}</dd></dl>
      <form class="row" data-f="role"><label>Rola<select name="role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${k === u.role ? 'selected' : ''}>${v}</option>`).join('')}</select></label><button class="btn">Zapisz rolę</button></form>
      <form class="row" data-f="vip"><label>VIP: dodaj dni (0 = odbierz)<input name="days" type="number" min="0" max="3650" value="30"></label><button class="btn gold">Zapisz VIP</button></form>
      <form class="row" data-f="ban"><label>Ban: godziny (puste = na stałe)<input name="hours" type="number" min="1" max="87600" placeholder="np. 24, 168, 720"></label><label>Powód<input name="reason" required maxlength="300"></label><button class="btn danger">Zbanuj</button></form>
      ${u.ban ? '<button class="btn" data-unban>Zdejmij bana</button>' : ''}
      <section><h3 style="font:700 16px var(--display);text-transform:uppercase;color:var(--text2)">Zgłoszenia na gracza</h3>${u.reportsAgainst.length ? u.reportsAgainst.map(r => `<p class="fine">${fmtDate(r.at)} · ${esc(r.category)}${r.kind ? '/' + esc(r.kind) : ''} · ${esc(r.status)} · ${esc(r.details)}</p>`).join('') : '<p class="fine">Brak.</p>'}</section>
      <section><h3 style="font:700 16px var(--display);text-transform:uppercase;color:var(--text2)">Historia banów</h3>${(u.banHistory || []).length ? u.banHistory.map(b => `<p class="fine">${fmtDate(b.at)} · ${b.until ? 'do ' + fmtDate(b.until) : 'na stałe'} · ${esc(b.reason)} (${esc(b.by)})</p>`).join('') : '<p class="fine">Brak.</p>'}</section>`;
    document.body.appendChild(d);
    d.querySelector('[data-x]').onclick = () => d.remove();
    const reload = () => playerDrawer(name);
    d.querySelector('[data-f=role]').onsubmit = async e => { e.preventDefault(); await act(`player/${encodeURIComponent(name)}/role`, { role: e.target.role.value }, 'Rola zapisana'); reload(); };
    d.querySelector('[data-f=vip]').onsubmit = async e => { e.preventDefault(); await act(`player/${encodeURIComponent(name)}/vip`, { days: Number(e.target.days.value) }, 'VIP zapisany'); reload(); };
    d.querySelector('[data-f=ban]').onsubmit = async e => { e.preventDefault(); const h = e.target.hours.value;
      if (!confirm(`Zbanować ${name} ${h ? 'na ' + h + ' h' : 'NA STAŁE'}?`)) return; await act(`player/${encodeURIComponent(name)}/ban`, { hours: h ? Number(h) : null, reason: e.target.reason.value }, 'Zbanowano'); reload(); };
    d.querySelector('[data-unban]')?.addEventListener('click', async () => { await act(`player/${encodeURIComponent(name)}/unban`, {}, 'Ban zdjęty'); reload(); });
  }

  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.drawer')?.remove(); });
  start();
})();
