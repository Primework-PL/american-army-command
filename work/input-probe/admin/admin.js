// admin.aao285.gg super-admin console (docs/ADMIN-PLAN.md section 4). Talks only to /api/admin/* on this host: the
// session cookie is HttpOnly and scoped to /api/admin, every change carries the X-AAC-Admin header (CSRF guard).
// Background refreshes send passive=1 so an open tab does not keep an idle session alive; dangerous actions ask for a
// fresh 2FA code, checked on the server. No frameworks, no external requests.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const view = $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const num = n => n == null || n === '' ? '-' : Number(n).toLocaleString('en-GB');
  const now = () => Date.now() / 1000;
  const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
  const fmtDay = ts => ts ? new Date(ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  const fmtTime = ts => new Date(ts * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const ago = ts => {
    if (!ts) return 'never';
    const s = now() - ts;
    if (s < 0) return 'in ' + span(-s);
    return s < 60 ? 'just now' : span(s) + ' ago';
  };
  const span = s => s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min' : s < 86400 ? Math.round(s / 3600) + ' h' : Math.round(s / 86400) + ' d';
  const hours = s => s >= 3600 ? (s / 3600).toFixed(1) + ' h' : Math.round((s || 0) / 60) + ' min';
  const gb = b => b == null ? '-' : (b / 1073741824).toFixed(1) + ' GB';
  const pct = (a, b) => { const v = 100 * a / b; return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0; };
  const plural = (n, w) => `${num(n)} ${n === 1 ? w : w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + 's'}`;

  const ROLES = { player: 'Player', chat_mod: 'Chat Moderator', moderator: 'Moderator', game_admin: 'Game Admin', head_admin: 'Head Admin', owner: 'Owner' };
  const ROLE_TAG = { chat_mod: 'tag-green', moderator: 'tag-green', game_admin: 'tag-blue', head_admin: 'tag-blue', owner: 'tag-gold' };
  const roleTag = r => r && r !== 'player' ? `<span class="tag ${ROLE_TAG[r] || ''}">${esc(ROLES[r] || r)}</span>` : '';
  // Reason codes from ADMIN-PLAN section 3 (sanctions ladder); stored as "Code: details" in the ban reason.
  const REASONS = ['Cheating', 'ROE / teamkill', 'Toxicity / harassment', 'Impersonation', 'Ban evasion', 'Spam', 'Other'];
  const DURATIONS = [['1', '1 hour'], ['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['', 'Permanent'], ['custom', 'Custom']];
  const REPORT_CAT = { cheating: 'Cheating', trolling: 'Trolling', griefing: 'Griefing', abuse: 'Offensive chat or name', other: 'Other' };

  /* ---------------- API ---------------- */
  class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }
  // 2FA may be switched off on the server (AAC_ADMIN_2FA=0): then the code field is hidden and dangerous actions ask
  // for the password again.
  let TWO_FACTOR = true;
  fetch('/api/admin/auth', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d || d.twoFactor !== false) return;
    TWO_FACTOR = false; const f = document.getElementById('loginCodeField');
    if (f) { f.hidden = true; const i = f.querySelector('input'); if (i) i.required = false; }
  }).catch(() => {});
  async function api(path, body, { passive = false } = {}) {
    let url = '/api/admin/' + path;
    if (passive) url += (url.includes('?') ? '&' : '?') + 'passive=1';
    const opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AAC-Admin': '1' }, body: JSON.stringify(body) };
    let r;
    try { r = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...opt }); }
    catch { throw new ApiError('Cannot reach the server. Check your connection and try again.', 0); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== 'login') { sessionEnded(); throw new ApiError('Your session has ended', 401); }
    if (!r.ok) throw new ApiError(d.error || `The server answered ${r.status}`, r.status);
    return d;
  }

  /* ---------------- Toasts ---------------- */
  function toast(msg, bad = false, title) {
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.innerHTML = `<b>${esc(title || (bad ? 'Not done' : 'Done'))}</b>${esc(msg)}`;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), bad ? 6500 : 3800);
  }
  async function busy(btn, fn) {
    if (btn) { btn.classList.add('busy'); btn.disabled = true; }
    try { return await fn(); } finally { if (btn) { btn.classList.remove('busy'); btn.disabled = false; } }
  }

  /* ---------------- Modal ---------------- */
  // fields: {name, label, type: text|number|select|textarea|seg|code, value, options:[[v,label]], hint, placeholder, required, max}
  function modal({ title, body = '', fields = [], confirm = 'Confirm', danger = false, stepUp = false, cancel = 'Cancel', wide = false, onSubmit, info = false }) {
    return new Promise(resolve => {
      const host = $('#modalHost'), prevFocus = document.activeElement;
      if (stepUp) fields = [...fields, TWO_FACTOR ? { name: 'code', label: '2FA code', type: 'code', hint: 'This action needs a fresh 6-digit code from your authenticator app.', required: true } : { name: 'code', label: 'Your admin password', type: 'password', hint: 'This action needs your admin password again.', required: true }];
      const field = f => {
        const id = 'm_' + f.name, req = f.required ? 'required' : '';
        let ctl;
        if (f.type === 'select') ctl = `<select class="input" id="${id}" name="${f.name}" ${req}>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(f.value ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        else if (f.type === 'textarea') ctl = `<textarea class="input" id="${id}" name="${f.name}" maxlength="${f.max || 500}" placeholder="${esc(f.placeholder || '')}" ${req}>${esc(f.value || '')}</textarea>`;
        else if (f.type === 'seg') ctl = `<div class="seg" role="group" data-seg="${f.name}">${f.options.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(f.value ?? '')}">${esc(l)}</button>`).join('')}</div><input type="hidden" name="${f.name}" value="${esc(f.value ?? '')}">`;
        else if (f.type === 'code') ctl = `<input class="input mono code" id="${id}" name="${f.name}" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" ${req}>`;
        else ctl = `<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null && f.type === 'number' ? `max="${f.max}"` : f.max ? `maxlength="${f.max}"` : ''} ${req} ${f.step ? `step="${f.step}"` : ''}>`;
        return `<div class="field" data-field="${f.name}" ${f.hidden ? 'hidden' : ''}><label class="label" for="${id}">${esc(f.label)}</label>${ctl}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
      };
      host.innerHTML = `<div class="overlay"><form class="window modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mTitle" novalidate>
        <h2 id="mTitle">${esc(title)}</h2>${body ? `<div class="body">${body}</div>` : ''}
        <div class="alert hidden" data-err role="alert"><span class="t">Not done</span><span class="d"></span></div>
        ${fields.map(field).join('')}
        <div class="foot">${info ? '' : `<button type="button" class="btn btn-outline" data-cancel>${esc(cancel)}</button>`}<button type="submit" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}">${esc(confirm)}</button></div></form></div>`;
      const form = $('form', host), err = $('[data-err]', host);
      for (const seg of $$('[data-seg]', form)) seg.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        for (const x of $$('button', seg)) x.setAttribute('aria-pressed', String(x === b));
        form.elements[seg.dataset.seg].value = b.dataset.v;
        form.dispatchEvent(new CustomEvent('segchange', { detail: { name: seg.dataset.seg, value: b.dataset.v } }));
      });
      const close = v => { host.innerHTML = ''; removeEventListener('keydown', onKey, true); prevFocus?.focus?.(); resolve(v); };
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } };
      addEventListener('keydown', onKey, true);
      $('[data-cancel]', host)?.addEventListener('click', () => close(null));
      $('.overlay', host).addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) close(null); });
      form.addEventListener('submit', async e => {
        e.preventDefault(); err.classList.add('hidden');
        const values = Object.fromEntries(new FormData(form).entries());
        if (values.code && TWO_FACTOR) values.code = values.code.replace(/\s/g, '');
        const missing = fields.find(f => f.required && !f.hidden && !$(`[data-field="${f.name}"]`, form).hidden && !String(values[f.name] || '').trim());
        if (missing) { err.classList.remove('hidden'); $('.d', err).textContent = `${missing.label} is required.`; form.elements[missing.name]?.focus?.(); return; }
        if (!onSubmit) return close(values);
        const btn = $('[type=submit]', form);
        try { const r = await busy(btn, () => onSubmit(values, form)); close(r === undefined ? values : r); }
        catch (x) { if (x.status === 401) return close(null); err.classList.remove('hidden'); $('.d', err).textContent = x.message; if (x.status === 403 && form.elements.code) { form.elements.code.value = ''; form.elements.code.focus(); } }
      });
      modal.form = form;
      (form.querySelector('input:not([type=hidden]),select,textarea') || $('[type=submit]', form)).focus();
    });
  }
  const confirmAction = (title, body, confirm, danger = true, extra = {}) => modal({ title, body, confirm, danger, ...extra });
  const showSecret = (title, body, secret) => modal({
    title, body: `${body}<div class="secret" data-c="mt"><span>${esc(secret)}</span><button type="button" class="btn btn-small" data-copy>Copy</button></div>`,
    confirm: 'Done', info: true
  }).then(() => { });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    navigator.clipboard?.writeText(b.previousElementSibling.textContent).then(() => { b.textContent = 'Copied'; });
  });

  // Meter widths are set through CSSOM: the console's CSP (style-src 'self') blocks inline style attributes.
  new MutationObserver(() => { for (const el of $$('[data-w]:not([data-wd])')) { el.style.width = el.dataset.w + '%'; el.dataset.wd = '1'; } }).observe(document.body, { childList: true, subtree: true });

  /* ---------------- Shell, routing, refresh ---------------- */
  let me = null, refreshTimer = null, watchTimer = null, routeGen = 0;
  function page(eyebrow, title, tools = '') {
    $('#pageEyebrow').textContent = eyebrow; $('#pageTitle').textContent = title; $('#pageTools').innerHTML = tools; $('#pageUpdated').textContent = '';
    document.title = `${title} · AAO285 Admin`;
  }
  const stamp = () => { $('#pageUpdated').textContent = 'Updated ' + fmtTime(now()); };
  const skeleton = (n = 6) => `<div class="panel"><div class="skeleton">${'<i></i>'.repeat(n)}</div></div>`;
  const empty = (title, text = '') => `<div class="empty-state"><b>${esc(title)}</b>${text}</div>`;
  function every(ms, fn) {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(() => { if (document.visibilityState === 'visible' && !$('#modalHost').innerHTML) fn().catch(() => { }); }, ms);
  }
  const params = () => new URLSearchParams(location.hash.split('?')[1] || '');
  function setParams(p) {
    const s = new URLSearchParams(Object.entries(p).filter(([k, v]) => v !== '' && v != null && !(k === 'page' && +v === 1))).toString();
    history.replaceState(null, '', '#' + currentView() + (s ? '?' + s : ''));
  }
  const currentView = () => (location.hash.slice(1).split('?')[0] || 'dashboard').split('/')[0];

  async function route() {
    if (!me) return;
    clearInterval(refreshTimer);
    const name = VIEWS[currentView()] ? currentView() : 'dashboard', gen = ++routeGen;
    for (const a of $$('#nav a')) { const on = a.dataset.view === name; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
    view.innerHTML = skeleton();
    try { await VIEWS[name](gen); }
    catch (e) {
      if (e.status === 401 || gen !== routeGen) return;
      view.innerHTML = `<div class="alert" role="alert"><span class="t">Could not load this page</span><span class="d">${esc(e.message)}</span></div><div><button class="btn" type="button" id="retry">Try again</button></div>`;
      $('#retry').onclick = route;
    }
    $('#main').focus({ preventScroll: true });
  }
  addEventListener('hashchange', () => { closeDrawer(); route(); });
  const refreshBtn = '<button class="btn btn-outline btn-small" type="button" data-refresh>Refresh</button>';
  document.addEventListener('click', e => { if (e.target.closest('[data-refresh]')) route(); });
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-player]');
    if (p && !e.target.closest('button:not([data-player]),a:not([data-player])')) { e.preventDefault(); openPlayer(p.dataset.player); }
  });

  /* ---------------- Sign-in and session ---------------- */
  function showLogin(message) {
    me = null; clearInterval(refreshTimer); clearInterval(watchTimer); closeDrawer(); $('#modalHost').innerHTML = '';
    $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); document.title = 'Sign in · AAO285 Admin';
    const box = $('#loginError');
    if (message) { box.className = 'alert warn'; $('.t', box).textContent = 'Signed out'; $('#loginErrorText').textContent = message; }
    else box.className = 'alert hidden';
    $('#loginForm [name=name]').focus();
  }
  function sessionEnded() { if (me) showLogin('Your session ended (8 hours, or 60 minutes without activity). Sign in again to continue.'); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, box = $('#loginError');
    box.className = 'alert hidden';
    for (const i of $$('.input', f)) i.classList.remove('error');
    const missing = [...f.elements].filter(x => x.required && !x.value.trim());
    if (missing.length) { missing.forEach(x => x.classList.add('error')); missing[0].focus(); return; }
    try {
      await busy($('#loginBtn'), () => api('login', { name: f.name.value.trim(), password: f.password.value, code: TWO_FACTOR ? f.code.value.replace(/\s/g, '') : '' }));
      f.password.value = ''; f.code.value = ''; start();
    } catch (x) {
      box.className = 'alert'; $('.t', box).textContent = 'Sign-in failed'; $('#loginErrorText').textContent = x.message;
      f.code.value = ''; f.code.classList.add('error'); (x.status === 429 ? f.name : f.password).focus();
    }
  });
  $('#logout').addEventListener('click', async () => {
    const ok = await confirmAction('Sign out', 'End this console session?', 'Sign out', false);
    if (!ok) return;
    try { await api('logout', {}); } catch { }
    showLogin();
    $('#loginError').className = 'alert ok'; $('#loginError .t').textContent = 'Signed out'; $('#loginErrorText').textContent = 'You have been signed out.';
  });
  $('#idleStay').addEventListener('click', async () => { try { await api('me'); watch(); } catch { } });

  async function start() {
    try { me = await api('me'); } catch { return showLogin(); }
    $('#whoami').textContent = me.name; $('#meAvatar').textContent = me.name[0].toUpperCase();
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    route(); watch();
    clearInterval(watchTimer); watchTimer = setInterval(watch, 30000);
  }
  // Session watch (passive): idle warning 5 minutes before the server signs us out, nav counters.
  let countsAt = 0;
  async function watch() {
    if (!me) return;
    try {
      const s = await api('me', undefined, { passive: true });
      const left = Math.min(s.idleLeft, s.sessionLeft);
      $('#sessionInfo').textContent = 'Session ends ' + fmtTime(now() + s.sessionLeft);
      const bar = $('#idleBar');
      if (left <= 300) {
        bar.classList.remove('hidden');
        $('#idleText').textContent = s.sessionLeft <= 300 ? `Your session reaches its 8-hour limit in ${Math.max(1, Math.round(s.sessionLeft / 60))} min. Save your work and sign in again.` : `No activity for a while: you will be signed out in ${Math.max(1, Math.round(left / 60))} min.`;
        $('#idleStay').classList.toggle('hidden', s.sessionLeft <= 300);
      } else bar.classList.add('hidden');
      if (Date.now() - countsAt > 60000) { countsAt = Date.now(); navCounts(await api('dashboard', undefined, { passive: true })); }
    } catch { }
  }
  function navCounts(d) {
    $('#navReports').textContent = d.reportsOpen || '';
    $('#navBans').textContent = d.banned || '';
    $('#navServers').textContent = d.servers.filter(s => s.state !== 'active').length || '';
  }

  /* ---------------- Views ---------------- */
  const VIEWS = {};

  VIEWS.dashboard = async gen => {
    page('Overview', 'Dashboard', refreshBtn);
    const load = async passive => {
      const [d, au] = await Promise.all([api('dashboard', undefined, { passive }), api('audit?page=1', undefined, { passive }).catch(() => null)]);
      if (gen !== routeGen) return;
      navCounts(d); renderDashboard(d, au); stamp();
    };
    await load(false); every(15000, () => load(true));
  };
  function renderDashboard(d, au) {
    const s = d.system || {}, up = d.servers.filter(x => x.state === 'active').length, memUsed = s.memTotal ? s.memTotal - s.memAvailable : null;
    const load = (s.load || [])[0];
    const alerts = d.alerts.length ? d.alerts.map(a => `<div class="alert-row ${a.level === 'warn' ? 'warn' : ''}"><span class="state">${a.level === 'warn' ? 'Warning' : 'Alert'}</span><span>${esc(a.text)}</span></div>`).join('')
      : `<div class="alert-row ok"><span class="state">All clear</span><span>Game servers are up, disk and memory have room, no spike in failed sign-ins.</span></div>`;
    const kpi = (label, v, sub, cls = '', href = '') => `<${href ? `a href="${href}"` : 'div'} class="kpi"><span class="label">${label}</span><span class="v ${cls}">${v}</span>${sub ? `<span class="s">${sub}</span>` : ''}</${href ? 'a' : 'div'}>`;
    view.innerHTML = `
      <section class="alerts" aria-label="Alerts">${alerts}</section>
      <section class="kpis k8" aria-label="Key numbers">
        ${kpi('Players online', num(d.online), `${num(d.onlineGame)} in game`, d.online ? 'ok' : '', '#players?filter=online')}
        ${kpi('Game servers', `${up}<small>/${d.servers.length}</small>`, d.servers.length ? `${num(d.servers.reduce((a, x) => a + (x.players || 0), 0))} players on servers` : 'none configured', up < d.servers.length ? 'bad' : '', '#servers')}
        ${kpi('Reports open', num(d.reportsOpen), `${num(d.reportsToday)} received in 24 h`, d.reportsOpen ? 'warn' : '', '#reports')}
        ${kpi('Sanctions 24 h', num(d.sanctionsToday), `${num(d.banned)} bans active`, '', '#sanctions')}
        ${kpi('Accounts', num(d.accounts), `+${num(d.newToday)} in 24 h`, '', '#players')}
        ${kpi('VIP', num(d.vip), 'active donors', 'warn', '#players?filter=vip')}
        ${kpi('Staff', num(d.staff), 'with a staff role', '', '#staff')}
        ${kpi('Failed sign-ins', num(d.failedLogins24h), 'console, last 24 h', d.failedLogins24h >= 10 ? 'bad' : '', '#security')}
      </section>
      <div class="cols cols-main-wide">
        <div class="stack">
          <section class="panel"><div class="panel-head"><h2>Game servers</h2><a class="btn btn-small btn-outline" href="#servers">Manage</a></div>
            ${d.servers.length ? `<div class="list">${d.servers.map(x => `<div class="srv-mini"><span><span class="strong">${esc(x.name || x.id)}</span><span class="sub-line">${esc(x.map.replace(/_/g, ' '))} · ${esc(x.unit)}</span></span>
              ${stateText(x.state)}<span class="mono">${num(x.players)}${x.maxPlayers ? '/' + x.maxPlayers : ''}</span></div>`).join('')}</div>`
              : empty('No game servers yet', 'Create one on the Servers page. Each server is an <span class="mono">aac-game@&lt;id&gt;</span> unit on the VDS.')}
          </section>
          <section class="panel"><div class="panel-head"><h2>Recent console activity</h2><a class="btn btn-small btn-outline" href="#audit">Audit log</a></div>
            ${au && au.rows.length ? `<div class="feed">${au.rows.slice(0, 8).map(r => `<div class="feed-item"><span class="when" title="${esc(fmtDate(r.at))}">${esc(ago(r.at))}</span><span class="what"><span class="strong">${whoLabel(r)}</span> ${esc(actionLabel(r.action))}${r.target ? ' <span class="strong">' + esc(r.target) + '</span>' : ''}</span></div>`).join('')}</div>` : empty('Nothing yet', 'Console actions will show up here.')}
          </section>
        </div>
        <div class="stack">
          <section class="panel"><div class="panel-head"><h2>Machine</h2><span class="hint">${s.uptime ? 'Up ' + span(s.uptime) : ''}</span></div>
            <div class="machine">
              <div class="tile"><div class="row"><span class="label">CPU load</span><span class="mono">${load != null ? load.toFixed(2) : '-'}</span></div><span class="meter ${load > s.cpus ? 'red' : 'blue'}"><span data-w="${pct(load, s.cpus)}"></span></span><span class="hint">${s.load?.length ? `1/5/15 min: ${s.load.map(x => x.toFixed(2)).join(' / ')}` : 'Not available on this machine'} · ${s.cpus || '-'} cores</span></div>
              <div class="tile"><div class="row"><span class="label">Memory</span><span class="mono">${memUsed != null ? gb(memUsed) : '-'}</span></div><span class="meter blue"><span data-w="${pct(memUsed, s.memTotal)}"></span></span><span class="hint">${s.memTotal ? `${gb(s.memAvailable)} free of ${gb(s.memTotal)}` : 'Not available on this machine'}</span></div>
              <div class="tile" data-c="span-all"><div class="row"><span class="label">Disk</span><span class="mono">${gb(s.diskTotal - s.diskFree)} used</span></div><span class="meter ${s.diskFree / s.diskTotal < .1 ? 'red' : 'blue'}"><span data-w="${pct(s.diskTotal - s.diskFree, s.diskTotal)}"></span></span><span class="hint">${gb(s.diskFree)} free of ${gb(s.diskTotal)}</span></div>
            </div></section>
          <section class="panel"><h2>Services</h2><div class="svc">${d.services.map(x => `<span class="mono">${esc(x.unit)}</span>${stateText(x.state)}`).join('')}</div></section>
          <section class="panel"><div class="panel-head"><h2>Stats tracker</h2><a class="btn btn-small btn-outline" href="#tracker">Open</a></div>
            <div class="tiles"><div class="tile"><span class="label">Tracked players</span><span class="v">${num(d.tracker.players)}</span></div><div class="tile"><span class="label">Last report</span><span class="v" data-c="v-s">${esc(ago(d.tracker.lastAt))}</span></div></div>
            <span class="hint">Rounds count for points from ${d.tracker.minPlayers ?? '-'} active players.</span></section>
        </div>
      </div>`;
  }
  const stateText = st => `<span class="state ${st === 'active' ? 'ok' : st === 'activating' || st === 'reloading' ? 'warn' : st === 'unknown' ? 'faint' : 'bad'}">${esc(st === 'unknown' ? 'unknown' : st)}</span>`;
  const ACTIONS = {
    'login': 'signed in', 'login.failed': 'failed to sign in', 'logout': 'signed out', 'player.vip': 'changed VIP of', 'player.ban': 'banned', 'player.unban': 'lifted the ban of',
    'player.role': 'changed the role of', 'player.rename': 'renamed', 'player.note': 'added a note to', 'player.signout': 'signed out every session of', 'player.password': 'set a temporary password for',
    'player.export': 'exported the data of', 'player.delete': 'deleted the account', 'server.start': 'started server', 'server.stop': 'stopped server', 'server.restart': 'restarted server',
    'server.remove': 'removed server', 'server.create': 'created server', 'report.resolved': 'resolved report', 'report.dismissed': 'dismissed report', 'report.open': 'reopened report',
    'player.mute': 'muted', 'player.unmute': 'unmuted', 'player.dev': 'changed the DEV mark of', 'player.owner': 'made owner (AAC_OWNER)', 'chat.hide': 'hid chat message', 'chat.unhide': 'unhid chat message',
    'chat.delete': 'deleted chat message', 'chat.announce': 'posted an announcement', 'donation.record': 'recorded a donation from', 'security.revoke': 'revoked console session'
  };
  const actionLabel = a => ACTIONS[a] || a;
  // Staff actions from play.aao285.gg are in the same log with via=play and the staff member's player name.
  const whoLabel = r => `${esc(r.who)}${r.via === 'play' ? ' <span class="tag tag-green" title="Staff action from play.aao285.gg">play</span>' : ''}`;
  const devTag = u => u.dev ? '<span class="tag tag-red">ADMIN</span>' : '';
  const actionTag = a => {
    const cls = /ban$|delete|failed|remove|stop|password/.test(a) && a !== 'player.unban' ? 'tag-red' : a.startsWith('server') ? 'tag-gold' : a.startsWith('report') ? 'tag-blue' : a.startsWith('chat') || a.startsWith('donation') ? 'tag-green' : '';
    return `<span class="tag ${cls}">${esc(a)}</span>`;
  };

  /* Players */
  VIEWS.players = async gen => {
    const p = params(); let q = p.get('q') || '', filter = p.get('filter') || '', pg = +p.get('page') || 1;
    page('Community', 'Players', refreshBtn);
    const FILTERS = [['', 'All'], ['online', 'Online'], ['vip', 'VIP'], ['staff', 'Staff'], ['banned', 'Banned']];
    view.innerHTML = `<section class="panel">
      <div class="row between"><div class="row grow"><input class="input s" id="pq" type="search" placeholder="Search by player name or e-mail  ( / )" value="${esc(q)}" data-c="w380" aria-label="Search players">
        <div class="seg" role="group" aria-label="Filter" id="pf">${FILTERS.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === filter}">${l}</button>`).join('')}</div></div>
        <span class="hint" id="ptotal"></span></div>
      <div id="plist"><div class="skeleton">${'<i></i>'.repeat(8)}</div></div>
      <div class="panel-foot" id="pfoot"></div></section>`;
    const load = async () => {
      setParams({ q, filter, page: pg });
      const d = await api(`players?q=${enc(q)}&filter=${filter}&page=${pg}`);
      if (gen !== routeGen) return;
      $('#ptotal').textContent = plural(d.total, 'account');
      $('#plist').innerHTML = d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Country</th><th>Role</th><th>Status</th><th>VIP</th><th>Sign-in</th><th>Created</th><th>Last seen</th></tr></thead><tbody>
        ${d.rows.map(u => `<tr class="click" data-player="${esc(u.username)}" tabindex="0"><td><span class="pname">${esc(u.username)}</span><span class="sub-line mono">AAC-${String(u.serviceNo || 0).padStart(6, '0')}</span></td>
          <td class="mono">${esc((u.country || '-').toUpperCase())}</td><td>${roleTag(u.role) || '<span class="faint">Player</span>'}</td>
          <td>${u.ban ? `<span class="tag tag-red">Banned</span>` : u.online ? '<span class="ok">Online</span>' : '<span class="faint">Offline</span>'}</td>
          <td>${u.vip ? `<span class="tag tag-gold">VIP</span><span class="sub-line">until ${fmtDay(u.vipUntil)}</span>` : '<span class="faint">-</span>'}</td>
          <td>${u.providers.length ? u.providers.map(x => `<span class="tag">${esc(x)}</span>`).join(' ') : '<span class="faint">Password</span>'}</td>
          <td class="nowrap">${fmtDay(u.created)}</td><td class="nowrap">${esc(ago(u.lastSeen))}</td></tr>`).join('')}</tbody></table></div>`
        : empty(q || filter ? 'No players match' : 'No accounts yet', q || filter ? 'Try another name, or clear the filter.' : 'Accounts appear here when players register in the launcher.');
      $('#pfoot').innerHTML = d.pages > 1 ? `<span class="hint">Page ${d.page} of ${d.pages}</span><div class="pager"><button class="btn btn-small btn-outline" data-pg="-1" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><button class="btn btn-small btn-outline" data-pg="1" ${d.page >= d.pages ? 'disabled' : ''}>Next</button></div>` : '';
      stamp();
    };
    let t;
    $('#pq').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); pg = 1; load().catch(err => toast(err.message, true)); }, 250); });
    $('#pf').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.v; pg = 1; for (const x of $$('#pf button')) x.setAttribute('aria-pressed', String(x === b)); load().catch(err => toast(err.message, true)); });
    $('#pfoot').addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (!b) return; pg += +b.dataset.pg; load().catch(err => toast(err.message, true)); });
    $('#plist').addEventListener('keydown', e => { const tr = e.target.closest('tr[data-player]'); if (tr && e.key === 'Enter') openPlayer(tr.dataset.player); });
    await load();
    VIEWS.players.reload = load;
  };
  addEventListener('keydown', e => {
    if (e.key === '/' && !e.target.closest('input,textarea,select') && $('#pq')) { e.preventDefault(); $('#pq').focus(); }
    if (e.key === 'Escape' && $('#drawerHost').innerHTML && !$('#modalHost').innerHTML) closeDrawer();
  });

  /* Player drawer */
  let drawerName = null, drawerTab = 'overview';
  function closeDrawer() { $('#drawerHost').innerHTML = ''; drawerName = null; }
  async function openPlayer(name, tab) {
    const same = drawerName === name && $('#drawerHost').innerHTML;
    drawerName = name; drawerTab = tab || (same ? drawerTab : 'overview');
    const host = $('#drawerHost');
    if (!host.innerHTML) host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Player ${esc(name)}"><div class="drawer-body"><div class="skeleton">${'<i></i>'.repeat(7)}</div></div></aside>`;
    let u;
    try { u = await api('player/' + enc(name)); }
    catch (e) { if (e.status !== 401) { closeDrawer(); toast(e.message, true, 'Could not open player'); } return; }
    if (drawerName !== name) return;
    renderDrawer(u);
  }
  function refreshAfterChange(newName) {
    if (newName === null) closeDrawer(); else openPlayer(newName || drawerName);
    const v = currentView();
    if (v === 'players' && VIEWS.players.reload) VIEWS.players.reload().catch(() => { });
    else if (['staff', 'sanctions', 'reports'].includes(v)) route();
  }
  function renderDrawer(u) {
    const host = $('#drawerHost'), name = u.username, st = u.stats || {};
    const TABS = [['overview', 'Overview'], ['sanctions', 'Sanctions'], ['reports', `Reports${u.reportsAgainst.length ? ' ' + u.reportsAgainst.length : ''}`], ['history', 'History'], ['notes', `Notes${u.notes.length ? ' ' + u.notes.length : ''}`], ['account', 'Account']];
    const openReports = u.reportsAgainst.filter(r => (r.status || 'open') === 'open').length;
    const banBox = u.ban ? `<div class="alert"><span class="t">Banned ${u.ban.until ? 'until ' + esc(fmtDate(u.ban.until)) : 'permanently'}</span><span class="d">${esc(u.ban.reason || 'No reason given')} · by ${esc(u.ban.by)} · ${esc(fmtDate(u.ban.at))}</span></div>` : '';
    const muteBox = u.mute ? `<div class="alert warn"><span class="t">Muted in chat ${u.mute.until ? 'until ' + esc(fmtDate(u.mute.until)) : 'permanently'}</span><span class="d">${esc(u.mute.reason || 'No reason given')} · by ${esc(u.mute.by)} · ${esc(fmtDate(u.mute.at))}</span></div>` : '';
    const body = {
      overview: () => `${banBox}${muteBox}
        <div class="quick">${u.ban ? '<button class="btn btn-primary btn-small" data-a="unban">Lift ban</button>' : '<button class="btn btn-danger btn-small" data-a="ban">Ban</button>'}
          ${u.mute ? '<button class="btn btn-small" data-a="unmute">Unmute</button>' : '<button class="btn btn-small" data-a="mute">Mute in chat</button>'}<button class="btn btn-small" data-a="vip">${u.vip ? 'Extend VIP' : 'Grant VIP'}</button><button class="btn btn-small" data-a="role">Change role</button><button class="btn btn-small btn-outline" data-a="signout">Sign out everywhere</button></div>
        <div class="tiles"><div class="tile"><span class="label">Kills</span><span class="v ok">${num(st.kills)}</span></div><div class="tile"><span class="label">Deaths</span><span class="v bad">${num(st.deaths)}</span></div>
          <div class="tile"><span class="label">K/D</span><span class="v">${st.kd ?? '-'}</span></div><div class="tile"><span class="label">Honor</span><span class="v info">${st.honor?.level ?? '-'}</span></div><div class="tile"><span class="label">Score</span><span class="v warn">${num(st.score)}</span></div></div>
        <dl class="kv">
          <dt>Service number</dt><dd class="mono">AAC-${String(u.serviceNo || 0).padStart(6, '0')}</dd>
          <dt>Country</dt><dd>${esc((u.country || '-').toUpperCase())}</dd>
          <dt>E-mail</dt><dd>${u.email ? esc(u.email) : '<span class="faint">none</span>'}</dd>
          <dt>Sign-in</dt><dd>${[u.hasPassword ? 'Password' : '', ...u.providers.map(p => p[0].toUpperCase() + p.slice(1))].filter(Boolean).join(', ') || '-'}</dd>
          <dt>Created</dt><dd>${esc(fmtDate(u.created))}</dd>
          <dt>Last seen</dt><dd>${u.online ? '<span class="ok">Online now</span>' : esc(ago(u.lastSeen))}</dd>
          <dt>Active sessions</dt><dd class="mono">${num(u.sessions)}</dd>
          <dt>Role</dt><dd>${esc(ROLES[u.role])}</dd>
          <dt>VIP</dt><dd>${u.vip ? 'until ' + esc(fmtDate(u.vipUntil)) : '<span class="faint">no</span>'}</dd>
          <dt>Friends</dt><dd class="mono">${num(u.friends)}</dd>
          <dt>Reports</dt><dd>${plural(u.reportsAgainst.length, 'report')} against${openReports ? ` (<span class="warn">${openReports} open</span>)` : ''}, ${plural(u.reportsBy, 'report')} filed</dd>
          <dt>Rank</dt><dd>${esc(st.rank?.name || '-')} · ${hours((st.hours || 0) * 3600)} played</dd>
        </dl>`,
      sanctions: () => `${banBox}
        <form class="box" id="banForm" novalidate><h3>${u.ban ? 'Replace the ban' : 'Ban this player'}</h3>
          <div class="field"><span class="label">Length</span><div class="seg" id="banLen">${DURATIONS.map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 1}">${l}</button>`).join('')}</div></div>
          <div class="field hidden" id="banCustom"><label class="label" for="banHours">Hours</label><input class="input s" id="banHours" type="number" min="1" max="87600" placeholder="e.g. 48"></div>
          <div class="form-grid"><div class="field"><label class="label" for="banCode">Reason</label><select class="input s" id="banCode">${REASONS.map(r => `<option>${r}</option>`).join('')}</select></div></div>
          <div class="field"><label class="label" for="banText">Details and evidence</label><textarea class="input" id="banText" maxlength="260" placeholder="What happened, where, links to screenshots or log lines"></textarea><span class="hint">The player sees the reason when signing in.</span></div>
          <div><button class="btn btn-danger" type="submit">Ban player</button></div></form>
        <h3 class="sec-h">Mute history</h3>
        ${u.muteHistory?.length ? `<div class="list">${u.muteHistory.map(b => `<div class="li"><div class="top"><span class="strong">${b.until ? 'Until ' + esc(fmtDate(b.until)) : 'Permanent'}</span><span class="mono">${esc(fmtDate(b.at))}</span></div><span class="body">${esc(b.reason || 'No reason')} · by ${esc(b.by)}</span></div>`).join('')}</div>` : empty('Never muted', 'Mutes from this console and from staff on play are listed here.')}
        <h3 class="sec-h">Ban history</h3>
        ${u.banHistory.length ? `<div class="list">${u.banHistory.map(b => `<div class="li"><div class="top"><span class="strong">${b.until ? 'Until ' + esc(fmtDate(b.until)) : 'Permanent'}</span><span class="mono">${esc(fmtDate(b.at))}</span></div><span class="body">${esc(b.reason || 'No reason')} · by ${esc(b.by)}</span></div>`).join('')}</div>` : empty('Clean record', 'This player has never been banned.')}`,
      reports: () => u.reportsAgainst.length ? `<div class="list">${u.reportsAgainst.map(r => `<div class="li"><div class="top"><span class="tags"><span class="tag ${r.category === 'cheating' ? 'tag-red' : ''}">${esc(REPORT_CAT[r.category] || r.category)}${r.kind ? ' · ' + esc(r.kind) : ''}</span>${statusTag(r.status)}</span><span class="mono">#${r.id} · ${esc(fmtDate(r.at))}</span></div>
          <span class="body">${esc(r.details || 'No details')}</span><span class="hint">Reported by <button class="pname" data-player="${esc(r.reporter)}">${esc(r.reporter)}</button>${r.target !== name ? ` (as ${esc(r.target)})` : ''}${r.note ? ` · ${esc(r.handledBy)}: ${esc(r.note)}` : ''}</span></div>`).join('')}</div>` : empty('No reports', 'Nobody has reported this player.'),
      history: () => `<h3 class="sec-h">Names</h3><div class="list">${u.nameHistory.map(h => `<div class="li"><div class="top"><span class="strong">${esc(h.name)} ${h.current ? '<span class="tag tag-green">Current</span>' : ''}</span><span class="mono">${esc(fmtDay(h.from))} to ${h.to ? esc(fmtDay(h.to)) : 'now'}</span></div></div>`).join('')}</div>
        <h3 class="sec-h">Console actions on this player</h3>
        ${u.history.length ? `<div class="list">${u.history.map(r => `<div class="li"><div class="top"><span>${actionTag(r.action)} <span class="hint">by ${whoLabel(r)}</span></span><span class="mono">${esc(fmtDate(r.at))}</span></div>${r.detail ? `<span class="body">${detailText(r.detail)}</span>` : ''}</div>`).join('')}</div>` : empty('Nothing yet', 'Bans, mutes, VIP, role changes and notes from this console and from staff on play are listed here.')}`,
      notes: () => `<form class="box" id="noteForm"><h3>Add a staff note</h3><textarea class="input" id="noteText" maxlength="500" placeholder="Visible only in this console" required></textarea><div><button class="btn btn-primary btn-small" type="submit">Add note</button></div></form>
        ${u.notes.length ? `<div class="list">${u.notes.map(n => `<div class="li"><div class="top"><span class="strong">${esc(n.by)}</span><span class="mono">${esc(fmtDate(n.at))}</span></div><span class="body">${esc(n.text)}</span></div>`).join('')}</div>` : empty('No notes', 'Notes help the next admin understand the history of this player.')}`,
      account: () => `
        <form class="box" id="renameForm"><h3>Rename</h3><p>The old name goes to the name history; stats stay with the account.</p><div class="row"><input class="input s grow" id="newName" value="${esc(name)}" maxlength="19" data-c="wauto"><button class="btn btn-small" type="submit">Rename</button></div></form>
        <div class="box"><h3>Lost password</h3><p>Sets a random temporary password and signs out every session. Give it to the player privately; they change it in Settings.</p><div><button class="btn btn-small" data-a="password">Set temporary password</button></div></div>
        <div class="box"><h3>Sessions</h3><p>${plural(u.sessions, 'active launcher session')}. Signing out also cancels pending game tickets.</p><div><button class="btn btn-small btn-outline" data-a="signout">Sign out everywhere</button></div></div>
        <div class="box"><h3>Export data</h3><p>Download everything stored for this account as JSON (GDPR access request). Password hashes are never included.</p><div><button class="btn btn-small btn-outline" data-a="export">Download JSON</button></div></div>
        <div class="box"><h3>Developer mark</h3><p>${u.dev ? 'Shown as a red <b>ADMIN</b> badge in chat and on the profile.' : 'Shows a red <b>ADMIN</b> badge next to the name in chat and on the profile (instead of the role tag).'} Needs a 2FA code.</p><div><button class="btn btn-small btn-outline" data-a="dev">${u.dev ? 'Remove DEV mark' : 'Mark as developer'}</button></div></div>
        <div class="box danger"><h3>Delete account</h3><p>Removes the account, its sessions and friend links. Tracker stats stay anonymous under the account id. This cannot be undone.</p><div><button class="btn btn-small btn-danger" data-a="delete">Delete account</button></div></div>`
    };
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dName">
      <div class="drawer-head"><span class="avatar l">${esc(name[0].toUpperCase())}</span><div class="who"><h2 id="dName">${esc(name)}</h2>
        <div class="tags">${devTag(u)}${roleTag(u.role)}${u.mute ? '<span class="tag tag-gold">Muted</span>' : ''}${u.vip ? '<span class="tag tag-gold">VIP</span>' : ''}${u.ban ? '<span class="tag tag-red">Banned</span>' : ''}${openReports ? `<span class="tag tag-red">${openReports} open report${openReports > 1 ? 's' : ''}</span>` : ''}</div>
        <div class="meta">${u.online ? '<span class="ok">Online</span>' : `<span>Last seen ${esc(ago(u.lastSeen))}</span>`}<span class="mono">${esc((u.country || '').toUpperCase())}</span><span>Joined ${esc(fmtDay(u.created))}</span></div></div>
        <button class="btn btn-outline btn-small" data-close type="button">Close</button></div>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === drawerTab}">${l}</button>`).join('')}</div>
      <div class="drawer-body" role="tabpanel">${body[drawerTab]()}</div></aside>`;
    const D = $('.drawer', host);
    for (const c of $$('[data-close]', host)) c.onclick = closeDrawer;
    $('.tabs', D).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; drawerTab = b.dataset.tab; renderDrawer(u); };
    $$('[data-a]', D).forEach(b => b.onclick = () => playerAction(b.dataset.a, u, b));
    const bf = $('#banForm', D);
    if (bf) {
      let len = '24';
      $('#banLen', D).onclick = e => { const b = e.target.closest('button'); if (!b) return; len = b.dataset.v; for (const x of $$('#banLen button', D)) x.setAttribute('aria-pressed', String(x === b)); $('#banCustom', D).classList.toggle('hidden', len !== 'custom'); };
      bf.onsubmit = e => {
        e.preventDefault();
        const hrs = len === 'custom' ? $('#banHours', D).value : len, text = $('#banText', D).value.trim();
        if (len === 'custom' && !(+hrs > 0)) return toast('Enter the ban length in hours.', true);
        playerAction('ban', u, null, { hours: hrs, reason: $('#banCode', D).value + (text ? ': ' + text : '') });
      };
    }
    const nf = $('#noteForm', D);
    if (nf) nf.onsubmit = async e => {
      e.preventDefault(); const text = $('#noteText', D).value.trim(); if (!text) return $('#noteText', D).focus();
      try { await busy($('[type=submit]', nf), () => api(`player/${enc(name)}/note`, { text })); toast('Note added'); drawerTab = 'notes'; openPlayer(name); } catch (x) { if (x.status !== 401) toast(x.message, true); }
    };
    const rf = $('#renameForm', D);
    if (rf) rf.onsubmit = async e => {
      e.preventDefault(); const nn = $('#newName', D).value.trim(); if (!nn || nn === name) return;
      const ok = await confirmAction('Rename player', `Rename <b>${esc(name)}</b> to <b>${esc(nn)}</b>? The player sees the new name at the next sign-in and in game.`, 'Rename', false);
      if (!ok) return;
      try { const r = await api(`player/${enc(name)}/rename`, { name: nn }); toast(`${name} is now ${r.username}`); refreshAfterChange(r.username); } catch (x) { if (x.status !== 401) toast(x.message, true); }
    };
  }
  const statusTag = s => `<span class="tag ${s === 'resolved' ? 'tag-green' : s === 'dismissed' ? '' : 'tag-gold'}">${esc(s || 'open')}</span>`;
  const detailText = d => typeof d === 'object' ? Object.entries(d).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `<span class="faint">${esc(k)}</span> ${esc(typeof v === 'object' ? JSON.stringify(v) : v)}`).join(' · ') : esc(d);

  async function playerAction(a, u, btn, extra = {}) {
    const name = u.username, P = `player/${enc(name)}/`;
    const done = (msg, nn) => { toast(msg); refreshAfterChange(nn); };
    if (a === 'ban') {
      const hours = extra.hours;
      if (!('hours' in extra)) { drawerTab = 'sanctions'; return renderDrawer(u); }
      const perm = !hours;
      const r = await modal({
        title: perm ? 'Permanent ban' : 'Confirm ban', danger: true, confirm: perm ? 'Ban permanently' : 'Ban player', stepUp: perm,
        body: `Ban <b>${esc(name)}</b> ${perm ? '<b class="bad">permanently</b>' : 'for <b>' + esc(DURATIONS.find(d => d[0] === String(hours))?.[1] || hours + ' hours') + '</b>'}?<br>Reason: ${esc(extra.reason)}<br><span class="hint">All their sessions end now. Sign-in, chat and joining games are blocked until the ban ends.</span>`,
        onSubmit: v => api(P + 'ban', { hours: perm ? null : +hours, reason: extra.reason, code: v.code })
      });
      if (r) done(`${name} is banned ${perm ? 'permanently' : 'for ' + (DURATIONS.find(d => d[0] === String(hours))?.[1] || hours + ' h')}`);
    } else if (a === 'unban') {
      const r = await modal({ title: 'Lift ban', confirm: 'Lift ban', body: `Let <b>${esc(name)}</b> sign in, chat and play again?`, fields: [{ name: 'reason', label: 'Why (for the audit log)', placeholder: 'e.g. appeal accepted', max: 300 }], onSubmit: v => api(P + 'unban', { reason: v.reason }) });
      if (r) done(`Ban lifted for ${name}`);
    } else if (a === 'mute') {
      const r = await modal({
        title: 'Mute in chat', danger: true, confirm: 'Mute', body: `<b>${esc(name)}</b> can still sign in and play, but cannot write in the lobby, react or send private messages until the mute ends.`,
        fields: [{ name: 'hours', label: 'Length', type: 'seg', value: '24', options: [['1', '1 hour'], ['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['', 'Permanent']] },
          { name: 'code', label: 'Reason', type: 'select', options: REASONS.map(x => [x, x]), value: 'Spam' }, { name: 'text', label: 'Details', type: 'textarea', max: 240, placeholder: 'What happened' }],
        onSubmit: v => api(P + 'mute', { hours: v.hours === '' ? null : +v.hours, reason: v.code + (v.text ? ': ' + v.text : '') })
      });
      if (r) done(`${name} is muted`);
    } else if (a === 'unmute') {
      const r = await modal({ title: 'Unmute', confirm: 'Unmute', body: `Let <b>${esc(name)}</b> write in the chat again?`, fields: [{ name: 'reason', label: 'Why (for the audit log)', max: 300 }], onSubmit: v => api(P + 'unmute', { reason: v.reason }) });
      if (r) done(`${name} can write again`);
    } else if (a === 'dev') {
      const r = await modal({ title: u.dev ? 'Remove DEV mark' : 'Mark as developer', confirm: 'Save', stepUp: true, body: `${u.dev ? 'Remove the red ADMIN badge from' : 'Show a red ADMIN badge for'} <b>${esc(name)}</b>.`, onSubmit: v => api(P + 'dev', { dev: !u.dev, code: v.code }) });
      if (r) done(r.dev ? `${name} is marked as developer` : `DEV mark removed from ${name}`);
    } else if (a === 'vip') {
      const r = await modal({
        title: 'VIP', confirm: 'Save', body: u.vip ? `VIP until <b>${esc(fmtDate(u.vipUntil))}</b>. Days are added to the current end date.` : 'VIP is a donor badge with no gameplay advantage.',
        fields: [{ name: 'days', label: 'Add', type: 'seg', value: '30', options: [['30', '30 days'], ['90', '90 days'], ['365', '1 year'], ['0', 'Remove VIP']] }],
        onSubmit: v => api(P + 'vip', { days: +v.days })
      });
      if (r) done(+r.vipUntil ? `VIP for ${name} until ${fmtDay(r.vipUntil)}` : `VIP removed from ${name}`);
    } else if (a === 'role') {
      const r = await modal({
        title: 'Change role', confirm: 'Save role', stepUp: true, body: `Current role of <b>${esc(name)}</b>: ${esc(ROLES[u.role])}. Role changes are a dangerous action and need a 2FA code.`,
        fields: [{ name: 'role', label: 'New role', type: 'select', value: u.role, options: Object.entries(ROLES) }],
        onSubmit: v => api(P + 'role', { role: v.role, code: v.code })
      });
      if (r) done(`${name} is now ${ROLES[r.role]}`);
    } else if (a === 'signout') {
      const r = await modal({ title: 'Sign out everywhere', confirm: 'Sign out', danger: true, body: `End every launcher session of <b>${esc(name)}</b>? They can sign in again right away (use a ban to keep them out).`, onSubmit: () => api(P + 'signout', {}) });
      if (r) done(`${plural(r.sessions, 'session')} ended for ${name}`);
    } else if (a === 'password') {
      const r = await modal({ title: 'Temporary password', confirm: 'Set password', danger: true, stepUp: true, body: `Replace the password of <b>${esc(name)}</b> with a random one and sign out every session?`, onSubmit: v => api(P + 'password', { code: v.code }) });
      if (r) { await showSecret('Temporary password', `New password for <b>${esc(name)}</b>. It is shown only once and is not stored in the audit log.`, r.password); refreshAfterChange(); }
    } else if (a === 'export') {
      try {
        const d = await busy(btn, () => api(P + 'export'));
        const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: `aao285-${name}-${new Date().toISOString().slice(0, 10)}.json` });
        link.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast('Data exported');
      } catch (x) { if (x.status !== 401) toast(x.message, true); }
    } else if (a === 'delete') {
      const r = await modal({
        title: 'Delete account', confirm: 'Delete forever', danger: true, stepUp: true,
        body: `This removes <b>${esc(name)}</b> and cannot be undone. Type the player name to confirm.`,
        fields: [{ name: 'confirm', label: 'Player name', placeholder: name, required: true }],
        onSubmit: v => api(P + 'delete', { confirm: v.confirm, code: v.code })
      });
      if (r) { toast(`Account ${r.deleted} deleted`); refreshAfterChange(null); }
    }
  }

  /* Staff & roles */
  VIEWS.staff = async gen => {
    page('Community', 'Staff & roles', refreshBtn);
    const d = await api('staff'); if (gen !== routeGen) return;
    const count = r => d.rows.filter(x => x.role === r).length;
    view.innerHTML = `
      <section class="panel"><div class="panel-head"><h2>Staff<span class="hint">${plural(d.rows.length, 'member')}</span></h2><span class="hint">To give someone a role, open the player and choose Change role.</span></div>
        ${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Last seen</th><th>Country</th><th></th></tr></thead><tbody>
        ${d.rows.map(u => `<tr class="click" data-player="${esc(u.username)}"><td><span class="pname">${esc(u.username)}</span></td><td>${roleTag(u.role)}</td><td>${u.ban ? '<span class="tag tag-red">Banned</span>' : u.online ? '<span class="ok">Online</span>' : '<span class="faint">Offline</span>'}</td>
          <td>${esc(ago(u.lastSeen))}</td><td class="mono">${esc((u.country || '-').toUpperCase())}</td><td class="act"><button class="btn btn-small" data-role="${esc(u.username)}">Change role</button></td></tr>`).join('')}</tbody></table></div>`
          : empty('No staff yet', 'Every account is a Player. Open a player and use Change role to appoint moderators and admins.')}</section>
      <section class="panel"><div class="panel-head"><h2>Roles and powers</h2><span class="hint">Staff can act only on lower roles and assign only roles below their own.</span></div>
        <div class="role-grid">${d.roles.map(r => `<div class="role-card"><div class="n"><span>${esc(r.name)}</span>${r.tag ? `<span class="tag ${ROLE_TAG[r.id] || ''}">${esc(r.tag)}</span>` : ''}</div>
          <ul>${r.powers.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${r.caps ? `<span class="caps">${esc(r.caps)}</span>` : ''}${r.id !== 'player' ? `<span class="cnt">${plural(count(r.id), 'member')}</span>` : ''}</div>`).join('')}</div>
        <p class="hint" data-c="m0">From docs/ADMIN-PLAN.md. Staff use these powers on play.aao285.gg (chat menu and the staff card); the server checks every action and its cap, and writes it to the audit log with "play".</p></section>`;
    $$('[data-role]').forEach(b => b.onclick = async () => { const u = await api('player/' + enc(b.dataset.role)); playerAction('role', u); });
    stamp();
  };

  /* Sanctions */
  VIEWS.sanctions = async gen => {
    const st = params().get('status') || 'active';
    page('Community', 'Sanctions', `<div class="seg" role="group">${[['active', 'Active'], ['all', 'All history']].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${v === st}">${l}</button>`).join('')}</div>${refreshBtn}`);
    $$('[data-st]').forEach(b => b.onclick = () => { location.hash = 'sanctions?status=' + b.dataset.st; });
    const d = await api('sanctions?status=' + st); if (gen !== routeGen) return;
    const t = now();
    view.innerHTML = `<section class="panel"><div class="panel-head"><h2>${st === 'active' ? 'Active bans and mutes' : 'All bans and mutes'}<span class="hint">${plural(d.rows.length, 'entry')}</span></h2><span class="hint">Includes sanctions given by staff on play.aao285.gg.</span></div>
      ${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Kind</th><th>Reason</th><th>Issued by</th><th>Issued</th><th>Ends</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td><button class="pname" data-player="${esc(r.player)}">${esc(r.player)}</button></td><td>${r.kind === 'mute' ? '<span class="tag tag-gold">Mute</span>' : '<span class="tag tag-red">Ban</span>'}</td><td class="wrap">${esc(r.reason || '-')}</td><td>${esc(r.by)}</td><td class="nowrap">${esc(fmtDate(r.at))}</td>
        <td class="nowrap">${r.until ? `${esc(fmtDate(r.until))}<span class="sub-line">${esc(r.until > t ? 'in ' + span(r.until - t) : 'ended')}</span>` : '<span class="bad">Permanent</span>'}</td>
        <td>${r.active ? '<span class="tag tag-red">Active</span>' : r.until && r.until < t ? '<span class="tag">Expired</span>' : '<span class="tag tag-green">Lifted</span>'}</td>
        <td class="act">${r.active ? (r.kind === 'mute' ? `<button class="btn btn-small" data-unmute="${esc(r.player)}">Unmute</button>` : `<button class="btn btn-small" data-unban="${esc(r.player)}">Lift ban</button>`) : ''}</td></tr>`).join('')}</tbody></table></div>`
        : empty(st === 'active' ? 'No active sanctions' : 'No sanctions on record', st === 'active' ? 'Nobody is banned or muted right now.' : 'Bans and mutes from this console and from staff on play are listed here.')}</section>`;
    $$('[data-unban]').forEach(b => b.onclick = async () => { const u = await api('player/' + enc(b.dataset.unban)); playerAction('unban', u); });
    $$('[data-unmute]').forEach(b => b.onclick = async () => { const u = await api('player/' + enc(b.dataset.unmute)); playerAction('unmute', u); });
    stamp();
  };

  /* Reports */
  VIEWS.reports = async gen => {
    const st = params().get('status') || 'open';
    page('Community', 'Reports', refreshBtn);
    const load = async passive => {
      const d = await api('reports?status=' + st, undefined, { passive }); if (gen !== routeGen) return;
      $('#navReports').textContent = d.counts.open || '';
      $('#pageTools').innerHTML = `<div class="seg" role="group">${[['open', 'Open'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed'], ['all', 'All']].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${v === st}">${l} <span class="n">${v === 'all' ? d.counts.open + d.counts.resolved + d.counts.dismissed : d.counts[v]}</span></button>`).join('')}</div>${refreshBtn}`;
      $$('[data-st]').forEach(b => b.onclick = () => { location.hash = 'reports?status=' + b.dataset.st; });
      view.innerHTML = `<section class="panel">${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>Received</th><th>Player</th><th>Reason</th><th>Details</th><th>Reporter</th><th>${st === 'open' ? '' : 'Outcome'}</th></tr></thead><tbody>
        ${d.rows.map(r => { const n = d.openPerTarget[r.target.toLowerCase()] || 0; return `<tr><td class="num">${r.id}</td><td class="nowrap">${esc(ago(r.at))}<span class="sub-line">${esc(fmtDate(r.at))}</span></td>
          <td class="nowrap"><button class="pname" data-player="${esc(r.target)}">${esc(r.target)}</button>${n > 1 ? `<span class="sub-line warn">${n} open reports</span>` : ''}</td>
          <td><span class="tag ${r.category === 'cheating' ? 'tag-red' : ''}">${esc(REPORT_CAT[r.category] || r.category)}</span>${r.kind ? `<span class="sub-line">${esc(r.kind)}</span>` : ''}</td>
          <td class="wrap">${r.details ? esc(r.details) : '<span class="faint">No details</span>'}${r.evidence ? `<div class="evidence"><span class="tag ${r.evidence.source === 'dm' ? 'tag-gold' : 'tag-blue'}">${r.evidence.source === 'dm' ? 'Private messages (shared by the reporter)' : 'Lobby message'}</span>${r.evidence.messages.map(m => `<div class="ev"><span class="mono hint">${esc(fmtDate(m.at))}</span> <span class="strong">${esc(m.from)}</span>: ${esc(m.text || '')}${m.gif ? ` <a href="${esc(m.gif)}" target="_blank" rel="noopener noreferrer">GIF</a>` : ''}</div>`).join('')}</div>` : ''}</td><td><button class="pname" data-player="${esc(r.reporter)}">${esc(r.reporter)}</button></td>
          <td class="act">${(r.status || 'open') === 'open' ? `<button class="btn btn-small btn-primary" data-rep="${r.id}" data-to="resolved">Resolve</button><button class="btn btn-small btn-outline" data-rep="${r.id}" data-to="dismissed">Dismiss</button>`
          : `<div data-c="outcome">${statusTag(r.status)} <span class="hint">${esc(r.handledBy || '')} · ${esc(ago(r.handledAt))}</span>${r.note ? `<span class="sub-line">${esc(r.note)}</span>` : ''}<div><button class="btn-link btn" data-rep="${r.id}" data-to="open">Reopen</button></div></div>`}</td></tr>`; }).join('')}</tbody></table></div>`
        : empty(st === 'open' ? 'Queue is empty' : 'Nothing here', st === 'open' ? 'No open reports. New reports from the Personnel Jacket land here.' : 'No reports with this status.')}</section>`;
      $$('[data-rep]').forEach(b => b.onclick = () => handleReport(d.rows.find(r => r.id === +b.dataset.rep), b.dataset.to));
      stamp();
    };
    await load(false); every(30000, () => load(true));
  };
  async function handleReport(r, to) {
    const OUT = to === 'resolved' ? ['Warning given', 'Temporary ban', 'Permanent ban', 'Kicked', 'Other action'] : ['Not enough evidence', 'Not against the rules', 'Duplicate', 'Other'];
    const res = await modal({
      title: to === 'resolved' ? 'Resolve report' : to === 'dismissed' ? 'Dismiss report' : 'Reopen report', confirm: to === 'open' ? 'Reopen' : to === 'resolved' ? 'Resolve' : 'Dismiss',
      body: `#${r.id} · <b>${esc(r.target)}</b> reported by ${esc(r.reporter)} for ${esc(REPORT_CAT[r.category] || r.category)}${r.kind ? ' (' + esc(r.kind) + ')' : ''}.${to === 'resolved' ? '<br><span class="hint">Ban or warn the player first from their page (click the name), then record what you did here.</span>' : ''}`,
      fields: to === 'open' ? [] : [{ name: 'outcome', label: 'Outcome', type: 'select', options: OUT.map(o => [o, o]), value: OUT[0] }, { name: 'note', label: 'Note', type: 'textarea', max: 400, placeholder: 'Optional details for the audit log' }],
      onSubmit: v => api('report/' + r.id, { status: to, note: to === 'open' ? '' : v.outcome + (v.note ? ': ' + v.note : '') })
    });
    if (res) { toast(`Report #${r.id} ${to === 'open' ? 'reopened' : to}`); route(); }
  }

  /* Chat */
  VIEWS.chat = async gen => {
    page('Community', 'Chat', refreshBtn);
    let filter = '';
    view.innerHTML = `<div class="cols cols-main"><section class="panel"><div class="panel-head"><h2>Lobby chat<span class="hint" id="chatCount"></span></h2><input class="input s" id="chatFilter" type="search" placeholder="Filter by name or text" data-c="w240"></div><div class="chat-list" id="chatList"></div></section>
      <div class="stack">
        <form class="panel" id="annForm"><h2>Announcement</h2><span class="hint">Shown highlighted to everyone in the launcher chat.</span><textarea class="input" name="text" maxlength="300" placeholder="e.g. Servers restart at 22:00 CET for an update" required></textarea><div class="row between"><span class="hint mono" id="annLen">0 / 300</span><button class="btn btn-primary" type="submit">Publish</button></div></form>
        <section class="panel"><h2>Online now<span class="hint" id="onCount"></span></h2><div class="online-list" id="onList"></div></section>
        <form class="panel" id="donForm"><h2>Record a donation</h2><span class="hint">Posts a thank-you line in chat. Use for donations received outside the site.</span>
          <div class="form-grid"><div class="field"><label class="label" for="dName">Player</label><input class="input s" id="dName" name="name" maxlength="20"></div><div class="field"><label class="label" for="dAmt">Amount (USD)</label><input class="input s mono" id="dAmt" name="amount" type="number" min="1" max="100000" step="1" required></div></div>
          <div class="field"><label class="label" for="dMsg">Donor message</label><input class="input s" id="dMsg" name="message" maxlength="120"></div>
          <div class="row between"><label class="check"><input type="checkbox" name="anonymous"> Anonymous</label><button class="btn" type="submit">Add thank-you</button></div></form>
      </div></div>`;
    let data = null;
    const paint = () => {
      const list = $('#chatList'); if (!list) return;
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
      const f = filter.toLowerCase(), rows = data.messages.filter(m => !f || (m.name || '').toLowerCase().includes(f) || (m.text || '').toLowerCase().includes(f));
      $('#chatCount').textContent = plural(data.messages.length, 'message');
      list.innerHTML = rows.length ? rows.map(m => `<div class="msg ${m.kind || ''}"><span class="when" title="${esc(fmtDate(m.at))}">${esc(fmtTime(m.at))}</span>
        <span class="who">${m.kind === 'announcement' ? '<span class="tag tag-blue">Announcement</span>' : m.kind === 'donation' ? `<span class="tag tag-gold">Donation $${esc(m.amount)}</span>` : `<button class="pname" data-player="${esc(m.name)}">${esc(m.name)}</button>${m.vip ? ' <span class="tag tag-gold">VIP</span>' : ''}`}</span>
        <span class="text">${m.kind === 'donation' ? `<span class="strong">${esc(m.name || 'Anonymous')}</span> ${esc(m.text || '')}` : esc(m.text)}${m.gif ? ` <a href="${esc(m.gif.url)}" target="_blank" rel="noopener noreferrer" class="hint">[GIF]</a>` : ''}${m.hidden ? ` <span class="tag tag-gold">Hidden by ${esc(m.hiddenBy || '?')}</span>` : ''}</span>
        <span class="row">${m.kind ? '' : `<button class="btn btn-small btn-outline" data-hide="${m.id}" data-h="${m.hidden ? 0 : 1}">${m.hidden ? 'Unhide' : 'Hide'}</button>`}<button class="btn btn-small btn-danger" data-del="${m.id}" aria-label="Delete message ${m.id}">Delete</button></span></div>`).join('')
        : empty(filter ? 'No messages match' : 'Chat is empty', filter ? '' : 'Messages from the launcher lobby appear here.');
      if (atBottom) list.scrollTop = list.scrollHeight;
      $('#onCount').textContent = plural(data.online.length, 'player');
      $('#onList').innerHTML = data.online.length ? data.online.map(o => `<div class="o"><button class="pname" data-player="${esc(o.name)}">${esc(o.name)}</button><span class="${o.where === 'game' ? 'ok' : 'hint'}">${o.where === 'game' ? 'In game' : 'Launcher'}</span></div>`).join('') : empty('Nobody online');
    };
    const load = async passive => { data = await api('chat', undefined, { passive }); if (gen !== routeGen) return; paint(); stamp(); };
    await load(false);
    $('#chatList').scrollTop = 1e9;
    every(8000, () => load(true));
    $('#chatFilter').oninput = e => { filter = e.target.value.trim(); paint(); };
    $('#chatList').addEventListener('click', async e => {
      const hb = e.target.closest('[data-hide]');
      if (hb) { try { await api('chat/hide', { id: +hb.dataset.hide, hidden: hb.dataset.h === '1' }); toast(hb.dataset.h === '1' ? 'Message hidden (players see it as hidden)' : 'Message visible again'); load(false); } catch (x) { if (x.status !== 401) toast(x.message, true); } return; }
      const b = e.target.closest('[data-del]'); if (!b) return;
      const m = data.messages.find(x => x.id === +b.dataset.del);
      const ok = await modal({ title: 'Delete message', confirm: 'Delete', danger: true, body: `<b>${esc(m.name || m.kind)}</b> at ${esc(fmtTime(m.at))}:<br>"${esc(m.text)}"<br><span class="hint">Removed for everyone. The text is kept in the audit log.</span>`, onSubmit: () => api('chat/delete', { id: m.id }) });
      if (ok) { toast('Message deleted'); load(false); }
    });
    const af = $('#annForm');
    af.text.oninput = () => { $('#annLen').textContent = `${af.text.value.length} / 300`; };
    af.onsubmit = async e => {
      e.preventDefault(); const text = af.text.value.trim(); if (!text) return af.text.focus();
      const ok = await modal({ title: 'Publish announcement', confirm: 'Publish', body: `Everyone in the launcher will see:<br><b>${esc(text)}</b>`, onSubmit: () => api('chat/announce', { text }) });
      if (ok) { af.reset(); $('#annLen').textContent = '0 / 300'; toast('Announcement published'); load(false); }
    };
    const df = $('#donForm');
    df.onsubmit = async e => {
      e.preventDefault(); const amount = +df.amount.value; if (!(amount > 0)) return df.amount.focus();
      const body = { name: df.name.value.trim(), amount, message: df.message.value.trim(), anonymous: df.anonymous.checked };
      const ok = await modal({ title: 'Record donation', confirm: 'Post thank-you', body: `<b>${esc(body.anonymous ? 'Anonymous' : body.name || 'Anonymous')}</b> supported the project with <b class="mono">$${num(amount)}</b>.${body.message ? '<br>"' + esc(body.message) + '"' : ''}`, onSubmit: () => api('donation', body) });
      if (ok) { df.reset(); toast('Thank-you posted'); load(false); }
    };
  };

  /* Servers */
  VIEWS.servers = async gen => {
    page('Game', 'Servers', `<button class="btn btn-primary btn-small" type="button" id="newSrv">New server</button>${refreshBtn}`);
    $('#newSrv').onclick = newServer;
    const load = async passive => {
      const d = await api('servers', undefined, { passive }); if (gen !== routeGen) return;
      $('#navServers').textContent = d.servers.filter(s => s.state !== 'active').length || '';
      view.innerHTML = `${d.servers.length ? `<div class="srv-grid">${d.servers.map(s => `<article class="srv ${s.state === 'active' ? '' : 'down'}">
        <div class="srv-top"><div><div class="srv-map">${esc((s.map || '-').replace(/_/g, ' '))}</div><div class="srv-name">${esc(s.name || s.id)}</div></div><div class="tags">${classTag(s)}${stateText(s.state)}</div></div>
        <div class="meta"><div><span class="label">Players</span><span class="mono">${num(s.players)}${s.maxPlayers ? '/' + s.maxPlayers : ''}</span></div><div><span class="label">Unit</span><span class="mono" title="${esc(s.unit)}">${esc(s.id)}</span></div><div><span class="label">On list</span><span class="mono ${s.listed ? 'ok' : 'bad'}">${s.listed ? 'Yes' : 'No'}</span></div></div>
        ${s.players && s.maxPlayers ? `<span class="meter ${s.players >= s.maxPlayers ? 'red' : ''}"><span data-w="${pct(s.players, s.maxPlayers)}"></span></span>` : ''}
        <span class="hint">${s.since ? 'Since ' + esc(s.since) : 'Not running'}${s.address ? ` · <span class="mono">${esc(s.address)}</span>` : ''}</span>
        <div class="actions">${s.control && (s.state === 'active' || s.listed) ? `<button class="btn btn-small btn-primary" data-ctl="${esc(s.id)}">Control</button>` : ''}${s.state === 'active' ? `<button class="btn btn-small" data-srv="${esc(s.id)}" data-a="restart">Restart</button><button class="btn btn-small btn-danger" data-srv="${esc(s.id)}" data-a="stop">Stop</button>` : `<button class="btn btn-small btn-primary" data-srv="${esc(s.id)}" data-a="start">Start</button>`}
          <button class="btn btn-small btn-outline" data-log="${esc(s.unit)}">Logs</button><button class="btn btn-small btn-outline" data-srv="${esc(s.id)}" data-a="remove" data-c="ml-auto">Remove</button></div></article>`).join('')}</div>`
        : `<section class="panel">${empty('No game servers', 'Servers are <span class="mono">aac-game@&lt;id&gt;</span> units configured in <span class="mono">/opt/aac/servers/&lt;id&gt;.env</span>. Create the first one with New server.')}</section>`}
        <section class="panel"><div class="panel-head"><h2>Platform services</h2><span class="hint">Read-only. Only game servers can be controlled from here, through the whitelisted aac-control helper.</span></div>
          <div class="table-wrap"><table class="t"><tbody>${d.services.map(x => `<tr><td class="mono strong">${esc(x.unit)}</td><td>${stateText(x.state)}</td><td class="act">${/^aac-(launcher|control)/.test(x.unit) ? `<button class="btn btn-small btn-outline" data-log="${esc(x.unit.replace('.path', ''))}">Logs</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>`;
      $$('[data-srv]').forEach(b => b.onclick = () => serverAction(b.dataset.srv, b.dataset.a));
      $$('[data-ctl]').forEach(b => b.onclick = () => openServer(b.dataset.ctl));
      $$('[data-log]').forEach(b => b.onclick = () => logViewer(b.dataset.log, d));
      stamp();
    };
    await load(false); every(20000, () => load(true));
  };
  async function serverAction(id, a) {
    const text = { start: ['Start server', `Start <b>${esc(id)}</b>?`, 'Start', false], stop: ['Stop server', `Stop <b>${esc(id)}</b>? Players on it are disconnected.`, 'Stop server', true], restart: ['Restart server', `Restart <b>${esc(id)}</b>? Players on it are disconnected and the round restarts.`, 'Restart', true], remove: ['Remove server', `Stop <b>${esc(id)}</b> and delete its configuration? Type the server id to confirm.`, 'Remove', true] }[a];
    const r = await modal({
      title: text[0], body: text[1], confirm: text[2], danger: text[3], fields: a === 'remove' ? [{ name: 'confirm', label: 'Server id', placeholder: id, required: true }] : [],
      onSubmit: v => { if (a === 'remove' && v.confirm !== id) throw new ApiError('The id does not match.', 400); return api(`server/${id}/${a}`, {}); }
    });
    if (r) { toast(`${text[2]} queued for ${id}. The list updates in a few seconds.`); setTimeout(route, 3500); }
  }
  async function newServer() {
    const r = await modal({
      title: 'New game server', confirm: 'Create and start', body: 'Creates <span class="mono">aac-game@&lt;id&gt;</span> through the control helper and starts it. It appears on the server list once it answers.',
      fields: [{ name: 'id', label: 'Server id', placeholder: 'e.g. pl3', hint: '2 to 12 lowercase letters or digits', required: true, max: 12 },
      { name: 'map', label: 'Map package', value: 'Urban_Assault', hint: 'Package name, e.g. Urban_Assault, Pipeline, Bridge', required: true, max: 40 },
      { name: 'name', label: 'Name on the server list', value: 'AAO285 #3 · Urban Assault', required: true, max: 60 }],
      onSubmit: v => {
        if (!/^[a-z0-9]{2,12}$/.test(v.id)) throw new ApiError('Server id: 2 to 12 lowercase letters or digits.', 400);
        return api('servers', { id: v.id, map: v.map.trim(), name: v.name.trim() });
      }
    });
    if (r) { toast(`Server ${r.id} queued. It shows up here in a few seconds.`); setTimeout(route, 4000); }
  }
  /* Server control drawer: live players, kick/ban, broadcast, map, round rules, saved settings, bans
     (aa-server.mjs control channel through /api/admin/server/<id>/...; every action lands in the audit log). */
  const CLASS_TAG = { official: 'tag-gold', authorized: 'tag-blue', unauthorized: '', modded: 'tag-red' };
  const classTag = s => s.class ? `<span class="tag ${CLASS_TAG[s.class] || ''}" title="${s.tracked ? 'Stats tracked' : 'Stats not tracked'}">${esc(s.classLabel || s.class)}</span>` : '';
  const mmss = t => t == null ? '-' : `${Math.floor(t / 60)}:${String(Math.max(0, t % 60)).padStart(2, '0')}`;
  let srvId = null, srvTab = 'live', srvTimer = null;
  function closeServer() { clearInterval(srvTimer); srvTimer = null; srvId = null; closeDrawer(); }
  async function openServer(id, tab) {
    srvId = id; srvTab = tab || srvTab || 'live'; clearInterval(srvTimer);
    const host = $('#drawerHost');
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Server ${esc(id)}"><div class="drawer-body"><div class="skeleton">${'<i></i>'.repeat(7)}</div></div></aside>`;
    for (const c of $$('[data-close]', host)) c.onclick = closeServer;
    const load = async passive => {
      let d; try { d = await api(`server/${id}/live`, undefined, { passive }); }
      catch (e) { if (e.status === 401) return; if (srvId === id) $('.drawer-body', host).innerHTML = `<div class="alert"><span class="t">No answer</span><span class="d">${esc(e.message)}</span></div>`; return; }
      if (srvId !== id || !$('#drawerHost').innerHTML) return clearInterval(srvTimer);
      if (passive && host.querySelector('.drawer :focus:is(input,select,textarea)')) return; // do not repaint under the typing admin
      renderServer(id, d);
    };
    await load(false); srvTimer = setInterval(() => load(true), 5000);
    return load;
  }
  async function srvCmd(id, body, btn, okText) {
    try { const r = await busy(btn, () => api(`server/${id}/command`, body)); toast(r && r.note ? `${okText}. ${r.note}` : okText); return r; }
    catch (e) { if (e.status !== 401) toast(e.message, true); return null; }
  }
  function renderServer(id, d) {
    const host = $('#drawerHost'), ps = d.players || [], set = d.settings || {}, maps = d.maps || [];
    const TABS = [['live', `Players ${ps.length}`], ['game', 'Map & rules'], ['settings', 'Saved settings'], ['bans', `Bans${d.bans.length ? ' ' + d.bans.length : ''}`]];
    const mapOpts = (sel, blank) => `${blank ? `<option value="">${esc(blank)}</option>` : ''}${maps.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${esc(m.replace(/_/g, ' '))}</option>`).join('')}`;
    const teams = { assault: 'Assault', defense: 'Defense', spectator: 'Spectator' };
    const body = {
      live: () => `<form class="box" id="sayForm"><h3>Message to the server</h3><div class="row"><input class="input s grow" name="text" maxlength="200" placeholder="Shown in game to every player with the [Admin] tag" required><button class="btn btn-primary btn-small" type="submit">Send</button></div></form>
        ${ps.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Team</th><th class="r">Score</th><th class="r">Ping</th><th></th></tr></thead><tbody>${ps.map(p => `<tr>
          <td class="strong">${esc(p.name)} ${p.admin ? '<span class="tag tag-admin">Admin</span>' : ''}</td><td>${esc(teams[p.team] || p.team)}</td><td class="r mono">${num(p.score)}</td><td class="r mono">${num(p.ping)}</td>
          <td class="act"><button class="btn btn-small" data-kick="${esc(p.name)}">Kick</button><button class="btn btn-small btn-danger" data-ban="${esc(p.name)}">Ban</button></td></tr>`).join('')}</tbody></table></div>`
          : empty('Nobody on the server', 'Players appear here a few seconds after they join.')}`,
      game: () => `<div class="box"><h3>Change mission</h3><p>Players get a 10-second warning, then the server restarts on the new map (about 30 s) and they rejoin. The map is saved as the start map. (Live map travel is off: browser clients crash during it.)</p>
          <div class="row"><select class="input s grow" id="mapNow">${mapOpts(d.map)}</select><button class="btn btn-primary btn-small" id="mapGo" type="button">Change map</button><button class="btn btn-small btn-outline" id="mapRestart" type="button">Restart map</button></div></div>
        <form class="box" id="rulesForm"><h3>Round rules</h3><p>Applied from the next round and saved for the next start.</p>
          <div class="row"><label class="field grow"><span class="label">Round time (minutes)</span><input class="input s" name="timelimit" type="number" min="1" max="60" value="${esc(d.timeLimit ?? '')}"></label>
          <label class="field grow"><span class="label">Rounds per match</span><input class="input s" name="rounds" type="number" min="1" max="20" value="${esc(d.roundsPerMatch ?? '')}"></label></div>
          <div><button class="btn btn-primary btn-small" type="submit">Apply</button></div></form>
        <div class="box"><h3>In-game admin</h3><p>Staff accounts (Game Admin and up) are logged in as server admin automatically when they join. In the game console: <span class="mono">adminlogin &lt;password&gt;</span>, then <span class="mono">admin &lt;command&gt;</span>; <span class="mono">say</span> shows the [Admin] tag.</p><div><button class="btn btn-small btn-outline" id="showPw" type="button">Show admin password</button></div></div>`,
      settings: () => `<form class="box" id="setForm"><h3>Saved settings</h3><p>Stored in <span class="mono">/opt/aac/servers/${esc(id)}.json</span> and used when the server starts (restart to apply name, map and rotation).</p>
          <label class="field"><span class="label">Name on the server list</span><input class="input" name="name" maxlength="60" value="${esc(set.name || d.name)}"></label>
          <label class="field"><span class="label">Start map</span><select class="input" name="map">${mapOpts(set.map || '', 'Map from the .env file')}</select></label>
          <div class="field"><span class="label">Map rotation</span><span class="hint">Two or more maps: the server moves to the next one after each match (original AGP_MapList). Browser players do not survive that map travel yet, so keep it empty for now. None: stays on the start map.</span>
            <div class="row">${maps.map(m => `<label class="check"><input type="checkbox" name="rot" value="${esc(m)}" ${(set.mapRotation || []).includes(m) ? 'checked' : ''}> ${esc(m.replace(/_/g, ' '))}</label>`).join('')}</div></div>
          <div class="row"><label class="field grow"><span class="label">Round time (minutes)</span><input class="input s" name="timeLimit" type="number" min="1" max="60" value="${esc(set.timeLimit ?? '')}"></label>
          <label class="field grow"><span class="label">Rounds per match</span><input class="input s" name="roundsPerMatch" type="number" min="1" max="20" value="${esc(set.roundsPerMatch ?? '')}"></label></div>
          <div class="row"><button class="btn btn-primary btn-small" type="submit">Save</button><button class="btn btn-small btn-outline" type="button" id="setRestart">Restart server now</button></div></form>`,
      bans: () => d.bans.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Until</th><th>Reason</th><th>By</th><th></th></tr></thead><tbody>${d.bans.map(b => `<tr><td class="strong">${esc(b.name)}</td><td>${b.until ? esc(fmtDate(b.until)) : 'Permanent'}</td><td>${esc(b.reason || '')}</td><td>${esc(b.by || '')}</td>
          <td class="act"><button class="btn btn-small btn-outline" data-unban="${esc(b.name)}">Unban</button></td></tr>`).join('')}</tbody></table></div>` : empty('No server bans', 'Players banned here cannot join this server. Account bans (Players page) block the whole launcher.')
    };
    const left = d.remainingTime != null ? ` · ${mmss(d.remainingTime)} left` : '';
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="sName">
      <div class="drawer-head"><div class="who"><h2 id="sName">${esc((d.title || d.map || '').replace(/_/g, ' '))}</h2>
        <div class="tags">${classTag({ class: d.class?.class, classLabel: d.class?.label, tracked: d.class?.tracked })}<span class="tag">${esc(id)}</span>${d.class?.tracked ? '<span class="tag tag-green">Stats tracked</span>' : '<span class="tag">Stats not tracked</span>'}</div>
        <div class="meta"><span>${esc(d.name)}</span><span class="mono">${num(ps.length)}${d.maxPlayers ? '/' + d.maxPlayers : ''} players${left}</span>${d.address ? `<span class="mono">${esc(d.address)}</span>` : ''}</div>
        ${d.class?.reasons?.length ? `<span class="hint">Modded: ${esc(d.class.reasons.join('; '))}</span>` : ''}</div>
        <button class="btn btn-outline btn-small" data-close type="button">Close</button></div>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === srvTab}">${l}</button>`).join('')}</div>
      <div class="drawer-body" role="tabpanel">${body[srvTab]()}</div></aside>`;
    const D = $('.drawer', host), reload = () => openServer(id, srvTab);
    for (const c of $$('[data-close]', host)) c.onclick = closeServer;
    $('.tabs', D).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; srvTab = b.dataset.tab; renderServer(id, d); };
    $('#sayForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target; const text = f.text.value.trim(); if (!text) return; if (await srvCmd(id, { action: 'say', text }, $('button', f), 'Message sent')) f.text.value = ''; });
    $$('[data-kick]', D).forEach(b => b.onclick = async () => {
      const r = await modal({ title: 'Kick player', body: `Kick <b>${esc(b.dataset.kick)}</b> from the server? They can join again.`, confirm: 'Kick', danger: true,
        fields: [{ name: 'reason', label: 'Reason (shown to the player)', max: 120 }], onSubmit: v => api(`server/${id}/command`, { action: 'kick', name: b.dataset.kick, reason: v.reason }) });
      if (r) { toast(`${b.dataset.kick} kicked`); reload(); } });
    $$('[data-ban]', D).forEach(b => b.onclick = async () => {
      const r = await modal({ title: 'Ban from this server', body: `Kick <b>${esc(b.dataset.ban)}</b> and keep them off this server.`, confirm: 'Ban', danger: true,
        fields: [{ name: 'hours', label: 'Length', type: 'select', value: '24', options: [['1', '1 hour'], ['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['0', 'Permanent']] }, { name: 'reason', label: 'Reason', required: true, max: 120 }],
        onSubmit: v => api(`server/${id}/command`, { action: 'ban', name: b.dataset.ban, reason: v.reason, hours: Number(v.hours) }) });
      if (r) { toast(`${b.dataset.ban} banned from ${id}`); reload(); } });
    $$('[data-unban]', D).forEach(b => b.onclick = async () => { if (await srvCmd(id, { action: 'unban', name: b.dataset.unban }, b, `${b.dataset.unban} unbanned`)) reload(); });
    $('#mapGo', D)?.addEventListener('click', async e => { const m = $('#mapNow', D).value; const ok = await confirmAction('Change mission', `Restart the server on <b>${esc(m.replace(/_/g, ' '))}</b>? Players get a 10-second warning and rejoin.`, 'Change map', false); if (ok && await srvCmd(id, { action: 'map', map: m }, e.target, 'Map change started')) setTimeout(reload, 4000); });
    $('#mapRestart', D)?.addEventListener('click', async e => { const ok = await confirmAction('Restart map', 'Restart the current map? Players get a 10-second warning and rejoin after about 30 seconds.', 'Restart map', true); if (ok) await srvCmd(id, { action: 'restartmap' }, e.target, 'Map restarting'); });
    $('#rulesForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, btn = $('[type=submit]', f);
      if (f.timelimit.value && await srvCmd(id, { action: 'timelimit', value: Number(f.timelimit.value) }, btn, 'Round time set') === null) return;
      if (f.rounds.value) await srvCmd(id, { action: 'rounds', value: Number(f.rounds.value) }, btn, 'Rounds per match set'); });
    $('#showPw', D)?.addEventListener('click', async () => { const r = await modal({ title: 'Server admin password', body: 'For the in-game console only. Never share it: staff accounts do not need it.', confirm: 'Show', stepUp: true, onSubmit: v => api(`server/${id}/adminpassword`, { code: v.code }) });
      if (r && r.password) showSecret('Server admin password', `<span class="mono">adminlogin &lt;password&gt;</span> in the game console on <b>${esc(id)}</b>:`, r.password); });
    $('#setForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
      const body = { action: 'settings', name: f.name.value.trim(), map: f.map.value, mapRotation: $$('input[name=rot]:checked', f).map(x => x.value), timeLimit: f.timeLimit.value, roundsPerMatch: f.roundsPerMatch.value };
      if (await srvCmd(id, body, $('[type=submit]', f), 'Settings saved')) reload(); });
    $('#setRestart', D)?.addEventListener('click', () => serverAction(id, 'restart'));
  }
  function logViewer(unit, d) {
    const units = [['aac-launcher', 'aac-launcher (backend)'], ['aac-control', 'aac-control (helper)'], ...d.servers.map(s => [s.unit, `${s.unit} · ${s.name || s.id}`])];
    let lines = 300, follow = false, filter = '', timer = null, raw = [];
    const host = $('#modalHost');
    host.innerHTML = `<div class="overlay"><div class="window modal wide" role="dialog" aria-modal="true" aria-labelledby="lgT">
      <div class="row between"><h2 id="lgT">Logs</h2><button class="btn btn-outline btn-small" type="button" data-x>Close</button></div>
      <div class="row"><select class="input s" id="lgUnit" data-c="wauto">${units.map(([v, l]) => `<option value="${esc(v)}" ${v === unit ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <div class="seg" id="lgLines">${[200, 300, 1000].map(n => `<button type="button" data-n="${n}" aria-pressed="${n === lines}">${n} lines</button>`).join('')}</div>
        <input class="input s grow" id="lgFilter" type="search" placeholder="Highlight / filter text" data-c="wauto mw180">
        <label class="check"><input type="checkbox" id="lgFollow"> Follow</label><button class="btn btn-small" type="button" id="lgLoad">Reload</button></div>
      <pre class="log" id="lgOut">Loading...</pre><span class="hint" id="lgInfo"></span></div></div>`;
    const out = $('#lgOut');
    const paint = () => {
      const f = filter.toLowerCase(), rows = f ? raw.filter(l => l.toLowerCase().includes(f)) : raw;
      const re = f ? new RegExp(filter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
      out.innerHTML = rows.length ? rows.map(l => { let h = esc(l); if (re) h = h.replace(re, m => `<mark>${m}</mark>`); return /error|fail|exception|traceback|fatal/i.test(l) ? `<span class="e">${h}</span>` : /warn/i.test(l) ? `<span class="w">${h}</span>` : h; }).join('\n')
        : (raw.length ? 'No lines match the filter.' : 'No log lines. On a machine without systemd (local development) this stays empty.');
      out.scrollTop = out.scrollHeight;
      $('#lgInfo').textContent = `${rows.length} of ${raw.length} lines · ${$('#lgUnit').value} · loaded ${fmtTime(now())}`;
    };
    const load = async passive => { try { raw = (await api(`logs/${$('#lgUnit').value}?lines=${lines}`, undefined, { passive })).lines; paint(); } catch (e) { if (e.status !== 401) out.textContent = e.message; } };
    const close = () => { clearInterval(timer); host.innerHTML = ''; removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    addEventListener('keydown', onKey, true);
    $('[data-x]', host).onclick = close;
    $('#lgUnit').onchange = () => load(false);
    $('#lgLoad').onclick = () => load(false);
    $('#lgLines').onclick = e => { const b = e.target.closest('button'); if (!b) return; lines = +b.dataset.n; for (const x of $$('#lgLines button')) x.setAttribute('aria-pressed', String(x === b)); load(false); };
    $('#lgFilter').oninput = e => { filter = e.target.value; paint(); };
    $('#lgFollow').onchange = e => { follow = e.target.checked; clearInterval(timer); if (follow) timer = setInterval(() => { if (!host.innerHTML) return clearInterval(timer); load(true); }, 4000); };
    load(false); $('#lgUnit').focus();
  }

  /* Tracker */
  VIEWS.tracker = async gen => {
    page('Game', 'Tracker', refreshBtn);
    const d = await api('tracker'); if (gen !== routeGen) return;
    let sort = 'last', dir = -1, q = '';
    const val = (r, k) => k === 'last' ? (r.last?.at || 0) : k === 'kd' ? (r.deaths ? r.kills / r.deaths : r.kills) : k === 'name' ? r.name.toLowerCase() : r[k];
    const last = Math.max(0, ...d.rows.map(r => r.last?.at || 0));
    view.innerHTML = `<section class="kpis"><div class="kpi"><span class="label">Tracked players</span><span class="v">${num(d.rows.length)}</span></div><div class="kpi"><span class="label">Last report</span><span class="v" data-c="v-m">${esc(ago(last || null))}</span></div>
        <div class="kpi"><span class="label">Rounds tracked</span><span class="v">${num(d.rows.reduce((a, r) => a + r.rounds, 0))}</span></div><div class="kpi"><span class="label">Ranked from</span><span class="v">${d.minPlayers ?? '-'}<small> players</small></span><span class="s">below that only time counts</span></div></section>
      <section class="panel"><div class="panel-head"><h2>Players</h2><input class="input s" id="tq" type="search" placeholder="Search player" data-c="w240"></div><div id="tlist"></div></section>`;
    const COLS = [['name', 'Player'], ['score', 'Score', 1], ['kills', 'Kills', 1], ['deaths', 'Deaths', 1], ['kd', 'K/D', 1], ['rounds', 'Rounds', 1], ['seconds', 'Time', 1], ['last', 'Last tracked']];
    const paint = () => {
      const rows = d.rows.filter(r => !q || r.name.toLowerCase().includes(q)).sort((a, b) => { const x = val(a, sort), y = val(b, sort); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
      $('#tlist').innerHTML = rows.length ? `<div class="table-wrap"><table class="t"><thead><tr>${COLS.map(([k, l, r]) => `<th class="${r ? 'r' : ''}" ${k === sort ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${k}">${l}</button></th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => `<tr class="click" data-player="${esc(r.name)}"><td><span class="pname">${esc(r.name)}</span></td><td class="num warn">${num(r.score)}</td><td class="num ok">${num(r.kills)}</td><td class="num bad">${num(r.deaths)}</td><td class="num">${(r.deaths ? r.kills / r.deaths : r.kills).toFixed(2)}</td><td class="num">${num(r.rounds)}</td><td class="num">${hours(r.seconds)}</td>
        <td class="nowrap">${r.last ? `${esc((r.last.map || '').replace(/_/g, ' '))}<span class="sub-line">${esc(ago(r.last.at))}${r.last.server ? ' · ' + esc(r.last.server) : ''}</span>` : '<span class="faint">-</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : empty(q ? 'No players match' : 'Nothing tracked yet', q ? '' : 'Game servers post rounds to the tracker; players show up after their first tracked round.');
    };
    $('#tq').oninput = e => { q = e.target.value.trim().toLowerCase(); paint(); };
    $('#tlist').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (!b) return; const k = b.dataset.sort; dir = k === sort ? -dir : k === 'name' ? 1 : -1; sort = k; paint(); });
    paint(); stamp();
  };

  /* Audit log */
  VIEWS.audit = async gen => {
    const p = params(); const f = { q: p.get('q') || '', who: p.get('who') || '', action: p.get('action') || '', days: p.get('days') || '', page: +p.get('page') || 1 };
    page('Security', 'Audit log', `<button class="btn btn-outline btn-small" type="button" data-exp="csv">Export CSV</button><button class="btn btn-outline btn-small" type="button" data-exp="json">Export JSON</button>${refreshBtn}`);
    const qs = (extra = {}) => new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v !== '' && v != null)).toString();
    const first = await api('audit?' + qs()); if (gen !== routeGen) return;
    const FAM = [['', 'All actions'], ['login', 'Sign-ins'], ['player.', 'Players (all)'], ['player.ban', 'Bans'], ['player.role', 'Role changes'], ['server.', 'Servers'], ['report.', 'Reports'], ['chat.', 'Chat'], ['security.', 'Security'], ...first.actions.map(a => [a, a])];
    view.innerHTML = `<section class="panel"><div class="row">
        <input class="input s" id="aq" type="search" placeholder="Search target, details, IP" value="${esc(f.q)}" data-c="w260">
        <select class="input s" id="awho" data-c="wauto"><option value="">All admins</option>${first.admins.map(a => `<option ${a === f.who ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
        <select class="input s" id="aact" data-c="wauto">${FAM.filter((x, i, arr) => arr.findIndex(y => y[0] === x[0]) === i).map(([v, l]) => `<option value="${esc(v)}" ${v === f.action ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <div class="seg" id="adays">${[['1', '24 h'], ['7', '7 days'], ['30', '30 days'], ['', 'All time']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === f.days}">${l}</button>`).join('')}</div>
        <span class="hint grow" id="atotal" data-c="tr"></span></div>
      <div id="alist"></div><div class="panel-foot" id="afoot"></div></section>
      <p class="hint" data-c="m0">Append-only file <span class="mono">aa-audit.jsonl</span> on the server. Every console action, sign-in and failed sign-in is recorded with the admin, target, details and IP.</p>`;
    const paint = d => {
      $('#atotal').textContent = plural(d.total, 'entry');
      $('#alist').innerHTML = d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th><th>IP</th></tr></thead><tbody>
        ${d.rows.map(r => `<tr><td class="nowrap">${esc(fmtDate(r.at))}<span class="sub-line">${esc(ago(r.at))}</span></td><td class="strong">${whoLabel(r)}</td><td>${actionTag(r.action)}</td>
          <td>${r.target && /^player\./.test(r.action) && r.action !== 'player.delete' ? `<button class="pname" data-player="${esc(r.target)}">${esc(r.target)}</button>` : esc(r.target || '')}</td><td class="wrap hint">${r.detail ? detailText(r.detail) : ''}</td><td class="mono hint">${esc(r.ip || '')}</td></tr>`).join('')}</tbody></table></div>`
        : empty('No entries', 'Nothing matches these filters.');
      $('#afoot').innerHTML = d.pages > 1 ? `<span class="hint">Page ${d.page} of ${d.pages}</span><div class="pager"><button class="btn btn-small btn-outline" data-pg="-1" ${d.page <= 1 ? 'disabled' : ''}>Newer</button><button class="btn btn-small btn-outline" data-pg="1" ${d.page >= d.pages ? 'disabled' : ''}>Older</button></div>` : '';
      stamp();
    };
    const load = async () => { setParams(f); const d = await api('audit?' + qs()); if (gen === routeGen) paint(d); };
    paint(first);
    let t;
    $('#aq').oninput = e => { clearTimeout(t); t = setTimeout(() => { f.q = e.target.value.trim(); f.page = 1; load().catch(x => toast(x.message, true)); }, 300); };
    $('#awho').onchange = e => { f.who = e.target.value; f.page = 1; load(); };
    $('#aact').onchange = e => { f.action = e.target.value; f.page = 1; load(); };
    $('#adays').onclick = e => { const b = e.target.closest('button'); if (!b) return; f.days = b.dataset.v; f.page = 1; for (const x of $$('#adays button')) x.setAttribute('aria-pressed', String(x === b)); load(); };
    $('#afoot').onclick = e => { const b = e.target.closest('[data-pg]'); if (!b) return; f.page += +b.dataset.pg; load(); };
    $$('[data-exp]').forEach(b => b.onclick = () => busy(b, async () => {
      const d = await api('audit?' + qs({ export: 1, page: '' }));
      const kind = b.dataset.exp, stampName = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const blob = kind === 'json' ? new Blob([d.rows.map(r => JSON.stringify(r)).join('\n') + '\n'], { type: 'application/x-ndjson' })
        : new Blob(['time,admin,action,target,details,ip\n' + d.rows.map(r => [new Date(r.at * 1000).toISOString(), r.who, r.action, r.target, r.detail ? JSON.stringify(r.detail) : '', r.ip].map(cell).join(',')).join('\n') + '\n'], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), { href: url, download: `aao285-audit-${stampName}.${kind === 'json' ? 'jsonl' : 'csv'}` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 2000); toast(`${plural(d.total, 'entry')} exported`);
    }).catch(x => { if (x.status !== 401) toast(x.message, true); }));
  };

  /* Sessions & access */
  VIEWS.security = async gen => {
    page('Security', 'Sessions & access', refreshBtn);
    const d = await api('security'); if (gen !== routeGen) return;
    const pol = d.policy;
    view.innerHTML = `<div class="cols cols-main-wide"><div class="stack">
      <section class="panel"><div class="panel-head"><h2>Console sessions<span class="hint">${plural(d.sessions.length, 'active')}</span></h2>${d.sessions.length > 1 ? '<button class="btn btn-small btn-danger" id="revOthers">Sign out other sessions</button>' : ''}</div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Admin</th><th>IP</th><th>Signed in</th><th>Last active</th><th></th></tr></thead><tbody>
        ${d.sessions.sort((a, b) => b.current - a.current || b.last - a.last).map(s => `<tr><td class="strong">${esc(s.name)} ${s.current ? '<span class="tag tag-green">This session</span>' : ''}</td><td class="mono">${esc(s.ip || '-')}</td><td class="nowrap">${esc(fmtDate(s.start))}</td><td>${esc(ago(s.last))}</td>
          <td class="act">${s.current ? '' : `<button class="btn btn-small btn-outline" data-rev="${esc(s.id)}">Revoke</button>`}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>Sign-in history</h2><a class="btn btn-small btn-outline" href="#audit?action=login">In audit log</a></div>
        ${d.logins.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>When</th><th>Admin</th><th>Result</th><th>IP</th></tr></thead><tbody>
        ${d.logins.slice(0, 40).map(r => `<tr><td class="nowrap">${esc(fmtDate(r.at))}</td><td class="strong">${esc(r.who)}</td><td>${r.action === 'login' ? '<span class="ok">Signed in</span>' : r.action === 'logout' ? '<span class="hint">Signed out</span>' : '<span class="bad">Failed</span>'}</td><td class="mono">${esc(r.ip || '-')}</td></tr>`).join('')}</tbody></table></div>` : empty('No sign-ins recorded')}</section>
      </div><div class="stack">
      <section class="panel"><h2>Access policy</h2><dl class="kv">
        <dt>Second factor</dt><dd><span class="ok">Required</span> at every sign-in (TOTP)</dd>
        <dt>Session length</dt><dd>${pol.sessionHours} h, ends after ${pol.idleMinutes} min without activity</dd>
        <dt>Lockout</dt><dd>${pol.lockFails} failed attempts lock the name and IP for ${pol.lockMinutes} min</dd>
        <dt>Step-up 2FA</dt><dd>Permanent ban, role change, temporary password, account deletion</dd>
        <dt>Cookie</dt><dd>HttpOnly, Secure, SameSite=Strict, only for <span class="mono">/api/admin</span> on this host</dd>
        <dt>IP allowlist</dt><dd>${d.allowlist.length ? d.allowlist.map(n => `<span class="tag tag-green mono">${esc(n)}</span>`).join(' ') : '<span class="warn">Off</span>, any address may try to sign in'}</dd></dl>
        ${d.allowlist.length ? '' : '<p class="hint" data-c="m0">To restrict the console, set <span class="mono">AAC_ADMIN_ALLOW=203.0.113.7,10.0.0.0/8</span> in the aac-launcher service environment and restart it.</p>'}</section>
      <section class="panel"><h2>Super-admins</h2><div class="list">${d.admins.map(a => `<div class="li"><div class="top"><span class="strong">${esc(a.name)}</span><span class="mono">since ${esc(fmtDay(a.created))}</span></div></div>`).join('')}</div>
        <p class="hint" data-c="m0">Add an admin or reset a lost 2FA device on the server: <span class="mono">sudo -u aac python3 admin-create.py &lt;name&gt;</span>. The password is typed hidden and the 2FA secret is shown once.</p></section>
      </div></div>`;
    $$('[data-rev]').forEach(b => b.onclick = async () => { const ok = await confirmAction('Revoke session', 'Sign this console session out now?', 'Revoke', true, { onSubmit: () => api('security/revoke', { id: b.dataset.rev }) }); if (ok) { toast('Session revoked'); route(); } });
    $('#revOthers')?.addEventListener('click', async () => { const ok = await confirmAction('Sign out other sessions', 'Every console session except this one ends now. Use this if you signed in on a computer you no longer trust.', 'Sign out others', true, { onSubmit: () => api('security/revoke', { id: 'others' }) }); if (ok) { toast('Other sessions signed out'); route(); } });
    stamp();
  };

  start();
})();
