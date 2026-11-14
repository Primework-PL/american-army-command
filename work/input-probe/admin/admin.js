// admin.aao285.gg super-admin console (docs/ADMIN-PLAN.md section 4), in the play launcher's look (admin.css).
// Talks only to /api/admin/* on this host: the session cookie is HttpOnly and scoped to /api/admin, every change carries
// the X-AAC-Admin header (CSRF guard). Background refreshes send passive=1 so an open tab does not keep an idle session
// alive; dangerous actions ask for a fresh 2FA code (or the admin password when AAC_ADMIN_2FA=0), checked on the server.
// UI text: English in the code, Polish from strings-pl.json (T()). No frameworks, no external requests, no inline code.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const view = $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;

  /* ---------------- Language (EN default, PL) ---------------- */
  let LANG = localStorage.getItem('aaAdminLang') || ((navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en');
  if (!['en', 'pl'].includes(LANG)) LANG = 'en';
  let PL = {};
  const T = (s, vars) => { let v = (LANG === 'pl' && PL[s]) || s; if (vars) for (const [k, x] of Object.entries(vars)) v = v.split('{' + k + '}').join(x); return v; };
  const loc = () => LANG === 'pl' ? 'pl-PL' : 'en-GB';
  // Plural words: [EN one, EN other, PL one, PL few (2-4), PL many]
  const WORDS = {
    account: ['account', 'accounts', 'konto', 'konta', 'kont'], entry: ['entry', 'entries', 'wpis', 'wpisy', 'wpisów'], member: ['member', 'members', 'członek', 'członków', 'członków'],
    message: ['message', 'messages', 'wiadomość', 'wiadomości', 'wiadomości'], player: ['player', 'players', 'gracz', 'graczy', 'graczy'], report: ['report', 'reports', 'zgłoszenie', 'zgłoszenia', 'zgłoszeń'],
    session: ['session', 'sessions', 'sesja', 'sesje', 'sesji'], clan: ['clan', 'clans', 'klan', 'klany', 'klanów'], comment: ['comment', 'comments', 'komentarz', 'komentarze', 'komentarzy'],
    server: ['server', 'servers', 'serwer', 'serwery', 'serwerów'], line: ['line', 'lines', 'linia', 'linie', 'linii'], active: ['active', 'active', 'aktywna', 'aktywne', 'aktywnych']
  };
  const plural = (n, w) => {
    const f = WORDS[w] || [w, w + 's', w, w, w]; n = Number(n) || 0;
    if (LANG !== 'pl') return `${num(n)} ${n === 1 ? f[0] : f[1]}`;
    const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
    return `${num(n)} ${n === 1 ? f[2] : few ? f[3] : f[4]}`;
  };

  const num = n => n == null || n === '' ? '-' : Number(n).toLocaleString(loc());
  const now = () => Date.now() / 1000;
  const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleString(loc(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
  const fmtDay = ts => ts ? new Date(ts * 1000).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  const fmtTime = ts => new Date(ts * 1000).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const span = s => s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min' : s < 86400 ? Math.round(s / 3600) + ' h' : Math.round(s / 86400) + (LANG === 'pl' ? ' d' : ' d');
  const ago = ts => { if (!ts) return T('never'); const s = now() - ts; if (s < 0) return T('in {t}', { t: span(-s) }); return s < 60 ? T('just now') : T('{t} ago', { t: span(s) }); };
  const hours = s => s >= 3600 ? (s / 3600).toFixed(1) + ' h' : Math.round((s || 0) / 60) + ' min';
  const gb = b => b == null ? '-' : (b / 1073741824).toFixed(1) + ' GB';
  const pct = (a, b) => { const v = 100 * a / b; return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0; };
  const mmss = t => t == null ? '-' : `${Math.floor(t / 60)}:${String(Math.max(0, Math.floor(t % 60))).padStart(2, '0')}`;
  const mapTitle = m => String(m || '').replace(/_/g, ' ').replace(/^SF(?=[A-Z])/, 'SF ').replace(/([a-z])([A-Z])/g, '$1 $2');
  const countryName = c => { if (!c) return ''; try { return new Intl.DisplayNames([LANG], { type: 'region' }).of(c.toUpperCase()); } catch { return c.toUpperCase(); } };
  const flag = (c, cls = 'flag') => /^[a-z]{2}$/.test(c || '') ? `<img class="${cls}" src="assets/flags/${c}.svg" alt="${esc(c.toUpperCase())}" title="${esc(countryName(c))}" loading="lazy">` : `<span class="${cls} ph" aria-hidden="true"></span>`;
  document.addEventListener('error', e => { const i = e.target; if (i?.tagName === 'IMG' && i.classList.contains('flag')) { const s = document.createElement('span'); s.className = i.className + ' ph'; i.replaceWith(s); } else if (i?.tagName === 'IMG' && i.closest('.thumb,.srv-shot')) i.remove(); }, true);
  const tracker = name => 'https://play.aao285.gg/#/tracker/' + enc(name);

  // Map pictures (assets/maps, same files and keys as the launcher's mapThumbKey)
  const MAP_THUMBS = new Set(['border', 'bridge', 'bridge-crossing', 'bridge-se', 'collapsed-tunnel', 'dusk', 'es2-border', 'es2-bridge', 'esl-dusk', 'fls', 'fls-assault', 'headquarters-raid', 'hq-raid', 'insurgent-camp', 'interdiction', 'jrtc-farm', 'jrtc-farm-raid', 'mountain-ambush', 'mountain-pass', 'mountain-pass-se', 'mout-mckenna', 'pipeline', 'pipeline-sf', 'radio-tower', 'river-basin', 'river-village', 'rummage', 'sf-arctic', 'sf-blizzard', 'sf-courtyard', 'sf-csar', 'sf-dockside', 'sf-extraction', 'sf-floodgate', 'sf-hospital', 'sf-hospital-se', 'sf-oasis', 'sf-old-town', 'sf-pcr', 'sf-pipeline', 'sf-recon', 'sf-refinery', 'sf-sandstorm', 'sf-snake-plain', 'sf-taiga', 'sf-village', 'sf-water-treatment', 'smu-gh-rivervillage', 'smu-gh-sffloodgate', 'smu-gh-sfoldtown', 'smu-gh-sfrefinery', 'steamroller', 'swamp-raid', 'tunnel', 'urban-assault', 'weapons-cache', 'weapons-cache-se', 'woodland-outpost']);
  const slug = m => String(m).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const mapKey = m => { if (!m) return null; for (const k of [slug(mapTitle(m)), slug(m)]) { if (MAP_THUMBS.has(k)) return k; if (MAP_THUMBS.has(k.replace(/-se$/, ''))) return k.replace(/-se$/, ''); } return null; };
  const mapImg = m => { const k = mapKey(m); return k ? `<img src="assets/maps/${k}.jpg" alt="" loading="lazy">` : ''; };
  const thumb = m => `<span class="thumb">${mapImg(m) || `<span class="ph">${esc(mapTitle(m).slice(0, 2).toUpperCase() || '?')}</span>`}</span>`;

  /* ---------------- Icons ---------------- */
  const svg = (d, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    crash: '<path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18v.5"/>',
    graphics: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="m3 15 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    controls: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 13.5h.01"/>',
    network: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    website: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    other: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>',
    bug: '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 11v9M9.5 5.5 11 8M14.5 5.5 13 8M3 13h4M17 13h4M4.5 19l2.8-1.8M19.5 19l-2.8-1.8M4.5 7.5l3 2.5M19.5 7.5l-3 2.5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .8 3.5 2.8 3.5 6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  const refreshIcon = () => `<button class="icon-btn" type="button" data-refresh aria-label="${esc(T('Refresh'))}" title="${esc(T('Refresh'))}">${svg(ICON.refresh)}</button>`;

  /* ---------------- Constants ---------------- */
  const ROLES = { player: 'Player', chat_mod: 'Chat Moderator', moderator: 'Moderator', game_admin: 'Game Admin', head_admin: 'Head Admin', owner: 'Owner' };
  const ROLE_TAG = { chat_mod: 'tag-green', moderator: 'tag-green', game_admin: 'tag-blue', head_admin: 'tag-blue', owner: 'tag-gold' };
  const roleName = r => T(ROLES[r] || r);
  const roleTag = r => r && r !== 'player' ? `<span class="tag ${ROLE_TAG[r] || ''}">${esc(roleName(r))}</span>` : '';
  // Reason codes from ADMIN-PLAN section 3 (sanctions ladder); stored as "Code: details" in the ban reason (English).
  const REASONS = ['Cheating', 'ROE / teamkill', 'Toxicity / harassment', 'Impersonation', 'Ban evasion', 'Spam', 'Other'];
  const DURATIONS = () => [['1', T('1 hour')], ['24', T('24 hours')], ['168', T('7 days')], ['720', T('30 days')], ['', T('Permanent')], ['custom', T('Custom')]];
  const REPORT_CAT = { cheating: 'Cheating', trolling: 'Trolling', griefing: 'Griefing', abuse: 'Offensive chat or name', other: 'Other' };
  const BUG_CATS = { crash: 'Crash or freeze', graphics: 'Graphics', sound: 'Sound', controls: 'Controls', network: 'Network or lag', website: 'Website or launcher', account: 'Account', other: 'Other' };
  const BUG_ST = { new: 'New', confirmed: 'Confirmed', in_progress: 'In progress', fixed: 'Fixed', wont_fix: "Won't fix", duplicate: 'Duplicate' };
  const bugSt = s => `<span class="bug-st st-${esc(s)}">${esc(T(BUG_ST[s] || s))}</span>`;
  const bugCat = c => `<span class="cat">${svg(ICON[c] || ICON.other)}${esc(T(BUG_CATS[c] || c))}</span>`;
  const CLASS_TAG = { official: 'tag-gold', authorized: 'tag-blue', unauthorized: '', modded: 'tag-red' };
  const classTag = s => s.class ? `<span class="tag ${CLASS_TAG[s.class] || ''}" title="${esc(s.tracked ? T('Stats tracked') : T('Stats not tracked'))}">${esc(T(s.classLabel || s.class))}</span>` : '';
  const stateText = st => `<span class="state ${st === 'active' ? 'ok' : st === 'activating' || st === 'reloading' ? 'warn' : st === 'unknown' ? 'faint' : 'bad'}">${esc(T(st || 'unknown'))}</span>`;

  /* ---------------- API ---------------- */
  class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }
  // 2FA may be switched off on the server (AAC_ADMIN_2FA=0): then the code field is hidden and dangerous actions ask
  // for the password again.
  let TWO_FACTOR = true;
  async function api(path, body, { passive = false } = {}) {
    let url = '/api/admin/' + path;
    if (passive) url += (url.includes('?') ? '&' : '?') + 'passive=1';
    const opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AAC-Admin': '1' }, body: JSON.stringify(body) };
    let r;
    try { r = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...opt }); }
    catch { throw new ApiError(T('Cannot reach the server. Check your connection and try again.'), 0); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== 'login') { sessionEnded(); throw new ApiError(T('Your session has ended'), 401); }
    if (!r.ok) throw new ApiError(d.error || T('The server answered {n}', { n: r.status }), r.status);
    return d;
  }
  const fail = x => { if (x && x.status !== 401) toast(x.message, true); };

  /* ---------------- Toasts ---------------- */
  function toast(msg, bad = false, title) {
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status');
    t.innerHTML = `<b>${esc(title || (bad ? T('Not done') : T('Done')))}</b>${esc(msg)}`;
    $('#toasts').appendChild(t);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, bad ? 6500 : 3800);
  }
  async function busy(btn, fn) {
    if (btn) { btn.classList.add('busy'); btn.disabled = true; }
    try { return await fn(); } finally { if (btn) { btn.classList.remove('busy'); btn.disabled = false; } }
  }

  /* ---------------- Modal ---------------- */
  // fields: {name, label, type: text|number|select|textarea|seg|code|password, value, options:[[v,label]], hint, placeholder, required, max}
  let modalOpen = false;
  // Rich-text editor for mails (announcements): a toolbar over a contenteditable area, an HTML source view, the value
  // goes to the server as HTML and is sanitised there (mail.py sanitize_html: p, headings, lists, b/i/u, https links).
  function initRte(r) {
    const area = $('.rte-area', r), src = $('.rte-source', r), out = $('textarea[hidden]', r), linkBox = $('.rte-link', r), linkIn = $('input', linkBox);
    area.innerHTML = out.value || '<p><br></p>'; let savedRange = null;
    const keep = () => { const sel = window.getSelection(); if (sel && sel.rangeCount && area.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange(); };
    const restore = () => { if (!savedRange) return; const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(savedRange); };
    area.addEventListener('keyup', keep); area.addEventListener('mouseup', keep); area.addEventListener('input', () => { out.value = area.innerHTML; });
    area.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    $$('.rte-btn', r).forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    $$('.rte-btn', r).forEach(b => b.onclick = () => {
      const c = b.dataset.cmd;
      if (c === 'source') { const on = src.classList.contains('hidden'); if (on) { src.value = area.innerHTML; } else { area.innerHTML = src.value; out.value = area.innerHTML; } src.classList.toggle('hidden', !on); area.classList.toggle('hidden', on); b.setAttribute('aria-pressed', String(on)); return; }
      if (c === 'link') { keep(); linkBox.classList.remove('hidden'); linkIn.value = 'https://'; linkIn.focus(); return; }
      if (c === 'link-ok') { const u = linkIn.value.trim(); linkBox.classList.add('hidden'); if (!/^https:\/\/\S+$/.test(u)) { toast(T('The link must start with https://')); return; } area.focus(); restore(); document.execCommand('createLink', false, u); out.value = area.innerHTML; return; }
      area.focus(); restore();
      const ex = { bold: ['bold'], italic: ['italic'], underline: ['underline'], h2: ['formatBlock', '<h2>'], h3: ['formatBlock', '<h3>'], p: ['formatBlock', '<p>'], ul: ['insertUnorderedList'], ol: ['insertOrderedList'], quote: ['formatBlock', '<blockquote>'], unlink: ['unlink'], hr: ['insertHorizontalRule'], clear: ['removeFormat'] }[c];
      if (ex) document.execCommand(ex[0], false, ex[1]); out.value = area.innerHTML; keep();
    });
    const lk = $('[data-cmd=link-ok]', r); lk.onclick = () => { const u = linkIn.value.trim(); linkBox.classList.add('hidden'); if (!/^https:\/\/\S+$/.test(u)) { toast(T('The link must start with https://')); return; } area.focus(); restore(); document.execCommand('createLink', false, u); out.value = area.innerHTML; };
    src.addEventListener('input', () => { out.value = src.value; });
  }
  function syncRte(r) { const area = $('.rte-area', r), src = $('.rte-source', r), out = $('textarea[hidden]', r); out.value = src.classList.contains('hidden') ? area.innerHTML : src.value; }
  function modal({ title, body = '', fields = [], confirm = T('Confirm'), danger = false, stepUp = false, cancel = T('Cancel'), size = '', onSubmit, info = false }) {
    return new Promise(resolve => {
      const host = $('#modalHost'), prevFocus = document.activeElement;
      const field = f => {
        const id = 'm_' + f.name, req = f.required ? 'required' : '';
        let ctl;
        if (f.type === 'select') ctl = `<select class="input" id="${id}" name="${f.name}" ${req}>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(f.value ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        else if (f.type === 'textarea') ctl = `<textarea class="input" id="${id}" name="${f.name}" maxlength="${f.max || 500}" placeholder="${esc(f.placeholder || '')}" ${req}>${esc(f.value || '')}</textarea>`;
        else if (f.type === 'seg') ctl = `<div class="seg" role="radiogroup" aria-labelledby="${id}_l" data-seg="${f.name}">${f.options.map(([v, l]) => `<button type="button" role="radio" data-v="${esc(v)}" aria-pressed="${String(v) === String(f.value ?? '')}" aria-checked="${String(v) === String(f.value ?? '')}">${esc(l)}</button>`).join('')}</div><input type="hidden" name="${f.name}" value="${esc(f.value ?? '')}">`;
        else if (f.type === 'html') ctl = `<div class="rte" data-rte="${f.name}"><div class="rte-bar" role="toolbar">${[['bold', '<b>B</b>', T('Bold')], ['italic', '<i>I</i>', T('Italic')], ['underline', '<u>U</u>', T('Underline')], ['h2', 'H2', T('Heading')], ['h3', 'H3', T('Subheading')], ['p', '¶', T('Paragraph')], ['ul', '• —', T('Bullet list')], ['ol', '1.', T('Numbered list')], ['quote', '❝', T('Quote')], ['link', '🔗', T('Link (https)')], ['unlink', '⛓', T('Remove link')], ['hr', '—', T('Line')], ['clear', 'Tx', T('Clear formatting')]].map(([c, l, t]) => `<button type="button" class="rte-btn" data-cmd="${c}" title="${esc(t)}">${l}</button>`).join('')}<span class="grow"></span><button type="button" class="rte-btn rte-src" data-cmd="source" title="${esc(T('Edit the HTML'))}" aria-pressed="false">&lt;/&gt;</button></div><div class="rte-link hidden"><input class="input s" type="url" placeholder="https://"><button type="button" class="btn btn-small btn-primary" data-cmd="link-ok">${esc(T('Insert'))}</button></div><div class="rte-area input" contenteditable="true" spellcheck="true"></div><textarea class="input mono rte-source hidden" rows="12"></textarea><textarea name="${f.name}" id="${id}" hidden>${esc(f.value || '')}</textarea></div>`;
        else if (f.type === 'code') ctl = `<input class="input mono code" id="${id}" name="${f.name}" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" ${req}>`;
        else ctl = `<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null && f.type === 'number' ? `max="${f.max}"` : f.max ? `maxlength="${f.max}"` : ''} ${req} ${f.step ? `step="${f.step}"` : ''} ${f.type === 'password' ? 'autocomplete="current-password"' : 'autocomplete="off"'}>`;
        return `<div class="field ${f.stepUp ? 'step-up' : ''}" data-field="${f.name}" ${f.hidden ? 'hidden' : ''}><${f.type === 'seg' ? 'span' : 'label'} class="label" id="${id}_l" ${f.type === 'seg' ? '' : `for="${id}"`}>${f.stepUp ? svg(ICON.lock) : ''}${esc(f.label)}</${f.type === 'seg' ? 'span' : 'label'}>${ctl}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
      };
      if (stepUp) fields = [...fields, TWO_FACTOR ? { name: 'code', label: T('2FA code'), type: 'code', hint: T('This action needs a fresh 6-digit code from your authenticator app.'), required: true, stepUp: true } : { name: 'code', label: T('Your admin password'), type: 'password', hint: T('This action needs your admin password again.'), required: true, stepUp: true }];
      host.innerHTML = `<div class="overlay"><form class="window modal ${size}" role="dialog" aria-modal="true" aria-labelledby="mTitle" novalidate>
        <div class="modal-head"><h2 id="mTitle">${esc(title)}</h2></div>${body ? `<div class="body">${body}</div>` : ''}
        <div class="alert hidden" data-err role="alert"><span class="t">${esc(T('Not done'))}</span><span class="d"></span></div>
        ${fields.map(field).join('')}
        <div class="foot">${info ? '' : `<button type="button" class="btn btn-outline" data-cancel>${esc(cancel)}</button>`}<button type="submit" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}">${esc(confirm)}</button></div></form></div>`;
      $$('.rte', host).forEach(initRte);
      modalOpen = true;
      const form = $('form', host), err = $('[data-err]', host);
      for (const seg of $$('[data-seg]', form)) seg.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        for (const x of $$('button', seg)) { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); }
        form.elements[seg.dataset.seg].value = b.dataset.v;
        form.dispatchEvent(new CustomEvent('segchange', { detail: { name: seg.dataset.seg, value: b.dataset.v } }));
      });
      const close = v => { host.innerHTML = ''; modalOpen = false; removeEventListener('keydown', onKey, true); prevFocus?.focus?.(); resolve(v); };
      const onKey = e => {
        if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(null); }
        else if (e.key === 'Tab') { // keep the focus inside the dialog
          const f = $$('button:not([disabled]),input:not([type=hidden]),select,textarea,a[href]', form).filter(x => x.offsetParent);
          if (!f.length) return; const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      };
      addEventListener('keydown', onKey, true);
      $('[data-cancel]', host)?.addEventListener('click', () => close(null));
      $('.overlay', host).addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) close(null); });
      form.addEventListener('submit', async e => {
        e.preventDefault(); err.classList.add('hidden');
        $$('.rte', form).forEach(r => syncRte(r));
        const values = Object.fromEntries(new FormData(form).entries());
        if (values.code && TWO_FACTOR) values.code = values.code.replace(/\s/g, '');
        const missing = fields.find(f => f.required && !f.hidden && !$(`[data-field="${f.name}"]`, form).hidden && !String(values[f.name] || '').trim());
        if (missing) { err.classList.remove('hidden'); $('.d', err).textContent = T('{f} is required.', { f: missing.label }); form.elements[missing.name]?.focus?.(); return; }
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
    title, body: `${body}<div class="secret" data-c="mt"><span>${esc(secret)}</span><button type="button" class="btn btn-small" data-copy>${esc(T('Copy'))}</button></div>`,
    confirm: T('Done'), info: true
  }).then(() => { });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    navigator.clipboard?.writeText(b.previousElementSibling.textContent).then(() => { b.textContent = T('Copied'); });
  });
  // Meter widths are set through CSSOM: the console's CSP (style-src 'self') blocks inline style attributes.
  new MutationObserver(() => { for (const el of $$('[data-w]:not([data-wd])')) { el.style.width = el.dataset.w + '%'; el.dataset.wd = '1'; } }).observe(document.body, { childList: true, subtree: true });

  /* ---------------- Pickers (launcher server-browser drop-downs) ---------------- */
  // pick({id, label, value, options:[{v, t, flag, icon, n}], small, right}) -> HTML; the .pick element fires a bubbling
  // 'pick' event {id, value}. Keyboard: Enter/Space/ArrowDown opens, arrows move, Enter picks, Escape closes.
  function pick({ id, label = '', value = '', options, small = true, right = false, aria }) {
    const cur = options.find(o => String(o.v) === String(value)) || options[0];
    const deco = o => o.flag !== undefined ? flag(o.flag, 'flag s') : o.icon ? svg(ICON[o.icon] || ICON.other) : '';
    return `<div class="pick ${small ? 's' : ''}" data-pick="${esc(id)}" data-value="${esc(cur?.v ?? '')}">
      <button type="button" class="input pick-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(aria || label)}">${label ? `<span class="pk-l">${esc(label)}</span>` : ''}${cur ? deco(cur) : ''}<span class="pk-t">${esc(cur?.t ?? '')}</span><span class="pk-caret"></span></button>
      <div class="pick-pop hidden ${right ? 'right' : ''}" role="listbox" tabindex="-1">${options.map(o => `<button type="button" class="pk-opt" role="option" data-v="${esc(o.v)}" aria-selected="${o === cur}">${deco(o)}<span>${esc(o.t)}</span>${o.n != null ? `<span class="pk-n">${esc(o.n)}</span>` : ''}</button>`).join('')}</div></div>`;
  }
  const closePicks = except => { for (const p of $$('.pick')) if (p !== except) { $('.pick-pop', p)?.classList.add('hidden'); $('.pick-btn', p)?.setAttribute('aria-expanded', 'false'); } };
  const openPick = (p, focusSel = true) => { closePicks(p); $('.pick-pop', p).classList.remove('hidden'); $('.pick-btn', p).setAttribute('aria-expanded', 'true'); if (focusSel) ($('.pk-opt[aria-selected="true"]', p) || $('.pk-opt', p))?.focus(); };
  const choosePick = (p, b) => {
    p.dataset.value = b.dataset.v; for (const x of $$('.pk-opt', p)) x.setAttribute('aria-selected', String(x === b));
    const btn = $('.pick-btn', p); btn.querySelector('.pk-t').textContent = b.querySelector('span:not(.pk-n)')?.textContent || b.textContent;
    const old = btn.querySelector('.flag,svg.ico'), neu = b.querySelector('.flag,svg.ico'); if (old) old.replaceWith(neu ? neu.cloneNode(true) : document.createTextNode('')); else if (neu) btn.querySelector('.pk-t').before(neu.cloneNode(true));
    closePicks(); btn.focus(); p.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: { id: p.dataset.pick, value: b.dataset.v } }));
  };
  document.addEventListener('click', e => {
    const opt = e.target.closest('.pk-opt'); if (opt) return choosePick(opt.closest('.pick'), opt);
    const btn = e.target.closest('.pick-btn');
    if (btn) { const p = btn.closest('.pick'); return btn.getAttribute('aria-expanded') === 'true' ? closePicks() : openPick(p, e.detail === 0); }
    if (!e.target.closest('.pick')) closePicks();
  });
  document.addEventListener('keydown', e => {
    const p = e.target.closest?.('.pick'); if (!p) return;
    const opts = $$('.pk-opt', p), i = opts.indexOf(document.activeElement);
    if (e.target.classList.contains('pick-btn') && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openPick(p); return; }
    if (i < 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); opts[(i + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length].focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); opts[e.key === 'Home' ? 0 : opts.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePicks(); $('.pick-btn', p).focus(); }
    else if (e.key === 'Tab') closePicks();
  }, true);

  /* ---------------- Shell, routing, refresh ---------------- */
  let me = null, refreshTimer = null, watchTimer = null, routeGen = 0, lastView = null, counts = {};
  function page(eyebrow, title, { lead = '', tools = '' } = {}) {
    $('#pageEyebrow').textContent = eyebrow; $('#pageTitle').textContent = title; $('#pageLead').textContent = lead; $('#pageTools').innerHTML = tools; $('#pageUpdated').textContent = '';
    document.title = `${title} · AAO285 Admin`;
  }
  const stamp = () => { $('#pageUpdated').textContent = T('Updated {t}', { t: fmtTime(now()) }); };
  const skeleton = (n = 6) => `<div class="panel"><div class="skeleton">${'<i></i>'.repeat(n)}</div></div>`;
  const empty = (title, text = '', icon = 'inbox', s = false) => `<div class="empty-state ${s ? 's' : ''}">${svg(ICON[icon] || ICON.inbox)}<div><b>${esc(title)}</b>${text}</div></div>`;
  function every(ms, fn) {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(() => { if (document.visibilityState === 'visible' && !modalOpen) fn().catch(() => { }); }, ms);
  }
  const ALIASES = { reports: 'players/reports', sanctions: 'players/sanctions', tracker: 'players/tracker', security: 'settings' };
  function parseHash() {
    const [path, qs] = location.hash.slice(1).split('?');
    let [v, sub] = (path || 'dashboard').split('/');
    if (ALIASES[v]) [v, sub] = ALIASES[v].split('/');
    return { name: VIEWS[v] ? v : 'dashboard', sub: sub || '', params: new URLSearchParams(qs || '') };
  }
  const params = () => parseHash().params;
  function setParams(p) {
    const h = parseHash(), s = new URLSearchParams(Object.entries(p).filter(([k, v]) => v !== '' && v != null && !(k === 'page' && (+v === 1 || (h.name === 'bugs' && +v === 0))))).toString();
    history.replaceState(null, '', '#' + h.name + (h.sub ? '/' + h.sub : '') + (s ? '?' + s : ''));
  }
  const go = (hash) => { if (location.hash === '#' + hash) route(); else location.hash = hash; };

  async function route() {
    if (!me) return;
    clearInterval(refreshTimer); closePicks(); closeMenu();
    const { name } = parseHash(), gen = ++routeGen;
    for (const a of $$('#nav [data-view]')) { const on = a.dataset.view === name; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
    if (lastView && lastView !== name) fx('hfx-switch', 320);
    lastView = name;
    view.innerHTML = skeleton();
    try { await VIEWS[name](gen); }
    catch (e) {
      if (e.status === 401 || gen !== routeGen) return;
      view.innerHTML = `<div class="alert" role="alert"><span class="t">${esc(T('Could not load this page'))}</span><span class="d">${esc(e.message)}</span></div><div><button class="btn" type="button" id="retry">${esc(T('Try again'))}</button></div>`;
      $('#retry').onclick = route;
    }
    const p = params();
    if (p.get('open')) openPlayer(p.get('open'));
  }
  function fx(cls, ms) { document.body.classList.remove('hfx-switch', 'hfx-intro'); void document.body.offsetWidth; document.body.classList.add(cls); clearTimeout(fx.t); fx.t = setTimeout(() => document.body.classList.remove(cls), ms); }
  addEventListener('hashchange', () => { closeDrawer(false); route(); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-refresh]')) { const b = e.target.closest('[data-refresh]'); b.classList.add('spin'); setTimeout(() => b.classList.remove('spin'), 700); route(); }
    const nav = e.target.closest('#nav [data-view]'); if (nav) go(nav.dataset.view);
    const g = e.target.closest('[data-go]'); if (g) { closeMenu(); go(g.dataset.go); }
    const p = e.target.closest('[data-player]');
    if (p && !e.target.closest('button:not([data-player]),a:not([data-player])')) { e.preventDefault(); openPlayer(p.dataset.player); }
  });
  // Rows that open something: Enter or Space on the focused row.
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('tr[data-player],tr[data-open-clan],tr[data-open]')) { e.preventDefault(); e.target.click(); }
  });

  // Top bar: player search, language, account menu
  $('#topSearch').addEventListener('submit', e => { e.preventDefault(); const q = $('#topSearchInput').value.trim(); if (!q) return; $('#topSearchInput').blur(); go('players?q=' + enc(q) + '&exact=1'); });
  const menu = $('#userMenu');
  function closeMenu() { menu.classList.add('hidden'); $('#userButton').setAttribute('aria-expanded', 'false'); $('#langMenu').classList.add('hidden'); $('#langCurrent').setAttribute('aria-expanded', 'false'); }
  $('#userButton').addEventListener('click', e => { e.stopPropagation(); const open = menu.classList.contains('hidden'); closeMenu(); if (open) { menu.classList.remove('hidden'); $('#userButton').setAttribute('aria-expanded', 'true'); $('.menu-item', menu).focus(); } });
  $('#langCurrent').addEventListener('click', e => { e.stopPropagation(); const m = $('#langMenu'), open = m.classList.contains('hidden'); closeMenu(); if (open) { m.classList.remove('hidden'); $('#langCurrent').setAttribute('aria-expanded', 'true'); $(`[data-lang="${LANG}"]`, m).focus(); } });
  $('#langMenu').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
  document.addEventListener('click', e => { if (!e.target.closest('#userMenu,#userButton,#language')) closeMenu(); });
  for (const m of [menu, $('#langMenu')]) m.addEventListener('keydown', e => {
    const items = $$('.menu-item,[data-lang]', m), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); }
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); (m === menu ? $('#userButton') : $('#langCurrent')).focus(); }
  });
  async function loadLang() {
    if (LANG === 'pl' && !Object.keys(PL).length) { try { PL = await (await fetch('strings-pl.json', { cache: 'no-cache' })).json(); } catch { PL = {}; } }
  }
  function applyStatic() {
    document.documentElement.lang = LANG;
    for (const el of $$('[data-t]')) { if (!el.dataset.tEn) el.dataset.tEn = el.dataset.t; el.textContent = T(el.dataset.tEn); }
    for (const [attr, key] of [['placeholder', 'tPh'], ['aria-label', 'tAria'], ['title', 'tTitle']]) for (const el of $$(`[data-${key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`)) el.setAttribute(attr, T(el.dataset[key]));
    for (const b of $$('#langMenu [data-lang]')) b.setAttribute('aria-checked', String(b.dataset.lang === LANG));
    const cur = $(`#langMenu [data-lang="${LANG}"]`); $('#langFlag').innerHTML = cur.querySelector('img').outerHTML; $('#langName').textContent = cur.textContent.trim();
  }
  async function setLang(l) {
    LANG = l; localStorage.setItem('aaAdminLang', l); closeMenu(); await loadLang(); applyStatic();
    if (me) { renderMe(); route(); } else applyLoginMode();
  }

  /* ---------------- Sign-in and session ---------------- */
  function applyLoginMode() {
    const f = $('#loginCodeField'); f.hidden = !TWO_FACTOR; $('input', f).required = TWO_FACTOR;
  }
  function showLogin(message, ok = false) {
    me = null; clearInterval(refreshTimer); clearInterval(watchTimer); closeDrawer(); $('#modalHost').innerHTML = ''; modalOpen = false; closeMenu();
    document.body.classList.remove('hub'); document.body.classList.add('out');
    for (const id of ['#hubNav', '#pageView']) $(id).classList.add('hidden');
    $('#login').classList.remove('hidden'); document.title = T('Sign in') + ' · AAO285 Admin';
    const box = $('#loginError');
    if (message) { box.className = 'alert ' + (ok ? 'ok' : 'warn'); $('.t', box).textContent = T('Signed out'); $('#loginErrorText').textContent = message; }
    else box.className = 'alert hidden';
    applyLoginMode();
    const f = $('#loginForm'), saved = localStorage.getItem('aaAdminName');
    if (saved && !f.name.value) f.name.value = saved;
    if (localStorage.getItem('aaAdminRemember') === '0') f.remember.checked = false;
    (f.name.value ? f.password : f.name).focus();
  }
  function sessionEnded() { if (me) showLogin(T('Your session ended. Sign in again to continue.')); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, box = $('#loginError');
    box.className = 'alert hidden';
    for (const i of $$('.input', f)) i.classList.remove('error');
    const missing = [...f.elements].filter(x => x.required && !x.closest('[hidden]') && !x.value.trim());
    if (missing.length) { missing.forEach(x => x.classList.add('error')); missing[0].focus(); return; }
    try {
      const remember = f.remember.checked;
      await busy($('#loginBtn'), () => api('login', { name: f.name.value.trim(), password: f.password.value, code: TWO_FACTOR ? f.code.value.replace(/\s/g, '') : '', remember }));
      localStorage.setItem('aaAdminName', f.name.value.trim()); localStorage.setItem('aaAdminRemember', remember ? '1' : '0');
      f.password.value = ''; f.code.value = ''; start(true);
    } catch (x) {
      box.className = 'alert'; $('.t', box).textContent = T('Sign-in failed'); $('#loginErrorText').textContent = x.message;
      f.code.value = ''; (TWO_FACTOR ? f.code : f.password).classList.add('error'); (x.status === 429 ? f.name : f.password).focus();
    }
  });
  async function signOut() {
    const ok = await confirmAction(T('Sign out'), T('End this console session?'), T('Sign out'), false);
    if (!ok) return;
    try { await api('logout', {}); } catch { }
    showLogin(T('You have been signed out.'), true);
  }
  $('#logout').addEventListener('click', () => { closeMenu(); signOut(); });
  $('#hubSignOut').addEventListener('click', signOut);
  $('#idleStay').addEventListener('click', async () => { try { await api('me'); watch(); } catch { } });

  function renderMe() {
    if (!me) return;
    const letter = me.name[0].toUpperCase();
    $('#whoami').textContent = me.name; $('#meAvatar').textContent = letter; $('#menuAvatar').textContent = letter; $('#menuName').textContent = me.name;
    $('#hfxWho').textContent = T('Admin console') + ' · ' + me.name;
  }
  async function start(intro = false) {
    try { me = await api('me'); } catch { return showLogin(); }
    renderMe();
    $('#login').classList.add('hidden'); document.body.classList.remove('out'); document.body.classList.add('hub');
    for (const id of ['#hubNav', '#pageView']) $(id).classList.remove('hidden');
    $$('.hub-nav .hub-logo,.hub-nav .hub-item,.hub-nav .hub-bottom').forEach((el, i) => el.style.setProperty('--hfx-i', i));
    if (intro) fx('hfx-intro', 1300);
    lastView = null; route(); watch();
    clearInterval(watchTimer); watchTimer = setInterval(watch, 30000);
  }
  // Session watch (passive): idle warning 5 minutes before the server signs us out, menu counters.
  let countsAt = 0;
  async function watch() {
    if (!me) return;
    try {
      const s = await api('me', undefined, { passive: true });
      const left = Math.min(s.idleLeft, s.sessionLeft);
      $('#sessionInfo').textContent = T('until {t}', { t: fmtTime(now() + s.sessionLeft) });
      $('#menuSince').textContent = T('Session ends {t}', { t: fmtTime(now() + s.sessionLeft) });
      const bar = $('#idleBar');
      if (left <= 300) {
        bar.classList.remove('hidden');
        $('#idleText').textContent = s.sessionLeft <= 300 ? T('Your session ends in {n} min. Save your work and sign in again.', { n: Math.max(1, Math.round(s.sessionLeft / 60)) }) : T('No activity for a while: you will be signed out in {n} min.', { n: Math.max(1, Math.round(left / 60)) });
        $('#idleStay').classList.toggle('hidden', s.sessionLeft <= 300);
      } else bar.classList.add('hidden');
      if (Date.now() - countsAt > 60000) { countsAt = Date.now(); navCounts(await api('dashboard', undefined, { passive: true })); }
    } catch { }
  }
  function badge(id, n) { const b = $(id); b.textContent = n || ''; b.classList.toggle('hidden', !n); }
  function navCounts(d) {
    counts = { ...counts, reports: d.reportsOpen, bugsNew: d.bugs?.new || 0, down: d.servers.filter(s => s.state !== 'active').length, ...(d.review != null ? { review: d.review } : {}) };
    badge('#navMail', counts.review || 0); badge('#navPlayers', (d.reportsOpen || 0) + (counts.review || 0)); badge('#navBugs', d.bugs?.new || 0); badge('#navIdeas', d.ideas?.new || 0); badge('#navHonor', d.honorClaims || 0); badge('#navServers', counts.down);
    $('#hubOnline').textContent = num(d.online); $('#hubOnlineBox').classList.toggle('zero', !d.online);
  }

  /* ---------------- Views ---------------- */
  const VIEWS = {};
  const ACTIONS = {
    'login': 'signed in', 'login.failed': 'failed to sign in', 'logout': 'signed out', 'player.vip': 'changed VIP of', 'player.honor': 'set the honor of', 'player.ban': 'banned', 'player.unban': 'lifted the ban of',
    'player.role': 'changed the role of', 'player.rename': 'renamed', 'player.note': 'added a note to', 'player.signout': 'signed out every session of', 'player.password': 'set a temporary password for',
    'player.export': 'exported the data of', 'player.delete': 'deleted the account', 'server.start': 'started server', 'server.stop': 'stopped server', 'server.restart': 'restarted server',
    'server.remove': 'removed server', 'server.create': 'created server', 'report.resolved': 'resolved report', 'report.dismissed': 'dismissed report', 'report.open': 'reopened report',
    'player.mute': 'muted', 'player.unmute': 'unmuted', 'player.dev': 'changed the DEV mark of', 'player.owner': 'made owner (AAC_OWNER)', 'chat.hide': 'hid chat message', 'chat.unhide': 'unhid chat message',
    'chat.delete': 'deleted chat message', 'chat.announce': 'posted an announcement', 'donation.record': 'recorded a donation from', 'security.revoke': 'revoked console session',
    'bug.update': 'updated bug report', 'bug.comment': 'commented on bug report', 'clan.rename': 'renamed clan', 'clan.disband': 'disbanded clan', 'server.say': 'sent a message to server',
    'server.kick': 'kicked a player on', 'server.ban': 'banned a player on', 'server.unban': 'lifted a server ban on', 'server.map': 'changed the map of', 'server.restartmap': 'restarted the map of',
    'server.timelimit': 'changed the round time of', 'server.rounds': 'changed the rounds of', 'server.settings': 'saved the settings of', 'server.adminpassword': 'viewed the admin password of', 'server.authorize': 'authorized server'
  };
  const actionLabel = a => T(ACTIONS[a] || a);
  // Staff actions from play.aao285.gg are in the same log with via=play and the staff member's player name.
  const whoLabel = r => `${esc(r.who)}${r.via === 'play' ? ` <span class="tag tag-green" title="${esc(T('Staff action from play.aao285.gg'))}">play</span>` : ''}`;
  const devTag = u => u.dev ? '<span class="tag tag-red">ADMIN</span>' : '';
  const actionTag = a => {
    const cls = /ban$|delete|failed|remove|stop|password|disband/.test(a) && a !== 'player.unban' ? 'tag-red' : a.startsWith('server') ? 'tag-gold' : a.startsWith('report') || a.startsWith('bug') ? 'tag-blue' : a.startsWith('chat') || a.startsWith('donation') ? 'tag-green' : a.startsWith('clan') ? 'tag-violet' : '';
    return `<span class="tag ${cls}">${esc(a)}</span>`;
  };
  const targetLink = r => r.target && /^player\./.test(r.action) && r.action !== 'player.delete' ? `<button class="pname" data-player="${esc(r.target)}"><span>${esc(r.target)}</span></button>`
    : r.target && /^bug\./.test(r.action) ? `<a class="pname" href="#bugs?id=${esc(r.target)}&status=all"><span>#${esc(r.target)}</span></a>`
    : r.target && /^clan\./.test(r.action) && r.action !== 'clan.disband' ? `<a class="clan-tag" href="#clans?tag=${enc(r.target)}">[${esc(r.target)}]</a>` : esc(r.target || '');
  const detailText = d => typeof d === 'object' ? Object.entries(d).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `<span class="faint">${esc(k)}</span> ${esc(typeof v === 'object' ? JSON.stringify(v) : v)}`).join(' · ') : esc(d);

  /* Dashboard */
  VIEWS.dashboard = async gen => {
    page(T('AAO285 admin console'), T('Dashboard'), { lead: T('Live overview of the servers, players, reports and console activity. Every card opens its section.'), tools: refreshIcon() });
    const load = async passive => {
      const [d, au, bugs, reps] = await Promise.all([api('dashboard', undefined, { passive }), api('audit?page=1', undefined, { passive }).catch(() => null),
        api('bugs?status=open', undefined, { passive }).catch(() => null), api('reports?status=open', undefined, { passive }).catch(() => null)]);
      const lives = await Promise.all(d.servers.map(s => s.control && s.state === 'active' ? api(`server/${s.id}/live`, undefined, { passive: true }).catch(() => null) : null));
      if (gen !== routeGen) return;
      navCounts(d); renderDashboard(d, au, bugs, reps, lives); stamp();
    };
    await load(false); every(15000, () => load(true));
  };
  function renderDashboard(d, au, bugs, reps, lives) {
    const s = d.system || {}, up = d.servers.filter(x => x.state === 'active').length, memUsed = s.memTotal ? s.memTotal - s.memAvailable : null, load = (s.load || [])[0];
    const onServers = d.servers.reduce((a, x) => a + (x.players || 0), 0);
    const alerts = d.alerts.length ? d.alerts.map(a => `<div class="alert-row ${a.level === 'warn' ? 'warn' : ''}"><span class="state">${esc(a.level === 'warn' ? T('Warning') : T('Alert'))}</span><span>${esc(T(a.text))}</span></div>`).join('')
      : `<div class="alert-row ok"><span class="state">${esc(T('All clear'))}</span><span>${esc(T('Game servers are up, disk and memory have room, no spike in failed sign-ins.'))}</span></div>`;
    const fig = (label, v, sub, cls, href, dot) => `<a class="fig" href="${href}"><span class="label">${dot ? `<span class="dot ${dot}"></span>` : ''}${esc(label)}</span><span class="v ${cls || ''}">${v}</span><span class="s">${esc(sub)}</span></a>`;
    const b = d.bugs || { new: 0, open: 0, today: 0 };
    const srvRows = d.servers.length ? `<div class="srow-head"><span></span><span class="label">${esc(T('Server'))}</span><span class="label">${esc(T('Players'))}</span><span class="label r">${esc(T('Round'))}</span><span class="label r">${esc(T('State'))}</span></div><div class="srows">${d.servers.map((x, i) => {
      const L = lives[i], round = L && L.remainingTime != null ? mmss(L.remainingTime) : '-', max = x.maxPlayers || L?.maxPlayers;
      return `<a class="srow" href="#servers?control=${esc(x.id)}" title="${esc(T('Open server control'))}">${thumb(x.map)}<span class="mw0"><span class="sname"><span>${esc(x.name || x.id)}</span>${classTag(x)}</span><span class="smap">${esc(mapTitle(x.map) || '-')} · <span class="mono">${esc(x.id)}</span></span></span>
        <span class="fill"><span class="mono">${num(x.players)}${max ? ' / ' + max : ''}</span><span class="meter ${max && x.players >= max ? 'full' : ''}"><span data-w="${max ? pct(x.players, max) : 0}"></span></span></span>
        <span class="mono r" title="${esc(T('Time left in the round'))}">${round}</span><span class="r">${stateText(x.state)}</span></a>`; }).join('')}</div>`
      : empty(T('No game servers yet'), esc(T('Create one on the Servers page.')), 'server');
    const bugRows = bugs && bugs.rows.length ? `<div class="list">${bugs.rows.slice(0, 4).map(r => `<a class="li" href="#bugs?id=${r.id}"><div class="top"><span class="strong">${esc(r.title)}</span>${bugSt(r.status)}</div><span class="hint">${bugCat(r.category)} · ${esc(r.reporter || T('Guest'))} · ${esc(ago(r.at))}</span></a>`).join('')}</div>`
      : empty(T('No open bug reports'), '', 'bug', true);
    const repRows = reps && reps.rows.length ? `<div class="list">${reps.rows.slice(0, 4).map(r => `<a class="li" href="#players/reports"><div class="top"><span><span class="strong">${esc(r.target)}</span> <span class="hint">${esc(T(REPORT_CAT[r.category] || r.category))}</span></span><span class="mono">${esc(ago(r.at))}</span></div><span class="hint">${esc(T('by {name}', { name: r.reporter }))}${r.details ? ' · ' + esc(r.details.slice(0, 80)) : ''}</span></a>`).join('')}</div>`
      : empty(T('Queue is empty'), '', 'shield', true);
    view.innerHTML = `
      <section class="alerts" aria-label="${esc(T('Alerts'))}">${alerts}</section>
      <section class="figures" aria-label="${esc(T('Key numbers'))}">
        ${fig(T('Players online'), num(d.online), T('{n} in game', { n: num(d.onlineGame) }), d.online ? 'ok' : '', '#players?filter=online', d.online ? 'on' : '')}
        ${fig(T('Game servers'), `${up}<small> / ${d.servers.length}</small>`, T('{n} players on servers', { n: num(onServers) }), up < d.servers.length ? 'bad' : '', '#servers', up < d.servers.length ? 'off' : up ? 'on' : '')}
        ${fig(T('New bug reports'), num(b.new), T('{n} open · {m} in 24 h', { n: num(b.open), m: num(b.today) }), b.new ? 'warn' : '', '#bugs?status=new', b.new ? 'mid' : '')}
        ${fig(T('Player reports'), num(d.reportsOpen), T('{n} received in 24 h', { n: num(d.reportsToday) }), d.reportsOpen ? 'warn' : '', '#players/reports', d.reportsOpen ? 'mid' : '')}
        ${fig(T('Active bans'), num(d.banned), T('{n} sanctions in 24 h', { n: num(d.sanctionsToday) }), '', '#players/sanctions')}
        ${fig(T('Accounts'), num(d.accounts), T('+{n} in 24 h · {v} VIP', { n: num(d.newToday), v: num(d.vip) }), '', '#players')}
      </section>
      <div class="grid12">
        <section class="panel span8 m12"><div class="panel-head"><h2>${esc(T('Game servers'))}<span class="hint">${esc(T('{n} of {m} running', { n: up, m: d.servers.length }))}</span></h2><a class="more" href="#servers">${esc(T('Manage servers'))}</a></div>${srvRows}</section>
        <section class="panel span4 m12"><div class="panel-head"><h2>${esc(T('Bug reports'))}</h2><a class="more" href="#bugs">${esc(T('Open inbox'))}</a></div>
          <div class="mini-bugs"><a class="tile" href="#bugs?status=new"><span class="label">${esc(T('New'))}</span><span class="v warn">${num(b.new)}</span></a><a class="tile" href="#bugs"><span class="label">${esc(T('Open'))}</span><span class="v">${num(b.open)}</span></a><div class="tile"><span class="label">${esc(T('24 h'))}</span><span class="v">${num(b.today)}</span></div></div>${bugRows}</section>
        <section class="panel span4 m6"><div class="panel-head"><h2>${esc(T('Player reports'))}<span class="hint">${esc(T('{n} open', { n: num(d.reportsOpen) }))}</span></h2><a class="more" href="#players/reports">${esc(T('Review'))}</a></div>${repRows}</section>
        <section class="panel span4 m6"><div class="panel-head"><h2>${esc(T('Recent activity'))}</h2><a class="more" href="#audit">${esc(T('Audit log'))}</a></div>
          ${au && au.rows.length ? `<div class="feed">${au.rows.slice(0, 7).map(r => `<div class="feed-item"><span class="when" title="${esc(fmtDate(r.at))}">${esc(ago(r.at))}</span><span class="what"><span class="strong">${whoLabel(r)}</span> ${esc(actionLabel(r.action))}${r.target ? ' <span class="strong">' + esc(r.target) + '</span>' : ''}</span></div>`).join('')}</div>` : empty(T('Nothing yet'), esc(T('Console actions will show up here.')), 'inbox', true)}</section>
        <section class="panel span4 m12"><div class="panel-head"><h2>${esc(T('Sign-ins and sign-ups'))}</h2><a class="more" href="#players">${esc(T('All players'))}</a></div>
          <span class="label">${esc(T('New accounts'))}</span>
          <div class="list">${d.recentAccounts.slice(0, 4).map(u => `<button class="li" type="button" data-player="${esc(u.username)}"><div class="top"><span class="who-cell">${flag(u.country, 'flag s')}<span class="strong">${esc(u.username)}</span>${roleTag(u.role)}</span><span class="mono">${esc(ago(u.created))}</span></div></button>`).join('') || empty(T('No accounts yet'), '', 'users', true)}</div>
          <span class="label">${esc(T('Console sign-ins'))}</span>
          <div class="list">${(d.recentLogins || []).slice(0, 3).map(r => `<div class="li"><div class="top"><span><span class="strong">${esc(r.who)}</span> <span class="${r.action === 'login' ? 'ok' : 'bad'}">${esc(r.action === 'login' ? T('Signed in') : T('Failed'))}</span></span><span class="mono">${esc(ago(r.at))}</span></div></div>`).join('') || empty(T('No sign-ins recorded'), '', 'lock', true)}</div></section>
        <section class="panel span12"><div class="panel-head"><h2>${esc(T('Machine and services'))}<span class="hint">${s.uptime ? esc(T('Up {t}', { t: span(s.uptime) })) : ''}</span></h2><a class="more" href="#players/tracker">${esc(T('Stats tracker'))}</a></div>
          <div class="machine">
            <div class="tile"><div class="row"><span class="label">${esc(T('CPU load'))}</span><span class="mono">${load != null ? load.toFixed(2) : '-'}</span></div><span class="meter ${load > s.cpus ? 'red' : 'blue'}"><span data-w="${pct(load, s.cpus)}"></span></span><span class="hint">${s.load?.length ? `1/5/15 min: ${s.load.map(x => x.toFixed(2)).join(' / ')}` : esc(T('Not available on this machine'))} · ${esc(T('{n} cores', { n: s.cpus || '-' }))}</span></div>
            <div class="tile"><div class="row"><span class="label">${esc(T('Memory'))}</span><span class="mono">${memUsed != null ? gb(memUsed) : '-'}</span></div><span class="meter blue"><span data-w="${pct(memUsed, s.memTotal)}"></span></span><span class="hint">${s.memTotal ? esc(T('{a} free of {b}', { a: gb(s.memAvailable), b: gb(s.memTotal) })) : esc(T('Not available on this machine'))}</span></div>
            <div class="tile"><div class="row"><span class="label">${esc(T('Disk'))}</span><span class="mono">${gb(s.diskTotal - s.diskFree)}</span></div><span class="meter ${s.diskFree / s.diskTotal < .1 ? 'red' : 'blue'}"><span data-w="${pct(s.diskTotal - s.diskFree, s.diskTotal)}"></span></span><span class="hint">${esc(T('{a} free of {b}', { a: gb(s.diskFree), b: gb(s.diskTotal) }))}</span></div>
          </div>
          <div class="cols cols-2"><div class="svc">${d.services.map(x => `<span class="mono">${esc(x.unit)}</span>${stateText(x.state)}`).join('')}</div>
            <div class="tiles"><div class="tile"><span class="label">${esc(T('Tracked players'))}</span><span class="v">${num(d.tracker.players)}</span></div><div class="tile"><span class="label">${esc(T('Last tracker report'))}</span><span class="v">${esc(ago(d.tracker.lastAt))}</span></div><div class="tile"><span class="label">${esc(T('Ranked from'))}</span><span class="v">${esc(T('{n} players', { n: d.tracker.minPlayers ?? '-' }))}</span></div></div></div>
        </section>
      </div>`;
  }

  /* Players (accounts, player reports, sanctions, tracker) */
  const PLAYER_TABS = () => [['', T('Accounts')], ['reports', T('Player reports'), counts.reports], ['sanctions', T('Sanctions')], ['review', T('Approvals'), counts.review], ['pac', 'PAC'], ['paclookup', 'PAC Lookup'], ['tracker', T('Tracker')]];
  const ptabs = (tabs, cur, base) => `<div class="ptabs" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${k === cur}" data-href="${base}${k ? '/' + k : ''}">${esc(l)}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
  document.addEventListener('click', e => { const b = e.target.closest('.ptabs [data-href]'); if (b) go(b.dataset.href); });
  VIEWS.players = async gen => {
    const { sub } = parseHash();
    const tools = ptabs(PLAYER_TABS(), sub, 'players');
    if (sub === 'reports') return playerReports(gen, tools);
    if (sub === 'sanctions') return sanctions(gen, tools);
    if (sub === 'pac') return pacView(gen, tools);
    if (sub === 'paclookup') return pacLookupView(gen, tools);
    if (sub === 'review') return mailReview(gen, tools);
    if (sub === 'tracker') return trackerView(gen, tools);
    const p = params(); let q = p.get('q') || '', filter = p.get('filter') || '', pg = +p.get('page') || 1; const exact = p.get('exact');
    page(T('Community'), T('Players'), { lead: T('Every launcher account. Open a player for the card: sanctions, reports, bug reports, clan, notes and account tools.'), tools });
    const FILTERS = [['', T('All')], ['online', T('Online')], ['vip', 'VIP'], ['staff', T('Staff')], ['banned', T('Banned')]];
    view.innerHTML = `<section class="panel">
      <div class="filters"><label class="search">${svg(ICON.search)}<input class="input s" id="pq" type="search" placeholder="${esc(T('Search by player name or e-mail'))}" value="${esc(q)}" aria-label="${esc(T('Search players'))}"></label>
        <div class="seg s" role="group" aria-label="${esc(T('Filter'))}" id="pf">${FILTERS.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === filter}">${esc(l)}</button>`).join('')}</div>
        <span class="hint" data-c="ml-auto" id="ptotal"></span>${refreshIcon()}</div>
      <div id="plist"><div class="skeleton">${'<i></i>'.repeat(8)}</div></div>
      <div class="panel-foot" id="pfoot"></div></section>`;
    const load = async (first = false) => {
      setParams({ q, filter, page: pg });
      const d = await api(`players?q=${enc(q)}&filter=${filter}&page=${pg}`);
      if (gen !== routeGen) return;
      $('#ptotal').textContent = plural(d.total, 'account');
      $('#plist').innerHTML = d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Clan'))}</th><th>${esc(T('Role'))}</th><th>${esc(T('Status'))}</th><th>VIP</th><th>${esc(T('Sign-in'))}</th><th>${esc(T('Joined'))}</th><th>${esc(T('Last seen'))}</th></tr></thead><tbody>
        ${d.rows.map(u => `<tr class="click" data-player="${esc(u.username)}" tabindex="0"><td><span class="who-cell">${flag(u.country)}<span class="wc"><span class="pname"><span>${esc(u.username)}</span></span><span class="sub-line mono">AAC-${String(u.serviceNo || 0).padStart(6, '0')}</span></span></span></td>
          <td>${u.clan ? `<a class="clan-tag" href="#clans?tag=${enc(u.clan)}">[${esc(u.clan)}]</a>` : '<span class="faint">-</span>'}</td><td>${devTag(u)}${roleTag(u.role) || `<span class="faint">${esc(T('Player'))}</span>`}</td>
          <td>${u.ban ? `<span class="tag tag-red">${esc(T('Banned'))}</span>` : u.mute ? `<span class="tag tag-gold">${esc(T('Muted'))}</span>` : u.online ? `<span class="ok">${esc(T('Online'))}</span>` : `<span class="faint">${esc(T('Offline'))}</span>`}</td>
          <td>${u.vip ? `<span class="tag tag-gold">VIP</span><span class="sub-line">${esc(T('until {d}', { d: fmtDay(u.vipUntil) }))}</span>` : '<span class="faint">-</span>'}</td>
          <td>${u.providers.length ? u.providers.map(x => `<span class="tag">${esc(x)}</span>`).join(' ') : `<span class="faint">${esc(T('Password'))}</span>`}</td>
          <td class="nowrap">${fmtDay(u.created)}</td><td class="nowrap">${u.online ? `<span class="ok">${esc(T('now'))}</span>` : esc(ago(u.lastSeen))}</td></tr>`).join('')}</tbody></table></div>`
        : empty(q || filter ? T('No players match') : T('No accounts yet'), esc(q || filter ? T('Try another name, or clear the filter.') : T('Accounts appear here when players register in the launcher.')), 'users');
      $('#pfoot').innerHTML = d.pages > 1 ? `<span class="hint">${esc(T('Page {p} of {n}', { p: d.page, n: d.pages }))}</span><div class="pager"><button class="btn btn-small btn-outline" data-pg="-1" ${d.page <= 1 ? 'disabled' : ''}>${esc(T('Previous'))}</button><button class="btn btn-small btn-outline" data-pg="1" ${d.page >= d.pages ? 'disabled' : ''}>${esc(T('Next'))}</button></div>` : '';
      stamp();
      if (first && exact && q) { const hit = d.rows.find(u => u.username.toLowerCase() === q.toLowerCase()) || (d.rows.length === 1 ? d.rows[0] : null); if (hit) openPlayer(hit.username); }
    };
    let t;
    $('#pq').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); pg = 1; load().catch(fail); }, 250); });
    $('#pf').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.v; pg = 1; for (const x of $$('#pf button')) x.setAttribute('aria-pressed', String(x === b)); load().catch(fail); });
    $('#pfoot').addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (!b) return; pg += +b.dataset.pg; load().catch(fail); });
    await load(true);
    VIEWS.players.reload = load;
  };
  addEventListener('keydown', e => {
    const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
    if (e.key === '/' && !typing && me && !modalOpen) { e.preventDefault(); ($('#pq') || $('#bq') || $('#cq') || $('#aq') || $('#tq') || $('#chatFilter') || $('#topSearchInput')).focus(); }
    if (e.key === 'Escape' && !modalOpen) { if (!menu.classList.contains('hidden') || !$('#langMenu').classList.contains('hidden')) closeMenu(); else if ($('#drawerHost').innerHTML) closeAnyDrawer(); }
  });

  /* Player card (drawer) */
  let drawerName = null, drawerTab = 'overview', closeAnyDrawer = () => closeDrawer();
  function closeDrawer(strip = true) { const had = $('#drawerHost').innerHTML; $('#drawerHost').innerHTML = ''; drawerName = null; clearInterval(srvTimer); srvTimer = null; srvId = null; if (strip && had && params().get('open')) { const p = params(); p.delete('open'); setParams(Object.fromEntries(p)); } }
  async function openPlayer(name, tab) {
    const same = drawerName === name && $('#drawerHost').innerHTML;
    if (!same) closeDrawer();
    drawerName = name; drawerTab = tab || (same ? drawerTab : 'overview'); closeAnyDrawer = closeDrawer;
    const host = $('#drawerHost');
    if (!host.innerHTML) host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(T('Player'))} ${esc(name)}"><div class="drawer-body"><div class="skeleton">${'<i></i>'.repeat(7)}</div></div></aside>`;
    $('[data-close]', host).onclick = closeDrawer;
    let u;
    try { u = await api('player/' + enc(name)); }
    catch (e) { if (e.status !== 401) { closeDrawer(); toast(e.message, true, T('Could not open player')); } return; }
    if (drawerName !== name) return;
    renderDrawer(u);
  }
  function refreshAfterChange(newName) {
    if (newName === null) closeDrawer(); else openPlayer(newName || drawerName);
    const { name, sub } = parseHash();
    if (name === 'players' && !sub && VIEWS.players.reload) VIEWS.players.reload().catch(() => { });
    else if (['staff', 'players'].includes(name)) route();
  }
  function renderDrawer(u) {
    const host = $('#drawerHost'), name = u.username, st = u.stats || {};
    const bugsOpen = (u.bugs || []).filter(b => ['new', 'confirmed', 'in_progress'].includes(b.status)).length;
    const TABS = [['overview', T('Overview')], ['sanctions', T('Sanctions')], ['reports', T('Reports') + (u.reportsAgainst.length ? ' ' + u.reportsAgainst.length : '')], ['bugs', T('Bug reports') + (u.bugs?.length ? ' ' + u.bugs.length : '')], ['history', T('History')], ['notes', T('Notes') + (u.notes.length ? ' ' + u.notes.length : '')], ['account', T('Account')]];
    const openReports = u.reportsAgainst.filter(r => (r.status || 'open') === 'open').length;
    const banBox = u.ban ? `<div class="alert"><span class="t">${esc(u.ban.until ? T('Banned until {d}', { d: fmtDate(u.ban.until) }) : T('Banned permanently'))}</span><span class="d">${esc(u.ban.reason || T('No reason given'))} · ${esc(T('by {name}', { name: u.ban.by }))} · ${esc(fmtDate(u.ban.at))}</span></div>` : '';
    const muteBox = u.mute ? `<div class="alert warn"><span class="t">${esc(u.mute.until ? T('Muted in chat until {d}', { d: fmtDate(u.mute.until) }) : T('Muted in chat permanently'))}</span><span class="d">${esc(u.mute.reason || T('No reason given'))} · ${esc(T('by {name}', { name: u.mute.by }))} · ${esc(fmtDate(u.mute.at))}</span></div>` : '';
    const sanctionList = (rows, emptyT, emptyD) => rows?.length ? `<div class="list">${rows.slice().reverse().map(b => `<div class="li"><div class="top"><span class="strong">${esc(b.until ? T('Until {d}', { d: fmtDate(b.until) }) : T('Permanent'))}</span><span class="mono">${esc(fmtDate(b.at))}</span></div><span class="body">${esc(b.reason || T('No reason'))} · ${esc(T('by {name}', { name: b.by }))}</span></div>`).join('')}</div>` : empty(emptyT, esc(emptyD), 'shield', true);
    const body = {
      overview: () => `${banBox}${muteBox}
        <div class="quick">${u.ban ? `<button class="btn btn-primary btn-small" data-a="unban">${esc(T('Lift ban'))}</button>` : `<button class="btn btn-danger btn-small" data-a="ban">${esc(T('Ban'))}</button>`}
          ${u.mute ? `<button class="btn btn-small" data-a="unmute">${esc(T('Unmute'))}</button>` : `<button class="btn btn-small" data-a="mute">${esc(T('Mute in chat'))}</button>`}<button class="btn btn-small" data-a="honor">${esc(T('Set honor'))}</button><button class="btn btn-small" data-a="vip">${esc(u.vip ? T('Extend VIP') : T('Grant VIP'))}</button><button class="btn btn-small" data-a="role">${esc(T('Change role'))}</button><button class="btn btn-small btn-outline" data-a="signout">${esc(T('Sign out everywhere'))}</button></div>
        <div class="tiles"><div class="tile"><span class="label">${esc(T('Honor'))}</span><span class="v info">${st.honor?.level ?? '-'}</span></div><div class="tile"><span class="label">${esc(T('Kills'))}</span><span class="v ok">${num(st.kills)}</span></div><div class="tile"><span class="label">${esc(T('Deaths'))}</span><span class="v bad">${num(st.deaths)}</span></div>
          <div class="tile"><span class="label">K/D</span><span class="v">${st.kd ?? '-'}</span></div><div class="tile"><span class="label">${esc(T('Score'))}</span><span class="v warn">${num(st.score)}</span></div></div>
        <dl class="kv">
          <dt>${esc(T('Service number'))}</dt><dd class="mono">AAC-${String(u.serviceNo || 0).padStart(6, '0')}</dd>
          <dt>${esc(T('Country'))}</dt><dd>${u.country ? `${flag(u.country, 'flag s')} ${esc(countryName(u.country))}` : '<span class="faint">-</span>'}</dd>
          <dt>${esc(T('Clan'))}</dt><dd>${u.clan ? `<a class="clan-tag" href="#clans?tag=${enc(u.clan.tag)}">[${esc(u.clan.tag)}]</a> ${esc(u.clan.name)} <span class="hint">· ${esc(T(u.clan.role))}</span>` : `<span class="faint">${esc(T('No clan'))}</span>`}</dd>
          <dt>${esc(T('Rank'))}</dt><dd>${esc(st.rank?.name || '-')} · ${esc(T('{t} played', { t: hours((st.hours || 0) * 3600) }))}</dd>
          <dt>${esc(T('E-mail'))}</dt><dd>${u.email ? `<a href="mailto:${esc(u.email)}">${esc(u.email)}</a>` : `<span class="faint">${esc(T('none'))}</span>`}</dd>
          <dt>${esc(T('Sign-in'))}</dt><dd>${[u.hasPassword ? T('Password') : '', ...u.providers.map(p => p[0].toUpperCase() + p.slice(1))].filter(Boolean).join(', ') || '-'}</dd>
          <dt>${esc(T('Joined'))}</dt><dd>${esc(fmtDate(u.created))}</dd>
          <dt>${esc(T('Last seen'))}</dt><dd>${u.online ? `<span class="ok">${esc(T('Online now'))}</span>` : esc(ago(u.lastSeen))}</dd>
          <dt>${esc(T('Active sessions'))}</dt><dd class="mono">${num(u.sessions)}</dd>
          <dt>${esc(T('Role'))}</dt><dd>${esc(roleName(u.role))}</dd>
          <dt>VIP</dt><dd>${u.vip ? esc(T('until {d}', { d: fmtDate(u.vipUntil) })) : `<span class="faint">${esc(T('no'))}</span>`}</dd>
          <dt>${esc(T('Friends'))}</dt><dd class="mono">${num(u.friends)}</dd>
          <dt>${esc(T('Player reports'))}</dt><dd>${esc(T('{a} against, {b} filed', { a: plural(u.reportsAgainst.length, 'report'), b: plural(u.reportsBy, 'report') }))}${openReports ? ` · <span class="warn">${esc(T('{n} open', { n: openReports }))}</span>` : ''}</dd>
          <dt>${esc(T('Bug reports'))}</dt><dd>${u.bugs?.length ? `<button class="btn-link btn" type="button" data-tab-go="bugs">${esc(T('{n} sent', { n: u.bugs.length }))}${bugsOpen ? ' · ' + esc(T('{n} open', { n: bugsOpen })) : ''}</button>` : `<span class="faint">${esc(T('none'))}</span>`}</dd>
        </dl>`,
      sanctions: () => `${banBox}
        <form class="box" id="banForm" novalidate><h3>${esc(u.ban ? T('Replace the ban') : T('Ban this player'))}</h3>
          <div class="field"><span class="label">${esc(T('Length'))}</span><div class="seg s" id="banLen">${DURATIONS().map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 1}">${esc(l)}</button>`).join('')}</div></div>
          <div class="field hidden" id="banCustom"><label class="label" for="banHours">${esc(T('Hours'))}</label><input class="input s" id="banHours" type="number" min="1" max="87600" placeholder="48"></div>
          <div class="field"><label class="label" for="banCode">${esc(T('Reason'))}</label><select class="input s" id="banCode"><option value="">${esc(T('Choose a reason…'))}</option>${REASONS.map(r => `<option value="${esc(r)}">${esc(T(r))}</option>`).join('')}</select></div>
          <div class="field"><label class="label" for="banText">${esc(T('Details and evidence'))}</label><textarea class="input" id="banText" maxlength="260" placeholder="${esc(T('What happened, where, links to screenshots or log lines'))}"></textarea><span class="hint">${esc(T('The player sees the reason when signing in. A permanent ban needs your step-up confirmation.'))}</span></div>
          <div><button class="btn btn-danger btn-small" type="submit">${esc(T('Ban player'))}</button></div></form>
        <h3 class="sec-h">${esc(T('Mute history'))}</h3>${sanctionList(u.muteHistory, T('Never muted'), T('Mutes from this console and from staff on play are listed here.'))}
        <h3 class="sec-h">${esc(T('Ban history'))}</h3>${sanctionList(u.banHistory, T('Clean record'), T('This player has never been banned.'))}`,
      reports: () => u.reportsAgainst.length ? `<div class="list">${u.reportsAgainst.map(r => `<div class="li"><div class="top"><span class="tags"><span class="tag ${r.category === 'cheating' ? 'tag-red' : ''}">${esc(T(REPORT_CAT[r.category] || r.category))}${r.kind ? ' · ' + esc(r.kind) : ''}</span>${reportStatus(r.status)}</span><span class="mono">#${r.id} · ${esc(fmtDate(r.at))}</span></div>
          <span class="body">${esc(r.details || T('No details'))}</span><span class="hint">${esc(T('Reported by'))} <button class="pname" data-player="${esc(r.reporter)}"><span>${esc(r.reporter)}</span></button>${r.target !== name ? ` (${esc(T('as {name}', { name: r.target }))})` : ''}${r.note ? ` · ${esc(r.handledBy)}: ${esc(r.note)}` : ''}</span></div>`).join('')}</div><a class="more" href="#players/reports">${esc(T('All player reports'))}</a>` : empty(T('No reports'), esc(T('Nobody has reported this player.')), 'shield'),
      bugs: () => u.bugs?.length ? `<div class="list">${u.bugs.map(b => `<a class="li" href="#bugs?id=${b.id}&status=all"><div class="top"><span class="strong">${esc(b.title)}</span>${bugSt(b.status)}</div><span class="hint"><span class="bug-id">#${b.id}</span> · ${bugCat(b.category)} · ${esc(ago(b.at))}${b.assignee ? ' · ' + esc(T('assigned to {name}', { name: b.assignee })) : ''}${b.comments ? ' · ' + esc(plural(b.comments, 'comment')) : ''}</span></a>`).join('')}</div>
          <a class="more" href="#bugs?reporter=${enc(name)}&status=all">${esc(T('Open in Bug reports'))}</a>` : empty(T('No bug reports'), esc(T('This player has not sent a bug report.')), 'bug'),
      history: () => `<h3 class="sec-h">${esc(T('Names'))}</h3><div class="list">${u.nameHistory.map(h => `<div class="li"><div class="top"><span class="strong">${esc(h.name)} ${h.current ? `<span class="tag tag-green">${esc(T('Current'))}</span>` : ''}</span><span class="mono">${esc(fmtDay(h.from))} – ${h.to ? esc(fmtDay(h.to)) : esc(T('now'))}</span></div></div>`).join('')}</div>
        <h3 class="sec-h">${esc(T('Actions on this player'))}</h3>
        ${u.history.length ? `<div class="list">${u.history.map(r => `<div class="li"><div class="top"><span>${actionTag(r.action)} <span class="hint">${esc(T('by'))} ${whoLabel(r)}</span></span><span class="mono">${esc(fmtDate(r.at))}</span></div>${r.detail ? `<span class="body">${detailText(r.detail)}</span>` : ''}</div>`).join('')}</div>` : empty(T('Nothing yet'), esc(T('Bans, mutes, VIP, role changes and notes from this console and from staff on play are listed here.')), 'inbox', true)}`,
      notes: () => `<form class="box" id="noteForm"><h3>${esc(T('Add a staff note'))}</h3><textarea class="input" id="noteText" maxlength="500" placeholder="${esc(T('Visible only in this console'))}" required></textarea><div><button class="btn btn-primary btn-small" type="submit">${esc(T('Add note'))}</button></div></form>
        ${u.notes.length ? `<div class="list">${u.notes.map(n => `<div class="li"><div class="top"><span class="strong">${esc(n.by)}</span><span class="mono">${esc(fmtDate(n.at))}</span></div><span class="body">${esc(n.text)}</span></div>`).join('')}</div>` : empty(T('No notes'), esc(T('Notes help the next admin understand the history of this player.')), 'inbox', true)}`,
      account: () => `
        <form class="box" id="renameForm"><h3>${esc(T('Rename'))}</h3><p>${esc(T('The old name goes to the name history; stats stay with the account.'))}</p><div class="row"><input class="input s grow" id="newName" value="${esc(name)}" maxlength="19" aria-label="${esc(T('New name'))}"><button class="btn btn-small" type="submit">${esc(T('Rename'))}</button></div></form>
        <div class="box"><h3>${esc(T('Lost password'))}</h3><p>${esc(T('Sets a random temporary password and signs out every session. Give it to the player privately; they change it in Settings.'))}</p><div><button class="btn btn-small" data-a="password">${esc(T('Set temporary password'))}</button></div></div>
        <div class="box"><h3>${esc(T('Sessions'))}</h3><p>${esc(T('{n}. Signing out also cancels pending game tickets.', { n: plural(u.sessions, 'session') }))}</p><div><button class="btn btn-small btn-outline" data-a="signout">${esc(T('Sign out everywhere'))}</button></div></div>
        <div class="box"><h3>${esc(T('Export data'))}</h3><p>${esc(T('Download everything stored for this account as JSON (GDPR access request). Password hashes are never included.'))}</p><div><button class="btn btn-small btn-outline" data-a="export">${esc(T('Download JSON'))}</button></div></div>
        <div class="box"><h3>${esc(T('Developer mark'))}</h3><p>${esc(u.dev ? T('Shown as a red ADMIN badge in chat and on the profile.') : T('Shows a red ADMIN badge next to the name in chat and on the profile (instead of the role tag).'))}</p><div><button class="btn btn-small btn-outline" data-a="dev">${esc(u.dev ? T('Remove DEV mark') : T('Mark as developer'))}</button></div></div>
        <div class="box danger"><h3>${esc(T('Delete account'))}</h3><p>${esc(T('Removes the account, its sessions and friend links. Tracker stats stay anonymous under the account id. This cannot be undone.'))}</p><div><button class="btn btn-small btn-danger" data-a="delete">${esc(T('Delete account'))}</button></div></div>`
    };
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dName">
      <div class="drawer-head"><span class="avatar s64 ${u.ban ? 'red' : ''}">${esc(name[0].toUpperCase())}</span><div class="who"><h2 id="dName">${u.country ? flag(u.country) : ''}<span>${esc(name)}</span></h2>
        <div class="tags">${devTag(u)}${roleTag(u.role)}${u.clan ? `<a class="tag tag-gold" href="#clans?tag=${enc(u.clan.tag)}">[${esc(u.clan.tag)}]</a>` : ''}${u.mute ? `<span class="tag tag-gold">${esc(T('Muted'))}</span>` : ''}${u.vip ? '<span class="tag tag-gold">VIP</span>' : ''}${u.ban ? `<span class="tag tag-red">${esc(T('Banned'))}</span>` : ''}${openReports ? `<span class="tag tag-red">${esc(T('{n} open reports', { n: openReports }))}</span>` : ''}${bugsOpen ? `<span class="tag tag-blue">${esc(T('{n} open bugs', { n: bugsOpen }))}</span>` : ''}</div>
        <div class="meta">${u.online ? `<span class="ok">${esc(T('Online'))}</span>` : `<span>${esc(T('Last seen {t}', { t: ago(u.lastSeen) }))}</span>`}<span>${esc(T('Honor'))} <b class="info mono">${st.honor?.level ?? '-'}</b></span><span>${esc(T('Joined {d}', { d: fmtDay(u.created) }))}</span><a href="${esc(tracker(name))}" target="_blank" rel="noopener noreferrer">${esc(T('Public profile'))} ↗</a></div></div>
        <button class="btn btn-outline btn-small" data-close type="button">${esc(T('Close'))}</button></div>
      <div class="tabs" role="tablist" aria-label="${esc(T('Player card'))}">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === drawerTab}">${esc(l)}</button>`).join('')}</div>
      <div class="drawer-body" role="tabpanel">${body[drawerTab]()}</div></aside>`;
    const D = $('.drawer', host);
    for (const c of $$('[data-close]', host)) c.onclick = closeDrawer;
    const setTab = k => { drawerTab = k; renderDrawer(u); $(`.tabs [data-tab="${k}"]`, $('#drawerHost'))?.focus(); };
    $('.tabs', D).onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
    $('.tabs', D).onkeydown = e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const i = TABS.findIndex(t => t[0] === drawerTab); setTab(TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]); };
    $$('[data-tab-go]', D).forEach(b => b.onclick = () => setTab(b.dataset.tabGo));
    $$('[data-a]', D).forEach(b => b.onclick = () => playerAction(b.dataset.a, u, b));
    $$('a[href^="#"]', D).forEach(a => a.addEventListener('click', () => setTimeout(closeDrawer)));
    const bf = $('#banForm', D);
    if (bf) {
      let len = '24';
      $('#banLen', D).onclick = e => { const b = e.target.closest('button'); if (!b) return; len = b.dataset.v; for (const x of $$('#banLen button', D)) x.setAttribute('aria-pressed', String(x === b)); $('#banCustom', D).classList.toggle('hidden', len !== 'custom'); };
      bf.onsubmit = e => {
        e.preventDefault();
        const hrs = len === 'custom' ? $('#banHours', D).value : len, text = $('#banText', D).value.trim();
        if (len === 'custom' && !(+hrs > 0)) return toast(T('Enter the ban length in hours.'), true);
        // no preselected reason (owner, 6 Nov 2026: a test ban went out by e-mail as "Cheating")
        if (!$('#banCode', D).value) return toast(T('Choose a reason first.'), true);
        playerAction('ban', u, null, { hours: hrs, reason: $('#banCode', D).value + (text ? ': ' + text : '') });
      };
    }
    const nf = $('#noteForm', D);
    if (nf) nf.onsubmit = async e => {
      e.preventDefault(); const text = $('#noteText', D).value.trim(); if (!text) return $('#noteText', D).focus();
      try { await busy($('[type=submit]', nf), () => api(`player/${enc(name)}/note`, { text })); toast(T('Note added')); drawerTab = 'notes'; openPlayer(name); } catch (x) { fail(x); }
    };
    const rf = $('#renameForm', D);
    if (rf) rf.onsubmit = async e => {
      e.preventDefault(); const nn = $('#newName', D).value.trim(); if (!nn || nn === name) return;
      const ok = await confirmAction(T('Rename player'), T('Rename {a} to {b}? The player sees the new name at the next sign-in and in game.', { a: `<b>${esc(name)}</b>`, b: `<b>${esc(nn)}</b>` }), T('Rename'), false);
      if (!ok) return;
      try { const r = await api(`player/${enc(name)}/rename`, { name: nn }); toast(T('{a} is now {b}', { a: name, b: r.username })); refreshAfterChange(r.username); } catch (x) { fail(x); }
    };
  }
  const reportStatus = s => `<span class="tag ${s === 'resolved' ? 'tag-green' : s === 'dismissed' ? '' : 'tag-gold'}">${esc(T(s === 'resolved' ? 'Resolved' : s === 'dismissed' ? 'Dismissed' : 'Open'))}</span>`;
  const durationName = h => DURATIONS().find(d => d[0] === String(h))?.[1] || T('{n} hours', { n: h });

  async function playerAction(a, u, btn, extra = {}) {
    const name = u.username, P = `player/${enc(name)}/`, B = `<b>${esc(name)}</b>`;
    const done = (msg, nn) => { toast(msg); refreshAfterChange(nn); };
    if (a === 'ban') {
      const hours = extra.hours;
      if (!('hours' in extra)) { drawerTab = 'sanctions'; return renderDrawer(u); }
      const perm = !hours;
      const r = await modal({
        title: perm ? T('Permanent ban') : T('Confirm ban'), danger: true, confirm: perm ? T('Ban permanently') : T('Ban player'), stepUp: perm,
        body: `${perm ? T('Ban {name} permanently?', { name: B }) : T('Ban {name} for {d}?', { name: B, d: `<b>${esc(durationName(hours))}</b>` })}<br>${esc(T('Reason'))}: ${esc(extra.reason)}<br><span class="hint">${esc(T('All their sessions end now. Sign-in, chat and joining games are blocked until the ban ends.'))}</span>`,
        onSubmit: v => api(P + 'ban', { hours: perm ? null : +hours, reason: extra.reason, code: v.code })
      });
      if (r) done(perm ? T('{name} is banned permanently', { name }) : T('{name} is banned for {d}', { name, d: durationName(hours) }));
    } else if (a === 'unban') {
      const r = await modal({ title: T('Lift ban'), confirm: T('Lift ban'), body: T('Let {name} sign in, chat and play again?', { name: B }), fields: [{ name: 'reason', label: T('Why (for the audit log)'), placeholder: T('e.g. appeal accepted'), max: 300 }], onSubmit: v => api(P + 'unban', { reason: v.reason }) });
      if (r) done(T('Ban lifted for {name}', { name }));
    } else if (a === 'mute') {
      const r = await modal({
        title: T('Mute in chat'), danger: true, confirm: T('Mute'), body: T('{name} can still sign in and play, but cannot write in the lobby, react or send private messages until the mute ends.', { name: B }),
        fields: [{ name: 'hours', label: T('Length'), type: 'seg', value: '24', options: DURATIONS().filter(d => d[0] !== 'custom') },
          { name: 'code', label: T('Reason'), type: 'select', options: REASONS.map(x => [x, T(x)]), value: 'Spam' }, { name: 'text', label: T('Details'), type: 'textarea', max: 240, placeholder: T('What happened') }],
        onSubmit: v => api(P + 'mute', { hours: v.hours === '' ? null : +v.hours, reason: v.code + (v.text ? ': ' + v.text : '') })
      });
      if (r) done(T('{name} is muted', { name }));
    } else if (a === 'unmute') {
      const r = await modal({ title: T('Unmute'), confirm: T('Unmute'), body: T('Let {name} write in the chat again?', { name: B }), fields: [{ name: 'reason', label: T('Why (for the audit log)'), max: 300 }], onSubmit: v => api(P + 'unmute', { reason: v.reason }) });
      if (r) done(T('{name} can write again', { name }));
    } else if (a === 'dev') {
      const r = await modal({ title: u.dev ? T('Remove DEV mark') : T('Mark as developer'), confirm: T('Save'), stepUp: true, body: u.dev ? T('Remove the red ADMIN badge from {name}.', { name: B }) : T('Show a red ADMIN badge for {name}.', { name: B }), onSubmit: v => api(P + 'dev', { dev: !u.dev, code: v.code }) });
      if (r) done(r.dev ? T('{name} is marked as developer', { name }) : T('DEV mark removed from {name}', { name }));
    } else if (a === 'honor') {
      // honor set by staff (owner, 9 Nov 2026): level 1-200 shown in the launcher, profile and in game (next spawn);
      // kills and score stay; empty = back to the honor the player earned
      const cur = u.stats?.honor?.level, manual = u.stats?.imported?.source === 'admin';
      const r = await modal({
        title: T('Set honor'), confirm: T('Save'),
        body: T('Current honor of {name}: {h}.', { name: B, h: `<b>${esc(String(cur ?? '-'))}</b>` }) + (manual ? ' ' + esc(T('Set by staff.')) : '') + `<br><span class="hint">${esc(T('Rank follows the honor. Kills, score and stats do not change. In game from the next spawn.'))}</span>`,
        fields: [{ name: 'honor', label: T('Honor (1-200)'), type: 'number', min: 1, max: 200, value: cur ?? '', hint: T('Leave empty to go back to the honor the player earned.') }],
        onSubmit: v => api(P + 'honor', { honor: String(v.honor ?? '').trim() })
      });
      if (r) done(r.manual ? T('Honor of {name} is now {h}', { name, h: r.honor }) : T('{name} is back to the earned honor ({h})', { name, h: r.honor }));
    } else if (a === 'vip') {
      const r = await modal({
        title: 'VIP', confirm: T('Save'), body: u.vip ? T('VIP until {d}. Days are added to the current end date.', { d: `<b>${esc(fmtDate(u.vipUntil))}</b>` }) : esc(T('VIP is a donor badge with no gameplay advantage.')),
        fields: [{ name: 'days', label: T('Add'), type: 'seg', value: '30', options: [['30', T('30 days')], ['90', T('90 days')], ['365', T('1 year')], ['0', T('Remove VIP')]] }],
        onSubmit: v => api(P + 'vip', { days: +v.days })
      });
      if (r) done(+r.vipUntil ? T('VIP for {name} until {d}', { name, d: fmtDay(r.vipUntil) }) : T('VIP removed from {name}', { name }));
    } else if (a === 'role') {
      const r = await modal({
        title: T('Change role'), confirm: T('Save role'), stepUp: true, body: T('Current role of {name}: {r}. Role changes are a dangerous action and need your confirmation.', { name: B, r: esc(roleName(u.role)) }),
        fields: [{ name: 'role', label: T('New role'), type: 'select', value: u.role, options: Object.keys(ROLES).map(k => [k, roleName(k)]) }],
        onSubmit: v => api(P + 'role', { role: v.role, code: v.code })
      });
      if (r) done(T('{name} is now {r}', { name, r: roleName(r.role) }));
    } else if (a === 'signout') {
      const r = await modal({ title: T('Sign out everywhere'), confirm: T('Sign out'), danger: true, body: T('End every launcher session of {name}? They can sign in again right away (use a ban to keep them out).', { name: B }), onSubmit: () => api(P + 'signout', {}) });
      if (r) done(T('{n} ended for {name}', { n: plural(r.sessions, 'session'), name }));
    } else if (a === 'password') {
      const r = await modal({ title: T('Temporary password'), confirm: T('Set password'), danger: true, stepUp: true, body: T('Replace the password of {name} with a random one and sign out every session?', { name: B }), onSubmit: v => api(P + 'password', { code: v.code }) });
      if (r) { await showSecret(T('Temporary password'), T('New password for {name}. It is shown only once and is not stored in the audit log.', { name: B }), r.password); refreshAfterChange(); }
    } else if (a === 'export') {
      try {
        const d = await busy(btn, () => api(P + 'export'));
        const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: `aao285-${name}-${new Date().toISOString().slice(0, 10)}.json` });
        link.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast(T('Data exported'));
      } catch (x) { fail(x); }
    } else if (a === 'delete') {
      const r = await modal({
        title: T('Delete account'), confirm: T('Delete forever'), danger: true, stepUp: true,
        body: T('This removes {name} and cannot be undone. Type the player name to confirm.', { name: B }),
        fields: [{ name: 'confirm', label: T('Player name'), hint: T('Type {name} exactly.', { name }), required: true }],
        onSubmit: v => api(P + 'delete', { confirm: v.confirm, code: v.code })
      });
      if (r) { toast(T('Account {name} deleted', { name: r.deleted })); refreshAfterChange(null); }
    }
  }

  /* Player reports */
  async function playerReports(gen, tools) {
    const st = params().get('status') || 'open';
    page(T('Community'), T('Player reports'), { lead: T('Reports players send from the chat menu and the Personnel Jacket. Act on the player from the card, then record the outcome here.'), tools });
    const load = async passive => {
      const d = await api('reports?status=' + st, undefined, { passive }); if (gen !== routeGen) return;
      badge('#navPlayers', d.counts.open);
      view.innerHTML = `<section class="panel"><div class="filters"><div class="seg s" role="group" aria-label="${esc(T('Status'))}">${[['open', T('Open')], ['resolved', T('Resolved')], ['dismissed', T('Dismissed')], ['all', T('All')]].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${v === st}">${esc(l)} <span class="n">${v === 'all' ? d.counts.open + d.counts.resolved + d.counts.dismissed : d.counts[v]}</span></button>`).join('')}</div><span data-c="ml-auto"></span>${refreshIcon()}</div>
        ${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>${esc(T('Received'))}</th><th>${esc(T('Player'))}</th><th>${esc(T('Reason'))}</th><th>${esc(T('Details'))}</th><th>${esc(T('Reporter'))}</th><th>${st === 'open' ? '' : esc(T('Outcome'))}</th></tr></thead><tbody>
        ${d.rows.map(r => { const n = d.openPerTarget[r.target.toLowerCase()] || 0; return `<tr><td class="num">${r.id}</td><td class="nowrap">${esc(ago(r.at))}<span class="sub-line">${esc(fmtDate(r.at))}</span></td>
          <td class="nowrap"><button class="pname" data-player="${esc(r.target)}"><span>${esc(r.target)}</span></button>${n > 1 ? `<span class="sub-line warn">${esc(T('{n} open reports', { n }))}</span>` : ''}</td>
          <td><span class="tag ${r.category === 'cheating' ? 'tag-red' : ''}">${esc(T(REPORT_CAT[r.category] || r.category))}</span>${r.kind ? `<span class="sub-line">${esc(r.kind)}</span>` : ''}</td>
          <td class="wrap">${r.details ? esc(r.details) : `<span class="faint">${esc(T('No details'))}</span>`}${r.evidence ? `<div class="evidence"><span class="tag ${r.evidence.source === 'dm' ? 'tag-gold' : 'tag-blue'}">${esc(r.evidence.source === 'dm' ? T('Private messages (shared by the reporter)') : T('Lobby message'))}</span>${r.evidence.messages.map(m => `<div class="ev"><span class="mono hint">${esc(fmtDate(m.at))}</span> <span class="strong">${esc(m.from)}</span>: ${esc(m.text || '')}${m.gif ? ` <a href="${esc(m.gif)}" target="_blank" rel="noopener noreferrer">GIF</a>` : ''}</div>`).join('')}</div>` : ''}</td><td><button class="pname" data-player="${esc(r.reporter)}"><span>${esc(r.reporter)}</span></button></td>
          <td class="act">${(r.status || 'open') === 'open' ? `<button class="btn btn-small btn-primary" data-rep="${r.id}" data-to="resolved">${esc(T('Resolve'))}</button><button class="btn btn-small btn-outline" data-rep="${r.id}" data-to="dismissed">${esc(T('Dismiss'))}</button>`
          : `<div>${reportStatus(r.status)} <span class="hint">${esc(r.handledBy || '')} · ${esc(ago(r.handledAt))}</span>${r.note ? `<span class="sub-line">${esc(r.note)}</span>` : ''}<div><button class="btn-link btn" data-rep="${r.id}" data-to="open">${esc(T('Reopen'))}</button></div></div>`}</td></tr>`; }).join('')}</tbody></table></div>`
        : empty(st === 'open' ? T('Queue is empty') : T('Nothing here'), esc(st === 'open' ? T('No open reports. New reports from players land here.') : T('No reports with this status.')), 'shield')}</section>`;
      $$('[data-st]').forEach(b => b.onclick = () => go('players/reports?status=' + b.dataset.st));
      $$('[data-rep]').forEach(b => b.onclick = () => handleReport(d.rows.find(r => r.id === +b.dataset.rep), b.dataset.to));
      stamp();
    };
    await load(false); every(30000, () => load(true));
  }
  async function handleReport(r, to) {
    const OUT = to === 'resolved' ? ['Warning given', 'Temporary ban', 'Permanent ban', 'Kicked', 'Other action'] : ['Not enough evidence', 'Not against the rules', 'Duplicate', 'Other'];
    const res = await modal({
      title: to === 'resolved' ? T('Resolve report') : to === 'dismissed' ? T('Dismiss report') : T('Reopen report'), confirm: to === 'open' ? T('Reopen') : to === 'resolved' ? T('Resolve') : T('Dismiss'),
      body: `#${r.id} · ${T('{a} reported by {b} for {c}.', { a: `<b>${esc(r.target)}</b>`, b: esc(r.reporter), c: esc(T(REPORT_CAT[r.category] || r.category)) + (r.kind ? ' (' + esc(r.kind) + ')' : '') })}${to === 'resolved' ? `<br><span class="hint">${esc(T('Ban or warn the player first from their card (click the name), then record what you did here.'))}</span>` : ''}`,
      fields: to === 'open' ? [] : [{ name: 'outcome', label: T('Outcome'), type: 'select', options: OUT.map(o => [o, T(o)]), value: OUT[0] }, { name: 'note', label: T('Note'), type: 'textarea', max: 400, placeholder: T('Optional details for the audit log') }],
      onSubmit: v => api('report/' + r.id, { status: to, note: to === 'open' ? '' : v.outcome + (v.note ? ': ' + v.note : '') })
    });
    if (res) { toast(T('Report #{n} updated', { n: r.id })); route(); }
  }

  /* PAC Anticheat 1.0 lookup (pac.py lookup/profile): name, earlier name, GUID, 8-digit GUID, IP, MAC; linked accounts by
     shared IP / MAC / machine; bans cover the account and every IP and MAC it used (owner, 4 Nov). */
  const PAC_ST = { clean: ['tag-blue', 'Clean'], cheater: ['tag-red', 'Cheater'], linked: ['tag-gold', 'Linked'] };
  const pacSt = s => { const [c, l] = PAC_ST[s] || PAC_ST.clean; return '<span class="tag ' + c + '">' + esc(T(l)) + '</span>'; };
  const PAC_TYPES = [['auto', 'Auto detect'], ['name', 'Player name'], ['prevname', 'Previous player name'], ['guid', '32-digit GUID'], ['guid8', '8-digit GUID'], ['ip', 'IP address'], ['mac', 'MAC address']];
  async function pacLookupView(gen, tools) {
    const p = params(), q = p.get('q') || '', type = p.get('type') || 'auto', name = p.get('name') || '';
    page(T('Community'), 'PAC Lookup', { lead: T('Look a player up by name, GUID, 8-digit GUID, IP or MAC. Blue: clean. Red: banned by PAC Anticheat for cheating (ever). Orange: shares an IP, MAC or computer with a cheater.'), tools });
    const form = '<section class="panel"><form id="pacLk" class="filters"><input class="input s" name="q" value="' + esc(q) + '" placeholder="' + esc(T('Name, GUID, 8-digit GUID, IP or MAC')) + '" style="min-width:320px">'
      + '<select class="input s" name="type">' + PAC_TYPES.map(([k, l]) => '<option value="' + k + '"' + (k === type ? ' selected' : '') + '>' + esc(T(l)) + '</option>').join('') + '</select>'
      + '<button class="btn btn-small btn-primary">' + esc(T('Search')) + '</button><span class="hint">' + pacSt('clean') + ' ' + pacSt('cheater') + ' ' + pacSt('linked') + '</span></form><div id="pacLkOut"></div></section>';
    view.innerHTML = form + '<div id="pacProf"></div>';
    $('#pacLk').onsubmit = e => { e.preventDefault(); go('players/paclookup?q=' + enc(e.target.q.value.trim()) + '&type=' + enc(e.target.type.value)); };
    if (q) {
      const r = await api('pac/lookup?q=' + enc(q) + '&type=' + enc(type)); if (gen !== routeGen) return;
      $('#pacLkOut').innerHTML = r.results.length ? '<p class="hint">' + esc(T('Searched as')) + ': <b>' + esc(T((PAC_TYPES.find(x => x[0] === r.type) || ['', r.type])[1])) + '</b> · ' + r.results.length + '</p><div class="table-wrap"><table class="t"><thead><tr><th>' + esc(T('Player')) + '</th><th>GUID</th><th>' + esc(T('8-digit GUID')) + '</th><th>' + esc(T('Status')) + '</th><th>' + esc(T('Last seen')) + '</th><th>' + esc(T('Match')) + '</th></tr></thead><tbody>'
        + r.results.map(x => '<tr class="click" data-pprof="' + esc(x.name) + '"><td><b>' + esc(x.name) + '</b>' + (x.banned ? ' <span class="tag tag-red">' + esc(T('Banned')) + '</span>' : '') + '</td><td class="mono faint">' + esc(x.guid) + '</td><td class="mono">' + esc(x.guid8) + '</td><td>' + pacSt(x.status) + '</td><td class="nowrap">' + (x.lastSeen ? esc(ago(x.lastSeen)) + '<span class="sub-line">' + esc(x.lastIp || '') + '</span>' : '-') + '</td><td class="mono faint">' + esc(x.match) + '</td></tr>').join('') + '</tbody></table></div>'
        : empty(T('Nothing here'), esc(T('No player matches this search.')), 'shield');
      $$('[data-pprof]').forEach(tr => tr.onclick = () => go('players/paclookup?q=' + enc(q) + '&type=' + enc(type) + '&name=' + enc(tr.dataset.pprof)));
    }
    if (name) await pacProfile(gen, name, q, type);
    stamp();
  }
  async function pacProfile(gen, name, q, type) {
    const d = await api('pac/profile?name=' + enc(name)); if (gen !== routeGen) return;
    const rowsOf = (list, label) => list.length ? '<table class="t"><thead><tr><th>' + esc(T(label)) + '</th><th>' + esc(T('First seen')) + '</th><th>' + esc(T('Last seen')) + '</th><th>' + esc(T('Times')) + '</th></tr></thead><tbody>'
      + list.map(x => '<tr><td class="mono"><a href="#players/paclookup?q=' + enc(x.value) + '&type=' + (label === 'IP address' ? 'ip' : label === 'MAC address' ? 'mac' : 'auto') + '">' + esc(label === 'Computer' ? x.value.slice(0, 16) + '…' : x.value) + '</a></td><td class="nowrap">' + esc(fmtDate(x.first)) + '</td><td class="nowrap">' + esc(ago(x.last)) + '</td><td>' + x.count + '</td></tr>').join('') + '</tbody></table>' : '<p class="hint">' + esc(T('None recorded yet.')) + '</p>';
    const ab = d.activeBan;
    $('#pacProf').innerHTML = '<section class="panel"><div class="panel-head"><h2>' + esc(d.name) + ' ' + pacSt(d.status) + '</h2><div class="btn-line">'
      + '<button class="btn btn-small btn-primary" id="pacBanAc">' + esc(T('PAC Anticheat ban')) + '</button><button class="btn btn-small" id="pacBanOther">' + esc(T('PAC Ban')) + '</button>'
      + (ab ? '<button class="btn btn-small btn-outline" id="pacUnban">' + esc(T('Unban (account, IPs, MACs)')) + '</button>' : '') + '<button class="btn btn-small btn-outline" data-player="' + esc(d.name) + '">' + esc(T('Account')) + '</button></div></div>'
      + '<div class="kv"><div><span class="k">GUID</span><span class="mono">' + esc(d.guid) + '</span></div><div><span class="k">' + esc(T('8-digit GUID')) + '</span><span class="mono">' + esc(d.guid8) + '</span></div>'
      + '<div><span class="k">' + esc(T('Created')) + '</span><span>' + esc(fmtDate(d.created)) + '</span></div><div><span class="k">E-mail</span><span>' + esc(d.email || '-') + '</span></div>'
      + (ab ? '<div><span class="k">' + esc(T('Banned')) + '</span><span class="tag tag-red">' + esc(ab.until ? T('until') + ' ' + fmtDate(ab.until) : T('permanently')) + '</span> ' + esc(ab.reason || '') + '</div>' : '') + '</div></section>'
      + '<div class="grid2"><section class="panel"><div class="panel-head"><h2>' + esc(T('Player names')) + '</h2></div><table class="t"><tbody>' + d.names.map(n => '<tr><td><b>' + esc(n.name) + '</b>' + (n.current ? ' <span class="tag">' + esc(T('now')) + '</span>' : '') + '</td><td class="nowrap">' + esc(fmtDate(n.from)) + (n.to ? ' – ' + esc(fmtDate(n.to)) : '') + '</td></tr>').join('') + '</tbody></table></section>'
      + '<section class="panel"><div class="panel-head"><h2>' + esc(T('Linked accounts')) + ' ' + d.linked.length + '</h2></div>' + (d.linked.length ? '<table class="t"><thead><tr><th>' + esc(T('Player')) + '</th><th>' + esc(T('Status')) + '</th><th>' + esc(T('Shared')) + '</th></tr></thead><tbody>'
        + d.linked.map(l => '<tr class="click" data-pprof="' + esc(l.name) + '"><td><b>' + esc(l.name) + '</b>' + (l.banned ? ' <span class="tag tag-red">' + esc(T('Banned')) + '</span>' : '') + '</td><td>' + pacSt(l.status) + '</td><td class="mono faint wrap">' + l.via.map(esc).join('<br>') + '</td></tr>').join('') + '</tbody></table>' : '<p class="hint">' + esc(T('No other account shares an IP, MAC or computer with this one.')) + '</p>') + '</section></div>'
      + '<div class="grid2"><section class="panel"><div class="panel-head"><h2>' + esc(T('IP addresses')) + ' ' + d.ips.length + '</h2></div>' + rowsOf(d.ips, 'IP address') + '</section>'
      + '<section class="panel"><div class="panel-head"><h2>' + esc(T('MAC addresses')) + ' ' + d.macs.length + '</h2></div>' + rowsOf(d.macs, 'MAC address') + '<h3 class="hint">' + esc(T('Computers (machine id)')) + '</h3>' + rowsOf(d.machines, 'Computer') + '</section></div>'
      + '<section class="panel"><div class="panel-head"><h2>' + esc(T('Ban history')) + '</h2></div>' + (d.bans.length ? '<table class="t"><thead><tr><th>' + esc(T('Type')) + '</th><th>' + esc(T('Reason')) + '</th><th>' + esc(T('Given')) + '</th><th>' + esc(T('Until')) + '</th><th>' + esc(T('By')) + '</th><th></th></tr></thead><tbody>'
        + d.bans.map(b => '<tr><td><span class="tag ' + (b.type === 'anticheat' ? 'tag-red' : 'tag-gold') + '">' + esc(b.type === 'anticheat' ? 'PAC Anticheat' : 'PAC Ban') + '</span></td><td class="wrap">' + esc(b.reason) + '</td><td class="nowrap">' + esc(fmtDate(b.at)) + '</td><td class="nowrap">' + esc(b.until ? fmtDate(b.until) : T('permanent')) + '</td><td>' + esc(b.by || '') + '</td><td>' + (b.active ? '<span class="tag tag-red">' + esc(T('active')) + '</span>' : b.lifted ? '<span class="hint">' + esc(T('lifted')) + '</span>' : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="hint">' + esc(T('Never banned.')) + '</p>')
      + (d.netBans.length ? '<h3 class="hint">' + esc(T('Net bans')) + ' ' + d.netBans.length + '</h3><table class="t"><tbody>' + d.netBans.map(b => '<tr><td>' + esc(b.kind.toUpperCase()) + '</td><td class="mono">' + esc(b.kind === 'hw' ? b.value.slice(0, 16) + '…' : b.value) + '</td><td class="nowrap">' + esc(b.until ? fmtDate(b.until) : T('permanent')) + '</td><td class="act"><button class="btn btn-small btn-outline" data-pnet="' + b.id + '">' + esc(T('Lift')) + '</button></td></tr>').join('') + '</tbody></table>' : '') + '</section>'
      + '<section class="panel"><div class="panel-head"><h2>' + esc(T('Login history')) + ' ' + d.logins.length + '</h2></div>' + (d.logins.length ? '<div class="table-wrap"><table class="t"><thead><tr><th>' + esc(T('When')) + '</th><th>IP</th><th>MAC</th><th>' + esc(T('Source')) + '</th><th>' + esc(T('Times')) + '</th></tr></thead><tbody>'
        + d.logins.map(x => '<tr><td class="nowrap">' + esc(fmtDate(x.at)) + '<span class="sub-line">' + esc(ago(x.last)) + '</span></td><td class="mono">' + esc(x.ip || '-') + '</td><td class="mono wrap">' + esc((x.mac || []).join(', ') || '-') + '</td><td>' + esc(x.src || '') + '</td><td>' + (x.n || 1) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="hint">' + esc(T('None recorded yet.')) + '</p>') + '</section>'
      + (d.detections.length ? '<section class="panel"><div class="panel-head"><h2>' + esc(T('PAC detections')) + ' ' + d.detections.length + '</h2><a class="btn btn-small btn-outline" href="#players/pac?status=&q=' + enc(d.name) + '">' + esc(T('Open in PAC')) + '</a></div></section>' : '');
    $$('#pacProf [data-pprof]').forEach(tr => tr.onclick = () => go('players/paclookup?q=' + enc(q) + '&type=' + enc(type) + '&name=' + enc(tr.dataset.pprof)));
    const banM = async kind => {
      const res = await modal({ title: kind === 'anticheat' ? T('PAC Anticheat ban (cheating)') : T('PAC Ban (other reason)'), confirm: T('Ban'), danger: true, stepUp: true,
        body: esc(T('The account is banned; with "IPs and MACs" also every IP address, MAC address and computer it used, so new accounts from there cannot sign in or play. The ban shows on the player\'s public PAC profile.')),
        fields: [{ name: 'reason', label: T('Reason'), placeholder: kind === 'anticheat' ? 'Aimbot, wallhack, Cheat Engine…' : 'Toxic chat, team killing…', max: 200 },
          { name: 'days', label: T('Days (empty: permanent)'), max: 5 }, { name: 'net', label: T('Also ban IPs and MACs'), type: 'select', options: [['yes', T('Yes')], ['no', T('No')]], value: 'yes' }],
        onSubmit: v => api('pac/pacban', { player: d.name, kind, reason: v.reason, days: v.days ? Number(v.days) : null, net: v.net !== 'no', code: v.code }) });
      if (res) { toast(T('Banned') + (res.netBans ? ' · ' + res.netBans + ' ' + T('net bans') : '')); route(); }
    };
    $('#pacBanAc').onclick = () => banM('anticheat'); $('#pacBanOther').onclick = () => banM('ban');
    if ($('#pacUnban')) $('#pacUnban').onclick = async () => { const r = await busy($('#pacUnban'), () => api('pac/unban', { player: d.name })); if (r) { toast(T('Unbanned') + ' · ' + r.liftedNetBans + ' ' + T('net bans lifted')); route(); } };
    $$('[data-pnet]').forEach(b => b.onclick = async () => { await busy(b, () => api('pac/netban/delete', { id: b.dataset.pnet })); route(); });
  }
  /* PAC Anticheat (pac.py, docs/PAC-PLAN.md) */
  const PAC_ACTION = { ban: 'tag-red', block: 'tag-gold', review: 'tag-blue', fixed: '' };
  async function pacView(gen, tools) {
    const st = params().get('status') ?? 'open', q = params().get('q') || '';
    page(T('Community'), 'PAC Anticheat', { lead: T('What PAC found in the game files, the game process and the settings of players. Signatures ban by themselves (permanent, account and machine, red line in the chat); everything else waits here for a decision.'), tools });
    const d = await api('pac?status=' + enc(st) + '&q=' + enc(q)); if (gen !== routeGen) return;
    const finding = f => `<span class="sub-line">${esc(f.kind)} <b>${esc(f.path || '')}</b>${f.detail ? ' · ' + esc(f.detail) : ''}${f.sha256 ? ` <span class="mono faint">${esc(f.sha256.slice(0, 12))}…</span>` : ''}</span>`;
    view.innerHTML = `<section class="panel"><div class="filters"><div class="seg s" role="group" aria-label="${esc(T('Status'))}">${[['open', T('Open')], ['confirmed', T('Confirmed')], ['cleared', T('Cleared')], ['', T('All')]].map(([k, l]) => `<button type="button" data-pst="${k}" aria-pressed="${st === k}">${esc(l)}${k === 'open' ? ' ' + d.open : ''}</button>`).join('')}</div>
      <form id="pacSearch" class="search"><input class="input s" name="q" value="${esc(q)}" placeholder="${esc(T('Player'))}"></form>
      <button class="btn btn-small btn-primary" type="button" id="pacBan">${esc(T('Permanent ban for cheating'))}</button></div>
      ${d.detections.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Received'))}</th><th>${esc(T('Player'))}</th><th>PAC</th><th>${esc(T('Details'))}</th><th></th></tr></thead><tbody>
      ${d.detections.map(x => `<tr><td class="nowrap">${esc(ago(x.at))}<span class="sub-line">${esc(fmtDate(x.at))}</span></td>
        <td class="nowrap"><button class="pname" data-player="${esc(x.player)}"><span>${esc(x.player)}</span></button><span class="sub-line faint">${esc(x.source || '')} ${esc(x.ip || '')}</span></td>
        <td class="nowrap"><span class="tag ${PAC_ACTION[x.action] || ''}">${esc(x.code)} · ${esc(x.action)}</span><span class="sub-line">${esc(x.layer)}${x.stage ? ' · ' + esc(x.stage) : ''}${x.signature ? ' · <b>' + esc(x.signature.name) + '</b>' : ''}</span></td>
        <td class="wrap">${x.findings.slice(0, 8).map(finding).join('')}${x.findings.length > 8 ? `<span class="sub-line faint">+${x.findings.length - 8}</span>` : ''}</td>
        <td class="act">${x.status === 'open' ? `<button class="btn btn-small btn-outline" data-pdet="${x.id}" data-to="cleared">${esc(T('False alarm'))}</button><button class="btn btn-small" data-pdet="${x.id}" data-to="confirmed">${esc(T('Confirm'))}</button>${x.action !== 'ban' ? `<button class="btn btn-small btn-primary" data-pban="${esc(x.player)}">${esc(T('Ban'))}</button>` : ''}`
          : `<span class="hint">${esc(x.status)} · ${esc(x.handledBy || '')}</span>${x.note ? `<span class="sub-line">${esc(x.note)}</span>` : ''}`}</td></tr>`).join('')}</tbody></table></div>`
        : empty(T('Nothing here'), esc(T('No PAC detections with this filter.')), 'shield')}</section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Signatures'))}</h2><button class="btn btn-small" type="button" id="pacSigAdd">${esc(T('Add signature'))}</button></div>
        <p class="hint">${esc(T('sha256: exact cheat file. module: DLL name loaded into the game. tool: running program (process name, part of it; window titles never ban). A match bans permanently: account, IPs, MACs and computer.'))}</p>
        <div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Type'))}</th><th>${esc(T('Value'))}</th><th>${esc(T('Name'))}</th><th>${esc(T('Added'))}</th><th></th></tr></thead><tbody>
        ${d.signatures.map(s => `<tr><td>${esc(s.kind)}</td><td class="mono wrap">${esc(s.value)}</td><td>${esc(s.name)}</td><td class="nowrap">${esc(s.by)} · ${esc(ago(s.at))}</td><td class="act"><button class="btn btn-small btn-outline" data-psig="${s.id}">${esc(T('Delete'))}</button></td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Hardware bans'))}</h2></div>
        ${d.hwbans.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Reason'))}</th><th>${esc(T('Machine'))}</th><th>${esc(T('Since'))}</th><th></th></tr></thead><tbody>
        ${d.hwbans.map(b => `<tr><td><button class="pname" data-player="${esc(b.player)}"><span>${esc(b.player)}</span></button></td><td class="wrap">${esc(b.reason)}</td><td class="mono">${esc(b.hwid.slice(0, 12))}…</td><td class="nowrap">${esc(b.by)} · ${esc(ago(b.at))}</td><td class="act"><button class="btn btn-small btn-outline" data-phw="${b.id}">${esc(T('Lift'))}</button></td></tr>`).join('')}</tbody></table></div>`
          : empty(T('Nothing here'), esc(T('No machine is banned.')), 'shield')}</section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Net bans (IP, MAC, computer)'))} ${d.netbans.length}</h2><a class="btn btn-small btn-outline" href="#players/paclookup">PAC Lookup</a></div>
        ${d.netbans.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Type'))}</th><th>${esc(T('Value'))}</th><th>${esc(T('Player'))}</th><th>${esc(T('Reason'))}</th><th>${esc(T('Until'))}</th><th></th></tr></thead><tbody>
        ${d.netbans.map(b => `<tr><td>${esc(b.kind.toUpperCase())}</td><td class="mono">${esc(b.kind === 'hw' ? b.value.slice(0, 16) + '…' : b.value)}</td><td><button class="pname" data-player="${esc(b.player)}"><span>${esc(b.player)}</span></button></td><td class="wrap">${esc(b.reason)}</td><td class="nowrap">${esc(b.until ? fmtDate(b.until) : T('permanent'))}</td><td class="act"><button class="btn btn-small btn-outline" data-pnet="${b.id}">${esc(T('Lift'))}</button></td></tr>`).join('')}</tbody></table></div>`
          : empty(T('Nothing here'), esc(T('No IP, MAC or computer is banned.')), 'shield')}</section>`;
    $$('[data-pst]').forEach(b => b.onclick = () => go('players/pac?status=' + b.dataset.pst + (q ? '&q=' + enc(q) : '')));
    $('#pacSearch').onsubmit = e => { e.preventDefault(); go('players/pac?status=' + st + '&q=' + enc(e.target.q.value.trim())); };
    $$('[data-pdet]').forEach(b => b.onclick = async () => {
      const res = await modal({ title: b.dataset.to === 'cleared' ? T('False alarm') : T('Confirm detection'), confirm: T('Save'), body: '', fields: [{ name: 'note', label: T('Note'), type: 'textarea', max: 300 }],
        onSubmit: v => api('pac/detection', { id: b.dataset.pdet, status: b.dataset.to, note: v.note || '' }) });
      if (res) route();
    });
    const banModal = async (player = '') => {
      const res = await modal({ title: T('Permanent ban for cheating'), confirm: T('Ban'), danger: true, stepUp: true,
        body: esc(T('Account and machine are banned for good, the jacket shows it and a red PAC line goes to the lobby chat.')),
        fields: [{ name: 'player', label: T('Player'), value: player, max: 40 }, { name: 'cheat', label: T('Cheat'), placeholder: 'Cheat Engine, aimbot, wallhack…', max: 80 }],
        onSubmit: v => api('pac/ban', { player: v.player, cheat: v.cheat, code: v.code }) });
      if (res) { toast(T('Banned')); route(); }
    };
    $('#pacBan').onclick = () => banModal();
    $$('[data-pban]').forEach(b => b.onclick = () => banModal(b.dataset.pban));
    $('#pacSigAdd').onclick = async () => {
      const res = await modal({ title: T('Add signature'), confirm: T('Add'),
        fields: [{ name: 'kind', label: T('Type'), type: 'select', options: [['tool', 'tool'], ['module', 'module'], ['sha256', 'sha256']], value: 'tool' }, { name: 'value', label: T('Value'), max: 80 }, { name: 'name', label: T('Name'), max: 80 }],
        onSubmit: v => api('pac/signature', v) });
      if (res) route();
    };
    $$('[data-psig]').forEach(b => b.onclick = async () => { await busy(b, () => api('pac/signature/delete', { id: b.dataset.psig })); route(); });
    $$('[data-phw]').forEach(b => b.onclick = async () => { await busy(b, () => api('pac/hwban/delete', { id: b.dataset.phw })); route(); });
    $$('[data-pnet]').forEach(b => b.onclick = async () => { await busy(b, () => api('pac/netban/delete', { id: b.dataset.pnet })); route(); });
    stamp();
  }

  /* Sanctions */
  async function sanctions(gen, tools) {
    const st = params().get('status') || 'active';
    page(T('Community'), T('Sanctions'), { lead: T('Bans and chat mutes from this console and from staff on play.aao285.gg.'), tools });
    const d = await api('sanctions?status=' + st); if (gen !== routeGen) return;
    const t = now();
    view.innerHTML = `<section class="panel"><div class="filters"><div class="seg s" role="group">${[['active', T('Active')], ['all', T('All history')]].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${v === st}">${esc(l)}</button>`).join('')}</div><span class="hint" data-c="ml-auto">${esc(plural(d.rows.length, 'entry'))}</span>${refreshIcon()}</div>
      ${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Kind'))}</th><th>${esc(T('Reason'))}</th><th>${esc(T('Issued by'))}</th><th>${esc(T('Issued'))}</th><th>${esc(T('Ends'))}</th><th>${esc(T('Status'))}</th><th></th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td><button class="pname" data-player="${esc(r.player)}"><span>${esc(r.player)}</span></button></td><td>${r.kind === 'mute' ? `<span class="tag tag-gold">${esc(T('Mute'))}</span>` : `<span class="tag tag-red">${esc(T('Ban'))}</span>`}</td><td class="wrap">${esc(r.reason || '-')}</td><td>${esc(r.by)}</td><td class="nowrap">${esc(fmtDate(r.at))}</td>
        <td class="nowrap">${r.until ? `${esc(fmtDate(r.until))}<span class="sub-line">${esc(r.until > t ? T('in {t}', { t: span(r.until - t) }) : T('ended'))}</span>` : `<span class="bad">${esc(T('Permanent'))}</span>`}</td>
        <td>${r.active ? `<span class="tag tag-red">${esc(T('Active'))}</span>` : r.until && r.until < t ? `<span class="tag">${esc(T('Expired'))}</span>` : `<span class="tag tag-green">${esc(T('Lifted'))}</span>`}</td>
        <td class="act">${r.active ? (r.kind === 'mute' ? `<button class="btn btn-small" data-unmute="${esc(r.player)}">${esc(T('Unmute'))}</button>` : `<button class="btn btn-small" data-unban="${esc(r.player)}">${esc(T('Lift ban'))}</button>`) : ''}</td></tr>`).join('')}</tbody></table></div>`
        : empty(st === 'active' ? T('No active sanctions') : T('No sanctions on record'), esc(st === 'active' ? T('Nobody is banned or muted right now.') : T('Bans and mutes from this console and from staff on play are listed here.')), 'shield')}</section>`;
    $$('[data-st]').forEach(b => b.onclick = () => go('players/sanctions?status=' + b.dataset.st));
    $$('[data-unban]').forEach(b => b.onclick = async () => { try { playerAction('unban', await api('player/' + enc(b.dataset.unban))); } catch (x) { fail(x); } });
    $$('[data-unmute]').forEach(b => b.onclick = async () => { try { playerAction('unmute', await api('player/' + enc(b.dataset.unmute))); } catch (x) { fail(x); } });
    stamp();
  }

  /* Tracker */
  async function trackerView(gen, tools) {
    page(T('Community'), T('Tracker'), { lead: T('What the game servers report to the stats tracker, newest first.'), tools });
    const d = await api('tracker'); if (gen !== routeGen) return;
    let sort = 'last', dir = -1, q = '';
    const val = (r, k) => k === 'last' ? (r.last?.at || 0) : k === 'kd' ? (r.deaths ? r.kills / r.deaths : r.kills) : k === 'name' ? r.name.toLowerCase() : r[k];
    const last = Math.max(0, ...d.rows.map(r => r.last?.at || 0));
    view.innerHTML = `<section class="figures"><div class="fig"><span class="label">${esc(T('Tracked players'))}</span><span class="v">${num(d.rows.length)}</span></div><div class="fig"><span class="label">${esc(T('Last report'))}</span><span class="v">${esc(ago(last || null))}</span></div>
        <div class="fig"><span class="label">${esc(T('Rounds tracked'))}</span><span class="v">${num(d.rows.reduce((a, r) => a + r.rounds, 0))}</span></div><div class="fig"><span class="label">${esc(T('Ranked from'))}</span><span class="v">${d.minPlayers ?? '-'}<small> ${esc(T('players'))}</small></span><span class="s">${esc(T('below that only time counts'))}</span></div></section>
      <section class="panel"><div class="filters"><label class="search">${svg(ICON.search)}<input class="input s" id="tq" type="search" placeholder="${esc(T('Search player'))}" aria-label="${esc(T('Search player'))}"></label><span data-c="ml-auto"></span>${refreshIcon()}</div><div id="tlist"></div></section>`;
    const COLS = [['name', T('Player')], ['score', T('Score'), 1], ['kills', T('Kills'), 1], ['deaths', T('Deaths'), 1], ['kd', 'K/D', 1], ['rounds', T('Rounds'), 1], ['seconds', T('Time'), 1], ['last', T('Last tracked')]];
    const paint = () => {
      const rows = d.rows.filter(r => !q || r.name.toLowerCase().includes(q)).sort((a, b) => { const x = val(a, sort), y = val(b, sort); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
      $('#tlist').innerHTML = rows.length ? `<div class="table-wrap"><table class="t"><thead><tr>${COLS.map(([k, l, r]) => `<th class="${r ? 'r' : ''}" ${k === sort ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" class="sort-h ${k === sort ? 'on' : ''}" data-dir="${k === sort ? (dir > 0 ? 'asc' : 'desc') : ''}" data-sort="${k}">${esc(l)}<span class="sort-ico"></span></button></th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => `<tr class="click" data-player="${esc(r.name)}" tabindex="0"><td><span class="pname"><span>${esc(r.name)}</span></span></td><td class="num warn">${num(r.score)}</td><td class="num ok">${num(r.kills)}</td><td class="num bad">${num(r.deaths)}</td><td class="num">${(r.deaths ? r.kills / r.deaths : r.kills).toFixed(2)}</td><td class="num">${num(r.rounds)}</td><td class="num">${hours(r.seconds)}</td>
        <td class="nowrap">${r.last ? `${esc(mapTitle(r.last.map))}<span class="sub-line">${esc(ago(r.last.at))}${r.last.server ? ' · ' + esc(r.last.server) : ''}</span>` : '<span class="faint">-</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : empty(q ? T('No players match') : T('Nothing tracked yet'), esc(q ? '' : T('Game servers post rounds to the tracker; players show up after their first tracked round.')), 'users');
    };
    $('#tq').oninput = e => { q = e.target.value.trim().toLowerCase(); paint(); };
    $('#tlist').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (!b) return; const k = b.dataset.sort; dir = k === sort ? -dir : k === 'name' ? 1 : -1; sort = k; paint(); $(`[data-sort="${k}"]`)?.focus(); });
    paint(); stamp();
  }

  /* Servers */
  document.addEventListener('click', async e => { if (!e.target.closest('#maintCancel')) return; await api('maintenance/cancel', {}); toast(T('Update cancelled')); route(); });
  VIEWS.servers = async gen => {
    page(T('Game'), T('Servers'), { lead: T('Our game servers (aac-game@<id> units), live control, logs and the registry of authorized community servers.'), tools: `<button class="btn btn-small" type="button" id="maintBtn">${esc(T('Announce update'))}</button><button class="btn btn-primary btn-small" type="button" id="newSrv">${esc(T('New server'))}</button>${refreshIcon()}` });
    $('#newSrv').onclick = newServer;
    // Update announcement (maintenance.py): countdown in game + in every launcher, no new matches, restart at the end
    $('#maintBtn').onclick = async () => {
      const res = await modal({ title: T('Announce update'), confirm: T('Announce'), danger: true,
        body: esc(T('Every game server shows the countdown in game (at the start, 5 min, 3 min, 1 min, 30 s, 10 s), every open launcher shows a bar, the lobby chat gets a line and matchmaking starts no new matches. At the end the public servers restart; a server hosting a ranked match restarts when its match is over.')),
        fields: [{ name: 'minutes', label: T('Minutes'), value: '5', max: 2 }, { name: 'note', label: T('Note (optional, shown to players)'), max: 120 },
          { name: 'restart', label: T('Restart the servers at the end'), type: 'select', options: [['yes', T('Yes')], ['no', T('No, only inform')]], value: 'yes' }],
        onSubmit: v => api('maintenance', { minutes: Number(v.minutes), note: v.note || '', restart: v.restart !== 'no' }) });
      if (res) { toast(T('Update announced')); route(); }
    };
    let firstLoad = true;
    const load = async passive => {
      const [d, reg] = await Promise.all([api('servers', undefined, { passive }), api('registry', undefined, { passive }).catch(() => ({ servers: [] }))]);
      const lives = await Promise.all(d.servers.map(s => s.control && s.state === 'active' ? api(`server/${s.id}/live`, undefined, { passive: true }).catch(() => null) : null));
      if (gen !== routeGen) return;
      badge('#navServers', d.servers.filter(s => s.state !== 'active').length);
      const mt = d.maintenance; const maintHtml = mt && !mt.done ? `<section class="panel maint-panel"><div class="panel-head"><h2>${esc(T('Update announced'))}: ${Math.floor(mt.secondsLeft / 60)}:${String(mt.secondsLeft % 60).padStart(2, '0')}</h2><button class="btn btn-small btn-outline" type="button" id="maintCancel">${esc(T('Cancel'))}</button></div><p class="hint">${esc(mt.restart ? T('The servers restart at the end.') : T('Players are only informed.'))}${mt.note ? ' · ' + esc(mt.note) : ''}</p></section>` : '';
      view.innerHTML = maintHtml + `${d.servers.length ? `<div class="srv-grid">${d.servers.map((s, i) => { const L = lives[i], max = s.maxPlayers || L?.maxPlayers; return `<article class="srv ${s.state === 'active' ? '' : 'down'}">
        <div class="srv-shot">${mapImg(s.map)}<div class="shot-tags"><span class="tags">${classTag(s)}<span class="tag">${esc(s.id)}</span></span>${stateText(s.state)}</div><span class="map-name">${esc(mapTitle(L?.map || s.map) || '-')}</span></div>
        <div class="srv-body"><div class="srv-name" title="${esc(s.name || s.id)}">${esc(s.name || s.id)}</div>
        <div class="meta"><div><span class="label">${esc(T('Players'))}</span><span class="mono">${num(s.players)}${max ? ' / ' + max : ''}</span></div><div><span class="label">${esc(T('Round'))}</span><span class="mono" title="${esc(T('Time left in the round'))}">${L && L.remainingTime != null ? mmss(L.remainingTime) : '-'}</span></div><div><span class="label">${esc(T('On list'))}</span><span class="mono ${s.listed ? 'ok' : 'bad'}">${esc(s.listed ? T('Yes') : T('No'))}</span></div></div>
        ${max ? `<span class="meter ${s.players >= max ? 'full' : ''}"><span data-w="${pct(s.players, max)}"></span></span>` : ''}
        <span class="hint">${s.since && s.state === 'active' ? esc(T('Since {t}', { t: s.since })) : esc(T('Not running'))}${s.address ? ` · <span class="mono">${esc(s.address)}</span>` : ''}</span>
        <div class="actions">${s.control && (s.state === 'active' || s.listed) ? `<button class="btn btn-small btn-primary" data-ctl="${esc(s.id)}">${esc(T('Control'))}</button>` : ''}${s.state === 'active' ? `<button class="btn btn-small" data-srv="${esc(s.id)}" data-a="restart">${esc(T('Restart'))}</button><button class="btn btn-small btn-danger" data-srv="${esc(s.id)}" data-a="stop">${esc(T('Stop'))}</button>` : `<button class="btn btn-small btn-primary" data-srv="${esc(s.id)}" data-a="start">${esc(T('Start'))}</button>`}
          <button class="btn btn-small btn-outline" data-log="${esc(s.unit)}">${esc(T('Logs'))}</button><button class="btn btn-small btn-ghost" data-srv="${esc(s.id)}" data-a="remove" data-c="ml-auto">${esc(T('Remove'))}</button></div></div></article>`; }).join('')}</div>`
        : `<section class="panel">${empty(T('No game servers'), T('Servers are {u} units configured in {f}. Create the first one with New server.', { u: '<span class="mono">aac-game@&lt;id&gt;</span>', f: '<span class="mono">/opt/aac/servers/&lt;id&gt;.env</span>' }), 'server')}</section>`}
        <div class="cols cols-2">
        <section class="panel"><div class="panel-head"><h2>${esc(T('Platform services'))}</h2></div><p class="hint" data-c="m0">${esc(T('Read-only. Only game servers can be controlled from here, through the whitelisted aac-control helper.'))}</p>
          <div class="table-wrap"><table class="t"><tbody>${d.services.map(x => `<tr><td class="mono strong">${esc(x.unit)}</td><td>${stateText(x.state)}</td><td class="act">${/^aac-(launcher|control)/.test(x.unit) ? `<button class="btn btn-small btn-outline" data-log="${esc(x.unit.replace('.path', ''))}">${esc(T('Logs'))}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>
        <section class="panel"><div class="panel-head"><h2>${esc(T('Authorized servers'))}<span class="hint">${esc(plural(reg.servers.length, 'server'))}</span></h2><button class="btn btn-small btn-gold-soft" type="button" id="authSrv">${esc(T('Authorize a server'))}</button></div>
          <p class="hint" data-c="m0">${esc(T('Community servers with their own key: they show as Authorized and their stats count (docs/SERVER-CLASSES.md).'))}</p>
          ${reg.servers.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Name'))}</th><th>${esc(T('Operator'))}</th><th>${esc(T('Added'))}</th><th>${esc(T('Status'))}</th></tr></thead><tbody>${reg.servers.map(x => `<tr><td class="strong">${esc(x.name)}</td><td>${esc(x.operator || '-')}</td><td class="nowrap">${esc(fmtDay(x.added))}</td><td>${x.revoked ? `<span class="tag tag-red">${esc(T('Revoked'))}</span>` : `<span class="tag tag-blue">${esc(T('Authorized'))}</span>`}</td></tr>`).join('')}</tbody></table></div>` : empty(T('No authorized servers'), '', 'shield', true)}</section></div>`;
      $$('[data-srv]').forEach(b => b.onclick = () => serverAction(b.dataset.srv, b.dataset.a));
      $$('[data-ctl]').forEach(b => b.onclick = () => openServer(b.dataset.ctl));
      $$('[data-log]').forEach(b => b.onclick = () => logViewer(b.dataset.log, d));
      $('#authSrv').onclick = authorizeServer;
      stamp();
      if (firstLoad) { firstLoad = false; const c = params().get('control'); if (c && d.servers.some(s => s.id === c)) openServer(c); }
    };
    await load(false); every(20000, () => load(true));
  };
  async function serverAction(id, a) {
    const I = `<b>${esc(id)}</b>`;
    const text = { start: [T('Start server'), T('Start {id}?', { id: I }), T('Start'), false], stop: [T('Stop server'), T('Stop {id}? Players on it are disconnected.', { id: I }), T('Stop server'), true], restart: [T('Restart server'), T('Restart {id}? Players on it are disconnected and the round restarts.', { id: I }), T('Restart'), true], remove: [T('Remove server'), T('Stop {id} and delete its configuration? Type the server id to confirm.', { id: I }), T('Remove'), true] }[a];
    const r = await modal({
      title: text[0], body: text[1], confirm: text[2], danger: text[3], fields: a === 'remove' ? [{ name: 'confirm', label: T('Server id'), placeholder: id, required: true }] : [],
      onSubmit: v => { if (a === 'remove' && v.confirm !== id) throw new ApiError(T('The id does not match.'), 400); return api(`server/${id}/${a}`, {}); }
    });
    if (r) { toast(T('{a} queued for {id}. The list updates in a few seconds.', { a: text[2], id })); setTimeout(route, 3500); }
  }
  async function newServer() {
    const r = await modal({
      title: T('New game server'), confirm: T('Create and start'), body: T('Creates {u} through the control helper and starts it. It appears on the server list once it answers.', { u: '<span class="mono">aac-game@&lt;id&gt;</span>' }),
      fields: [{ name: 'id', label: T('Server id'), placeholder: 'pl3', hint: T('2 to 12 lowercase letters or digits'), required: true, max: 12 },
      { name: 'map', label: T('Map package'), value: 'Urban_Assault', hint: T('Package name, e.g. Urban_Assault, Pipeline, Bridge'), required: true, max: 40 },
      { name: 'name', label: T('Name on the server list'), value: 'AAO285 #3 · Urban Assault', required: true, max: 60 }],
      onSubmit: v => {
        if (!/^[a-z0-9]{2,12}$/.test(v.id)) throw new ApiError(T('Server id: 2 to 12 lowercase letters or digits.'), 400);
        return api('servers', { id: v.id, map: v.map.trim(), name: v.name.trim() });
      }
    });
    if (r) { toast(T('Server {id} queued. It shows up here in a few seconds.', { id: r.id })); setTimeout(route, 4000); }
  }
  async function authorizeServer() {
    const r = await modal({
      title: T('Authorize a server'), confirm: T('Create key'), stepUp: true, size: 'mid', body: esc(T('Creates a server key for a community server. Its operator puts the key in the server configuration; the server then shows as Authorized and its stats count. The key is shown once.')),
      fields: [{ name: 'name', label: T('Server name'), required: true, max: 60 }, { name: 'operator', label: T('Operator (person or clan)'), max: 60 }],
      onSubmit: v => api('registry', { name: v.name.trim(), operator: v.operator.trim(), code: v.code })
    });
    if (r && r.key) { await showSecret(T('Server key'), esc(T('Give this key to the server operator over a private channel. Only its hash is stored.')), r.key); route(); }
  }
  /* Server control drawer: live players, kick/ban, broadcast, map, round rules, saved settings, bans
     (aa-server.mjs control channel through /api/admin/server/<id>/...; every action lands in the audit log). */
  let srvId = null, srvTab = 'live', srvTimer = null;
  function closeServer() { clearInterval(srvTimer); srvTimer = null; srvId = null; closeDrawer(); const p = params(); if (p.get('control')) { p.delete('control'); setParams(Object.fromEntries(p)); } }
  async function openServer(id, tab) {
    closeDrawer(); srvId = id; srvTab = tab || srvTab || 'live'; closeAnyDrawer = closeServer;
    const host = $('#drawerHost');
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(T('Server'))} ${esc(id)}"><div class="drawer-body"><div class="skeleton">${'<i></i>'.repeat(7)}</div></div></aside>`;
    for (const c of $$('[data-close]', host)) c.onclick = closeServer;
    srvId = id; setParams({ ...Object.fromEntries(params()), control: id });
    const load = async passive => {
      let d; try { d = await api(`server/${id}/live`, undefined, { passive }); }
      catch (e) { if (e.status === 401) return; if (srvId === id && $('.drawer-body', host)) $('.drawer-body', host).innerHTML = `<div class="alert"><span class="t">${esc(T('No answer'))}</span><span class="d">${esc(e.message)}</span></div><div><button class="btn btn-outline btn-small" type="button" data-close>${esc(T('Close'))}</button></div>`; for (const c of $$('[data-close]', host)) c.onclick = closeServer; return; }
      if (srvId !== id || !$('#drawerHost').innerHTML) return clearInterval(srvTimer);
      if (passive && (host.querySelector('.drawer :focus:is(input,select,textarea)') || modalOpen)) return; // do not repaint under the typing admin
      renderServer(id, d);
    };
    await load(false); clearInterval(srvTimer); srvTimer = setInterval(() => load(true), 5000);
  }
  async function srvCmd(id, body, btn, okText) {
    try { const r = await busy(btn, () => api(`server/${id}/command`, body)); toast(r && r.note ? `${okText}. ${r.note}` : okText); return r; }
    catch (e) { fail(e); return null; }
  }
  function renderServer(id, d) {
    const host = $('#drawerHost'), ps = d.players || [], set = d.settings || {}, maps = d.maps || [];
    const TABS = [['live', T('Players') + ' ' + ps.length], ['game', T('Map & rules')], ['settings', T('Saved settings')], ['bans', T('Bans') + (d.bans.length ? ' ' + d.bans.length : '')]];
    const mapOpts = (sel, blank) => `${blank ? `<option value="">${esc(blank)}</option>` : ''}${maps.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${esc(mapTitle(m))}</option>`).join('')}`;
    const teams = { 0: T('Assault'), 1: T('Defense'), assault: T('Assault'), defense: T('Defense'), spectator: T('Spectator') };
    const body = {
      live: () => `<form class="box" id="sayForm"><h3>${esc(T('Message to the server'))}</h3><div class="row"><input class="input s grow" name="text" maxlength="200" placeholder="${esc(T('Shown in game to every player with the [Admin] tag'))}" aria-label="${esc(T('Message to the server'))}" required><button class="btn btn-primary btn-small" type="submit">${esc(T('Send'))}</button></div></form>
        ${ps.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Team'))}</th><th class="r">${esc(T('Honor'))}</th><th class="r">${esc(T('Score'))}</th><th class="r">${esc(T('Ping'))}</th><th></th></tr></thead><tbody>${ps.map(p => `<tr>
          <td><button class="pname" data-player="${esc(p.name)}"><span>${esc(p.name)}</span></button> ${p.admin ? '<span class="tag tag-admin">Admin</span>' : ''}</td><td>${esc(teams[p.team] ?? p.team ?? '-')}</td><td class="num info">${num(p.honor)}</td><td class="num">${num(p.score)}</td><td class="num">${num(p.ping)}</td>
          <td class="act"><button class="btn btn-xs" data-kick="${esc(p.name)}">${esc(T('Kick'))}</button><button class="btn btn-xs btn-danger" data-ban="${esc(p.name)}">${esc(T('Ban'))}</button></td></tr>`).join('')}</tbody></table></div>`
          : empty(T('Nobody on the server'), esc(T('Players appear here a few seconds after they join.')), 'users')}`,
      game: () => `<div class="box"><h3>${esc(T('Change mission'))}</h3><p>${esc(T('Players get a 10-second warning, then the server restarts on the new map (about 30 s) and they rejoin. The map is saved as the start map. (Live map travel is off: browser clients crash during it.)'))}</p>
          <div class="row"><select class="input s grow" id="mapNow" aria-label="${esc(T('Map'))}">${mapOpts(d.map)}</select><button class="btn btn-primary btn-small" id="mapGo" type="button">${esc(T('Change map'))}</button><button class="btn btn-small btn-outline" id="mapRestart" type="button">${esc(T('Restart map'))}</button></div></div>
        <form class="box" id="rulesForm"><h3>${esc(T('Round rules'))}</h3><p>${esc(T('Applied from the next round and saved for the next start.'))}</p>
          <div class="row"><label class="field grow"><span class="label">${esc(T('Round time (minutes)'))}</span><input class="input s" name="timelimit" type="number" min="1" max="60" value="${esc(d.timeLimit ?? '')}"></label>
          <label class="field grow"><span class="label">${esc(T('Rounds per match'))}</span><input class="input s" name="rounds" type="number" min="1" max="20" value="${esc(d.roundsPerMatch ?? '')}"></label></div>
          <div><button class="btn btn-primary btn-small" type="submit">${esc(T('Apply'))}</button></div></form>
        <div class="box"><h3>${esc(T('In-game admin'))}</h3><p>${T('Staff accounts (Game Admin and up) are logged in as server admin automatically when they join. In the game console: {a}, then {b}; {c} shows the [Admin] tag.', { a: '<span class="mono">adminlogin &lt;password&gt;</span>', b: '<span class="mono">admin &lt;command&gt;</span>', c: '<span class="mono">say</span>' })}</p><div><button class="btn btn-small btn-outline" id="showPw" type="button">${esc(T('Show admin password'))}</button></div></div>`,
      settings: () => `<form class="box" id="setForm"><h3>${esc(T('Saved settings'))}</h3><p>${T('Stored in {f} and used when the server starts (restart to apply name, map and rotation).', { f: `<span class="mono">/opt/aac/servers/${esc(id)}.json</span>` })}</p>
          <label class="field"><span class="label">${esc(T('Name on the server list'))}</span><input class="input" name="name" maxlength="60" value="${esc(set.name || d.name)}"></label>
          <label class="field"><span class="label">${esc(T('Start map'))}</span><select class="input" name="map">${mapOpts(set.map || '', T('Map from the .env file'))}</select></label>
          <div class="field"><span class="label">${esc(T('Map rotation'))}</span><span class="hint">${esc(T('Two or more maps: the server moves to the next one after each match. Browser players do not survive that map travel yet, so keep it empty for now. None: stays on the start map.'))}</span>
            <div class="row">${maps.map(m => `<label class="check"><input type="checkbox" name="rot" value="${esc(m)}" ${(set.mapRotation || []).includes(m) ? 'checked' : ''}> ${esc(mapTitle(m))}</label>`).join('')}</div></div>
          <div class="row"><label class="field grow"><span class="label">${esc(T('Round time (minutes)'))}</span><input class="input s" name="timeLimit" type="number" min="1" max="60" value="${esc(set.timeLimit ?? '')}"></label>
          <label class="field grow"><span class="label">${esc(T('Rounds per match'))}</span><input class="input s" name="roundsPerMatch" type="number" min="1" max="20" value="${esc(set.roundsPerMatch ?? '')}"></label></div>
          <div class="row"><button class="btn btn-primary btn-small" type="submit">${esc(T('Save'))}</button><button class="btn btn-small btn-outline" type="button" id="setRestart">${esc(T('Restart server now'))}</button></div></form>`,
      bans: () => d.bans.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Until'))}</th><th>${esc(T('Reason'))}</th><th>${esc(T('By'))}</th><th></th></tr></thead><tbody>${d.bans.map(b => `<tr><td class="strong">${esc(b.name)}</td><td class="nowrap">${b.until ? esc(fmtDate(b.until)) : esc(T('Permanent'))}</td><td class="wrap">${esc(b.reason || '')}</td><td>${esc(b.by || '')}</td>
          <td class="act"><button class="btn btn-xs btn-outline" data-unban="${esc(b.name)}">${esc(T('Unban'))}</button></td></tr>`).join('')}</tbody></table></div>` : empty(T('No server bans'), esc(T('Players banned here cannot join this server. Account bans (Players) block the whole launcher.')), 'shield')
    };
    const left = d.remainingTime != null ? ' · ' + T('{t} left', { t: mmss(d.remainingTime) }) : '';
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="sName">
      <div class="drawer-head">${thumb(d.map)}<div class="who"><h2 id="sName">${esc(d.title || mapTitle(d.map))}</h2>
        <div class="tags">${classTag({ class: d.class?.class || d.class, classLabel: d.class?.label, tracked: d.class?.tracked })}<span class="tag">${esc(id)}</span>${d.class?.tracked ? `<span class="tag tag-green">${esc(T('Stats tracked'))}</span>` : ''}</div>
        <div class="meta"><span>${esc(d.name)}</span><span class="mono">${esc(T('{n} players', { n: num(ps.length) + (d.maxPlayers ? '/' + d.maxPlayers : '') }))}${esc(left)}</span>${d.address ? `<span class="mono">${esc(d.address)}</span>` : ''}</div>
        ${d.class?.reasons?.length ? `<span class="hint">${esc(T('Modded'))}: ${esc(d.class.reasons.join('; '))}</span>` : ''}</div>
        <button class="btn btn-outline btn-small" data-close type="button">${esc(T('Close'))}</button></div>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === srvTab}">${esc(l)}</button>`).join('')}</div>
      <div class="drawer-body" role="tabpanel">${body[srvTab]()}</div></aside>`;
    const D = $('.drawer', host), reload = () => openServer(id, srvTab);
    for (const c of $$('[data-close]', host)) c.onclick = closeServer;
    $('.tabs', D).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; srvTab = b.dataset.tab; renderServer(id, d); $(`.tabs [data-tab="${srvTab}"]`, $('#drawerHost'))?.focus(); };
    $('#sayForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target; const text = f.text.value.trim(); if (!text) return; if (await srvCmd(id, { action: 'say', text }, $('button', f), T('Message sent'))) f.text.value = ''; });
    $$('[data-kick]', D).forEach(b => b.onclick = async () => {
      const r = await modal({ title: T('Kick player'), body: T('Kick {name} from the server? They can join again.', { name: `<b>${esc(b.dataset.kick)}</b>` }), confirm: T('Kick'), danger: true,
        fields: [{ name: 'reason', label: T('Reason (shown to the player)'), max: 120 }], onSubmit: v => api(`server/${id}/command`, { action: 'kick', name: b.dataset.kick, reason: v.reason }) });
      if (r) { toast(T('{name} kicked', { name: b.dataset.kick })); reload(); } });
    $$('[data-ban]', D).forEach(b => b.onclick = async () => {
      const r = await modal({ title: T('Ban from this server'), body: T('Kick {name} and keep them off this server.', { name: `<b>${esc(b.dataset.ban)}</b>` }), confirm: T('Ban'), danger: true,
        fields: [{ name: 'hours', label: T('Length'), type: 'select', value: '24', options: [['1', T('1 hour')], ['24', T('24 hours')], ['168', T('7 days')], ['720', T('30 days')], ['0', T('Permanent')]] }, { name: 'reason', label: T('Reason'), required: true, max: 120 }],
        onSubmit: v => api(`server/${id}/command`, { action: 'ban', name: b.dataset.ban, reason: v.reason, hours: Number(v.hours) }) });
      if (r) { toast(T('{name} banned from {id}', { name: b.dataset.ban, id })); reload(); } });
    $$('[data-unban]', D).forEach(b => b.onclick = async () => { const ok = await confirmAction(T('Unban'), T('Let {name} join this server again?', { name: `<b>${esc(b.dataset.unban)}</b>` }), T('Unban'), false); if (ok && await srvCmd(id, { action: 'unban', name: b.dataset.unban }, b, T('{name} unbanned', { name: b.dataset.unban }))) reload(); });
    $('#mapGo', D)?.addEventListener('click', async e => { const m = $('#mapNow', D).value; const ok = await confirmAction(T('Change mission'), T('Restart the server on {m}? Players get a 10-second warning and rejoin.', { m: `<b>${esc(mapTitle(m))}</b>` }), T('Change map'), false); if (ok && await srvCmd(id, { action: 'map', map: m }, e.target, T('Map change started'))) setTimeout(reload, 4000); });
    $('#mapRestart', D)?.addEventListener('click', async e => { const ok = await confirmAction(T('Restart map'), esc(T('Restart the current map? Players get a 10-second warning and rejoin after about 30 seconds.')), T('Restart map'), true); if (ok) await srvCmd(id, { action: 'restartmap' }, e.target, T('Map restarting')); });
    $('#rulesForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, btn = $('[type=submit]', f);
      if (f.timelimit.value && await srvCmd(id, { action: 'timelimit', value: Number(f.timelimit.value) }, btn, T('Round time set')) === null) return;
      if (f.rounds.value) await srvCmd(id, { action: 'rounds', value: Number(f.rounds.value) }, btn, T('Rounds per match set')); });
    $('#showPw', D)?.addEventListener('click', async () => { const r = await modal({ title: T('Server admin password'), body: esc(T('For the in-game console only. Never share it: staff accounts do not need it.')), confirm: T('Show'), stepUp: true, onSubmit: v => api(`server/${id}/adminpassword`, { code: v.code }) });
      if (r && r.password) showSecret(T('Server admin password'), T('{c} in the game console on {id}:', { c: '<span class="mono">adminlogin &lt;password&gt;</span>', id: `<b>${esc(id)}</b>` }), r.password); });
    $('#setForm', D)?.addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
      const body = { action: 'settings', name: f.name.value.trim(), map: f.map.value, mapRotation: $$('input[name=rot]:checked', f).map(x => x.value), timeLimit: f.timeLimit.value, roundsPerMatch: f.roundsPerMatch.value };
      if (await srvCmd(id, body, $('[type=submit]', f), T('Settings saved'))) reload(); });
    $('#setRestart', D)?.addEventListener('click', () => serverAction(id, 'restart'));
  }
  function logViewer(unit, d) {
    const units = [['aac-launcher', 'aac-launcher (backend)'], ['aac-control', 'aac-control (helper)'], ...d.servers.map(s => [s.unit, `${s.unit} · ${s.name || s.id}`])];
    let lines = 300, filter = '', timer = null, raw = [];
    const host = $('#modalHost'), prevFocus = document.activeElement;
    modalOpen = true;
    host.innerHTML = `<div class="overlay"><div class="window modal wide" role="dialog" aria-modal="true" aria-labelledby="lgT">
      <div class="row between"><h2 id="lgT">${esc(T('Logs'))}</h2><button class="btn btn-outline btn-small" type="button" data-x>${esc(T('Close'))}</button></div>
      <div class="filters">${pick({ id: 'lgUnit', value: unit, options: units.map(([v, l]) => ({ v, t: l })), aria: T('Service') })}
        <div class="seg s" id="lgLines">${[200, 300, 1000].map(n => `<button type="button" data-n="${n}" aria-pressed="${n === lines}">${esc(plural(n, 'line'))}</button>`).join('')}</div>
        <label class="search grow">${svg(ICON.search)}<input class="input s" id="lgFilter" type="search" placeholder="${esc(T('Highlight / filter text'))}" aria-label="${esc(T('Filter'))}"></label>
        <label class="check"><input type="checkbox" id="lgFollow"> ${esc(T('Follow'))}</label><button class="btn btn-small" type="button" id="lgLoad">${esc(T('Reload'))}</button></div>
      <pre class="log" id="lgOut" tabindex="0">${esc(T('Loading...'))}</pre><span class="hint" id="lgInfo"></span></div></div>`;
    const out = $('#lgOut'), curUnit = () => $('[data-pick="lgUnit"]').dataset.value;
    const paint = () => {
      const f = filter.toLowerCase(), rows = f ? raw.filter(l => l.toLowerCase().includes(f)) : raw;
      const re = f ? new RegExp(filter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
      out.innerHTML = rows.length ? rows.map(l => { let h = esc(l); if (re) h = h.replace(re, m => `<mark>${m}</mark>`); return /error|fail|exception|traceback|fatal/i.test(l) ? `<span class="e">${h}</span>` : /warn/i.test(l) ? `<span class="w">${h}</span>` : h; }).join('\n')
        : esc(raw.length ? T('No lines match the filter.') : T('No log lines. On a machine without systemd (local development) this stays empty.'));
      out.scrollTop = out.scrollHeight;
      $('#lgInfo').textContent = `${rows.length} / ${raw.length} · ${curUnit()} · ${fmtTime(now())}`;
    };
    const load = async passive => { try { raw = (await api(`logs/${curUnit()}?lines=${lines}`, undefined, { passive })).lines; paint(); } catch (e) { if (e.status !== 401) out.textContent = e.message; } };
    const close = () => { clearInterval(timer); host.innerHTML = ''; modalOpen = false; removeEventListener('keydown', onKey, true); prevFocus?.focus?.(); };
    const onKey = e => { if (e.key === 'Escape' && !e.target.closest('.pick')) { e.stopPropagation(); close(); } };
    addEventListener('keydown', onKey, true);
    $('[data-x]', host).onclick = close;
    $('.overlay', host).addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) close(); });
    host.addEventListener('pick', () => load(false), { once: false });
    $('#lgLoad').onclick = () => load(false);
    $('#lgLines').onclick = e => { const b = e.target.closest('button'); if (!b) return; lines = +b.dataset.n; for (const x of $$('#lgLines button')) x.setAttribute('aria-pressed', String(x === b)); load(false); };
    $('#lgFilter').oninput = e => { filter = e.target.value; paint(); };
    $('#lgFollow').onchange = e => { clearInterval(timer); if (e.target.checked) timer = setInterval(() => { if (!host.innerHTML) return clearInterval(timer); load(true); }, 4000); };
    load(false); $('#lgFilter').focus();
  }

  /* Bug reports (bugs.py through /api/admin/bugs, docs/BUG-REPORTS.md) */
  // Suggestions (suggestions.py): "Suggest a change" from the launcher's right edge. Status, public answer, hide, delete.
  const IDEA_ST = { new: 'New', under_review: 'Under review', planned: 'Planned', in_progress: 'In progress', done: 'Done', declined: 'Declined' };
  const IDEA_CATS = { launcher: 'Launcher', game: 'Game', maps: 'Maps', matchmaking: 'Matchmaking', website: 'Website', community: 'Community', other: 'Other' };
  const ideaSt = s => `<span class="tag idea-st ist-${esc(s)}">${esc(T(IDEA_ST[s] || s))}</span>`;
  VIEWS.ideas = async gen => {
    const p = params();
    const f = { status: p.get('status') || '', category: p.get('category') || '', sort: p.get('sort') || 'new', q: p.get('q') || '' };
    page(T('Support'), T('Suggestions'), { lead: T('Ideas players send with Suggest a change in the launcher, with their votes. Set a status and answer: the author sees it in the launcher.'), tools: refreshIcon() });
    const TABS = [['', T('All')], ...Object.entries(IDEA_ST).map(([v, l]) => [v, T(l)])];
    view.innerHTML = `<section class="panel idea-shell">
      <div class="seg s" role="tablist" aria-label="${esc(T('Status'))}">${TABS.map(([v, l]) => `<button type="button" role="tab" data-ist="${v}" aria-selected="${v === f.status}">${esc(l)} <span class="n" data-in="${v || 'all'}"></span></button>`).join('')}</div>
      <div class="filters"><label class="search">${svg(ICON.search)}<input class="input s" id="iq" type="search" placeholder="${esc(T('Search title, text or author'))}" value="${esc(f.q)}" aria-label="${esc(T('Search suggestions'))}"></label>
        ${pick({ id: 'icat', label: T('Category'), value: f.category, options: [{ v: '', t: T('All') }, ...Object.entries(IDEA_CATS).map(([v, t]) => ({ v, t: T(t) }))] })}
        ${pick({ id: 'isort', label: T('Sort'), value: f.sort, options: [{ v: 'new', t: T('Newest') }, { v: 'top', t: T('Most votes') }] })}</div>
      <div class="idea-list" id="ilist"><div class="skeleton">${'<i></i>'.repeat(6)}</div></div></section>`;
    const load = async (passive = false) => {
      setParams({ status: f.status, category: f.category, sort: f.sort === 'new' ? '' : f.sort, q: f.q });
      const d = await api('ideas?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString(), undefined, { passive }); if (gen !== routeGen) return;
      for (const el of $$('[data-in]')) el.textContent = d.counts[el.dataset.in] || '';
      badge('#navIdeas', d.counts.new);
      $('#ilist').innerHTML = d.items.length ? d.items.map(s => `<article class="idea-card ${s.hidden ? 'is-hidden' : ''}" data-id="${s.id}">
          <div class="idea-votes" title="${esc(T('Votes'))}"><b>${s.votes}</b><span>${esc(T('votes'))}</span></div>
          <div class="idea-body">
            <div class="idea-top"><span class="strong">#${s.id} ${esc(s.title)}</span>${ideaSt(s.status)}<span class="tag">${esc(T(IDEA_CATS[s.category] || s.category))}</span>${s.hidden ? `<span class="tag tag-red">${esc(T('Hidden'))}</span>` : ''}</div>
            <p class="idea-text">${esc(s.text)}</p>
            <div class="hint"><a class="pname" href="#players?open=${enc(s.author)}"><span>${esc(s.author)}</span></a> · <span title="${esc(fmtDate(s.at))}">${esc(ago(s.at))}</span>${s.answerBy ? ` · ${esc(T('answered by {n}', { n: s.answerBy }))}` : ''}</div>
            <div class="idea-edit">
              <select class="input s" data-ifield="status" aria-label="${esc(T('Status'))}">${Object.entries(IDEA_ST).map(([v, l]) => `<option value="${v}" ${v === s.status ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
              <textarea class="input s" data-ifield="answer" rows="2" maxlength="1000" placeholder="${esc(T('Public answer to the author and the players (optional)'))}">${esc(s.answer || '')}</textarea>
              <div class="row gap"><button class="btn btn-xs btn-primary" type="button" data-isave>${esc(T('Save'))}</button>
                <button class="btn btn-xs btn-outline" type="button" data-ihide="${s.hidden ? '0' : '1'}">${esc(s.hidden ? T('Show again') : T('Hide'))}</button>
                <button class="btn btn-xs btn-ghost danger" type="button" data-idel>${esc(T('Delete'))}</button></div>
            </div></div></article>`).join('')
        : empty(f.q || f.category || f.status ? T('No suggestions match') : T('No suggestions yet'), esc(T('Ideas from Suggest a change in the launcher land here.')), 'inbox');
      stamp();
    };
    const fail = e => { if (e.status !== 401) toast(e.message, true); };
    const shell = $('.idea-shell');
    shell.addEventListener('click', async e => {
      const tab = e.target.closest('[data-ist]'); if (tab) { f.status = tab.dataset.ist; for (const b of $$('[data-ist]')) b.setAttribute('aria-selected', String(b === tab)); return load().catch(fail); }
      const card = e.target.closest('.idea-card'); if (!card) return; const id = card.dataset.id;
      const save = e.target.closest('[data-isave]'), hide = e.target.closest('[data-ihide]'), del = e.target.closest('[data-idel]');
      if (save) { const r = await busy(save, () => api('idea/' + id, { status: $('[data-ifield=status]', card).value, answer: $('[data-ifield=answer]', card).value })).catch(fail); if (r) { toast(T('Suggestion #{n} saved', { n: id })); load().catch(fail); } }
      if (hide) { const r = await busy(hide, () => api('idea/' + id, { hidden: hide.dataset.ihide === '1' })).catch(fail); if (r) load().catch(fail); }
      if (del) { if (!await confirmAction(T('Delete suggestion'), T('Delete #{n} with its votes? This cannot be undone.', { n: id }), T('Delete'), true)) return; const r = await busy(del, () => api('idea/' + id + '/delete', {})).catch(fail); if (r) { toast(T('Deleted')); load().catch(fail); } }
    });
    shell.addEventListener('pick', e => { if (e.detail.id === 'icat') f.category = e.detail.value; if (e.detail.id === 'isort') f.sort = e.detail.value; load().catch(fail); });
    let qt; $('#iq').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { f.q = e.target.value.trim(); load().catch(fail); }, 300); });
    await load();
    every(30000, () => load(true));
  };
  // Honor claims (honor_claims.py, owner 14 Nov 2026): AATracker history asked for by players whose stats did not
  // sync. Check the screenshot and the AATracker profile, then Link (live, no restart) or Reject with a note.
  VIEWS.honor = async gen => {
    const p = params(); const f = { status: p.get('status') === 'all' ? '' : (p.get('status') || 'pending') };
    page(T('Support'), T('Honor claims'), { lead: T('Players whose AATracker.net stats did not sync send their AATracker nickname and a screenshot from the game. Link adds the AATracker numbers to their account at once.'), tools: refreshIcon() });
    const TABS = [['pending', T('Waiting')], ['linked', T('Linked')], ['rejected', T('Rejected')], ['', T('All')]];
    view.innerHTML = `<section class="panel idea-shell hc-shell">
      <div class="seg s" role="tablist" aria-label="${esc(T('Status'))}">${TABS.map(([v, l]) => `<button type="button" role="tab" data-hst="${v}" aria-selected="${v === f.status}">${esc(l)} <span class="n" data-hn="${v || 'all'}"></span></button>`).join('')}</div>
      <div class="idea-list" id="hlist"><div class="skeleton">${'<i></i>'.repeat(4)}</div></div></section>`;
    const ST = { pending: T('Waiting'), linked: T('Linked'), rejected: T('Rejected') };
    const load = async (passive = false) => {
      setParams({ status: f.status === 'pending' ? '' : (f.status || 'all') });
      const d = await api('honor-claims?' + new URLSearchParams(f.status ? { status: f.status } : {}).toString(), undefined, { passive }); if (gen !== routeGen) return;
      for (const el of $$('[data-hn]')) { const k = el.dataset.hn; el.textContent = k === 'all' ? '' : (d.counts[k] || ''); }
      badge('#navHonor', d.counts.pending);
      $('#hlist').innerHTML = d.claims.length ? d.claims.map(c => `<article class="idea-card" data-id="${c.id}">
          <div class="idea-body">
            <div class="idea-top"><span class="strong">#${c.id} <a class="pname" href="#players?open=${enc(c.username)}"><span>${esc(c.username)}</span></a> → <a href="${esc(c.aatUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.aatName)}</a></span><span class="tag">${esc(ST[c.status] || c.status)}</span></div>
            ${c.message ? `<p class="idea-text">${esc(c.message)}</p>` : ''}
            ${c.source === 'discord' ? `<div class="hint">${esc(T('From Discord'))}: ${esc(c.discordUser?.name || '')}${c.discordVerified ? ' ✅' : ' · ' + esc(T('Discord not linked to this account'))}${c.discordUrl ? ` · <a href="${esc(c.discordUrl)}" target="_blank" rel="noopener noreferrer">${esc(T('Open the post (screenshot there)'))}</a>` : ''}</div>` : (c.discordUrl ? `<div class="hint"><a href="${esc(c.discordUrl)}" target="_blank" rel="noopener noreferrer">${esc(T('Open the Discord post'))}</a></div>` : '')}
            <div class="hint"><span title="${esc(fmtDate(c.at))}">${esc(ago(c.at))}</span>${c.decidedBy ? ` · ${esc(T('decided by {n}', { n: c.decidedBy }))}` : ''}${c.result ? ` · ${esc(T('{k} kills, Honor {h}', { k: c.result.kills ?? '-', h: c.result.honor ?? '-' }))}` : ''}${c.note ? ` · ${esc(c.note)}` : ''}</div>
            <div class="row gap"><button class="btn btn-xs btn-outline" type="button" data-hshot ${c.hasScreenshot ? '' : 'disabled'}>${esc(T('Show screenshot'))}</button>
              <button class="btn btn-xs btn-outline" type="button" data-hlook>${esc(T('Check on AATracker'))}</button></div>
            <div class="hc-shot" data-hpic></div><div class="hint" data-hres></div>
            ${c.status === 'pending' ? `<div class="idea-edit">
              <input class="input s" data-hfield="aatName" maxlength="40" value="${esc(c.aatName)}" aria-label="${esc(T('AATracker nickname'))}">
              <textarea class="input s" data-hfield="note" rows="2" maxlength="1000" placeholder="${esc(T('Note to the player (optional, shown in the launcher)'))}"></textarea>
              <div class="row gap"><button class="btn btn-xs btn-primary" type="button" data-hlink>${esc(T('Link'))}</button>
                <button class="btn btn-xs btn-ghost danger" type="button" data-hrej>${esc(T('Reject'))}</button></div></div>` : ''}
          </div></article>`).join('')
        : empty(T('No honor claims here'), esc(T('Claims from the launcher (account menu, Honor claim) land here.')), 'inbox');
      stamp();
    };
    const fail = e => { if (e.status !== 401) toast(e.message, true); };
    const shell = $('.hc-shell');
    shell.addEventListener('click', async e => {
      const tab = e.target.closest('[data-hst]'); if (tab) { f.status = tab.dataset.hst; for (const b of $$('[data-hst]')) b.setAttribute('aria-selected', String(b === tab)); return load().catch(fail); }
      const card = e.target.closest('.idea-card'); if (!card) return; const id = card.dataset.id;
      const nick = () => ($('[data-hfield=aatName]', card)?.value || '').trim();
      if (e.target.closest('[data-hshot]')) { const r = await api('honor-claim/' + id + '/screenshot').catch(fail); if (r) { const img = document.createElement('img'); img.src = r.dataUrl; img.alt = ''; img.className = 'hc-img'; $('[data-hpic]', card).replaceChildren(img); } }
      if (e.target.closest('[data-hlook]')) { const q = nick(); const r = await api('honor-claim/' + id + '/lookup' + (q ? '?name=' + enc(q) : '')).catch(fail);
        if (r) $('[data-hres]', card).textContent = r.profile ? T('AATracker: {n} · {k} kills · {d} deaths · Honor {h} · since {s}', { n: r.profile.name, k: r.profile.kills, d: r.profile.deaths, h: r.profile.honor, s: r.profile.trackedSince || '-' }) + (r.profile.nameHistory?.length ? ' · ' + T('old nicks: {l}', { l: r.profile.nameHistory.join(', ') }) : '') : T('No such player on AATracker'); }
      const link = e.target.closest('[data-hlink]'), rej = e.target.closest('[data-hrej]');
      if (link || rej) {
        const note = $('[data-hfield=note]', card).value;
        if (rej && !await confirmAction(T('Reject claim'), T('Reject #{n}? The player sees your note and can send a new claim tomorrow.', { n: id }), T('Reject'), true)) return;
        const b = link || rej; const r = await busy(b, () => api('honor-claim/' + id, { action: link ? 'link' : 'reject', aatName: nick(), note })).catch(fail);
        if (r) { toast(link ? T('Linked: {k} kills, Honor {h}', { k: r.result?.kills ?? '-', h: r.result?.honor ?? '-' }) : T('Claim #{n} rejected', { n: id })); load().catch(fail); }
      }
    });
    await load();
    every(30000, () => load(true));
  };
  VIEWS.bugs = async gen => {
    const p = params();
    const f = { status: p.get('status') || 'open', category: p.get('category') || '', assignee: p.get('assignee') || '', q: p.get('q') || '', reporter: p.get('reporter') || '', page: +p.get('page') || 0 };
    let sel = +p.get('id') || 0, data = null, staff = [];
    page(T('Support'), T('Bug reports'), { lead: T('What players and guests send with Report a bug. Triage here or in the staff inbox on play; replies to the reporter show in their My bug reports.'), tools: refreshIcon() });
    const STATUS_TABS = [['open', T('Open')], ['new', T('New')], ['confirmed', T('Confirmed')], ['in_progress', T('In progress')], ['fixed', T('Fixed')], ['wont_fix', T("Won't fix")], ['duplicate', T('Duplicate')], ['all', T('All')]];
    view.innerHTML = `<section class="panel bug-shell">
      <div class="seg s" role="tablist" aria-label="${esc(T('Status'))}" id="bst">${STATUS_TABS.map(([v, l]) => `<button type="button" role="tab" data-v="${v}" aria-selected="${v === f.status}">${esc(l)} <span class="n" data-n="${v}"></span></button>`).join('')}</div>
      <div class="filters" id="bfil"><label class="search">${svg(ICON.search)}<input class="input s" id="bq" type="search" placeholder="${esc(T('Search title, text or #number'))}" value="${esc(f.q)}" aria-label="${esc(T('Search bug reports'))}"></label>
        ${pick({ id: 'bcat', label: T('Category'), value: f.category, options: [{ v: '', t: T('All') }, ...Object.entries(BUG_CATS).map(([v, t]) => ({ v, t: T(t), icon: v }))] })}
        <span id="basg"></span><span id="brep"></span></div>
      <div class="bug-panes"><div class="bug-list" id="blist" role="listbox" aria-label="${esc(T('Bug reports'))}"><div class="skeleton">${'<i></i>'.repeat(6)}</div></div>
        <div class="bug-detail" id="bdet" aria-live="polite"><div class="bug-pick">${svg(ICON.bug)}<span>${esc(T('Pick a report on the left. Arrow keys move through the list.'))}</span></div></div></div></section>`;
    const sync = () => setParams({ status: f.status === 'open' ? '' : f.status, category: f.category, assignee: f.assignee, q: f.q, reporter: f.reporter, page: f.page, id: sel || '' });
    const qs = () => new URLSearchParams(Object.entries({ status: f.status, category: f.category, assignee: f.assignee, q: f.q, reporter: f.reporter, page: f.page, me: '' }).filter(([, v]) => v !== '' && v != null)).toString();
    const paintList = () => {
      const d = data;
      for (const el of $$('[data-n]')) el.textContent = d.counts[el.dataset.n] ?? '';
      badge('#navBugs', d.counts.new);
      $('#basg').innerHTML = pick({ id: 'basg', label: T('Assignee'), value: f.assignee, options: [{ v: '', t: T('Anyone') }, { v: 'none', t: T('Unassigned') }, ...staff.map(n => ({ v: n, t: n }))] });
      $('#brep').innerHTML = f.reporter ? `<span class="tag tag-gold">${esc(T('Reporter'))}: ${esc(f.reporter)}</span> <button class="btn btn-xs btn-ghost" type="button" id="brepX">${svg(ICON.x)}${esc(T('Clear'))}</button>` : '';
      $('#brepX')?.addEventListener('click', () => { f.reporter = ''; f.page = 0; loadList().catch(fail); });
      $('#blist').innerHTML = d.rows.length ? d.rows.map(r => `<button type="button" class="bug-row" role="option" data-id="${r.id}" aria-selected="${r.id === sel}">
          <span class="bug-row-1"><span class="bug-id">#${r.id}</span><span class="bug-row-t">${esc(r.title)}</span>${bugSt(r.status)}</span>
          <span class="bug-row-2">${bugCat(r.category)}<span>${r.guest ? esc(T('Guest')) : esc(r.reporter || '?')}</span><span title="${esc(fmtDate(r.at))}">${esc(ago(r.at))}</span>${r.assignee ? `<span class="strong">→ ${esc(r.assignee)}</span>` : ''}${r.comments ? `<span>${svg(ICON.chat)} ${r.comments}</span>` : ''}${r.hasScreenshot ? svg(ICON.camera) : ''}</span></button>`).join('')
        + (d.total > 50 ? `<div class="row between" data-c="mt"><span class="hint">${esc(T('{a}–{b} of {n}', { a: d.page * 50 + 1, b: Math.min(d.total, d.page * 50 + 50), n: d.total }))}</span><span class="pager"><button class="btn btn-xs btn-outline" data-bpg="-1" ${d.page <= 0 ? 'disabled' : ''}>${esc(T('Previous'))}</button><button class="btn btn-xs btn-outline" data-bpg="1" ${(d.page + 1) * 50 >= d.total ? 'disabled' : ''}>${esc(T('Next'))}</button></span></div>` : '')
        : empty(f.q || f.category || f.assignee || f.reporter ? T('No reports match') : f.status === 'open' ? T('Inbox is empty') : T('Nothing here'), esc(f.q || f.category || f.assignee || f.reporter ? T('Try another search or clear a filter.') : T('New reports from Help → Report a bug land here.')), 'bug');
    };
    const loadList = async (passive = false) => {
      sync(); const d = await api('bugs?' + qs(), undefined, { passive }); if (gen !== routeGen) return;
      data = d; staff = d.staff || []; paintList(); stamp();
    };
    const openBug = async (id, focusRow = false) => {
      sel = id; sync();
      for (const b of $$('#blist .bug-row')) b.setAttribute('aria-selected', String(+b.dataset.id === id));
      if (focusRow) $(`#blist [data-id="${id}"]`)?.focus();
      $(`#blist [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
      $('#bdet').innerHTML = `<div class="skeleton">${'<i></i>'.repeat(5)}</div>`;
      try { const b = await api('bug/' + id); if (sel !== id || gen !== routeGen) return; renderBug(b); }
      catch (x) { if (x.status !== 401 && sel === id) $('#bdet').innerHTML = `<div class="alert"><span class="t">${esc(T('Could not open the report'))}</span><span class="d">${esc(x.message)}</span></div>`; }
    };
    const renderBug = b => {
      const diag = b.diagnostics || null, log = diag?.log, dkeys = diag ? Object.entries(diag).filter(([k, v]) => k !== 'log' && v !== '' && v != null) : [];
      const histLine = h => {
        const parts = [];
        if (h.status) parts.push(T('status {a} → {b}', { a: T(BUG_ST[h.status[0]] || h.status[0]), b: T(BUG_ST[h.status[1]] || h.status[1]) }));
        if (h.assignee) parts.push(T('assignee {a} → {b}', { a: h.assignee[0] || '-', b: h.assignee[1] || '-' }));
        if (h.duplicateOf) parts.push(T('duplicate of #{n}', { n: h.duplicateOf }));
        return `<div><span class="mono">${esc(fmtDate(h.at))}</span><span class="strong">${esc(String(h.by).replace(/^admin:/, ''))}</span> ${esc(parts.join(', '))}</div>`;
      };
      const reporter = b.guest ? `<span class="tag">${esc(T('Guest'))}</span>${b.email ? ` <a href="mailto:${esc(b.email)}?subject=${enc('AAO285 bug report #' + b.id)}">${svg(ICON.mail)} ${esc(b.email)}</a>` : ` <span class="faint">${esc(T('no e-mail'))}</span>`}`
        : `<button class="pname" type="button" data-player="${esc(b.reporter)}" title="${esc(T('Open the player card'))}"><span>${esc(b.reporter)}</span></button> <a class="hint" href="${esc(tracker(b.reporter))}" target="_blank" rel="noopener noreferrer">${esc(T('Public profile'))} ↗</a>`;
      $('#bdet').innerHTML = `<div class="bug-d-top"><span class="bug-id">#${b.id}</span>${bugSt(b.status)}${bugCat(b.category)}${b.duplicateOf ? `<a class="hint" href="#bugs?id=${b.duplicateOf}&status=all" data-dup="${b.duplicateOf}">${esc(T('duplicate of #{n}', { n: b.duplicateOf }))}</a>` : ''}</div>
        <h3 class="bug-d-title">${esc(b.title)}</h3>
        <div class="bug-d-meta"><span>${esc(T('Reporter'))}: ${reporter}</span><span title="${esc(fmtDate(b.at))}">${esc(T('Received {t}', { t: ago(b.at) }))}</span>${b.updated && b.updated !== b.at ? `<span title="${esc(fmtDate(b.updated))}">${esc(T('Updated {t}', { t: ago(b.updated) }))}</span>` : ''}</div>
        <form class="bug-triage" id="btri"><div class="field"><label class="label" for="btSt">${esc(T('Status'))}</label><select class="input s" id="btSt">${Object.entries(BUG_ST).map(([v, l]) => `<option value="${v}" ${v === b.status ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></div>
          <div class="field dup" ${b.status === 'duplicate' ? '' : 'hidden'} id="btDupF"><label class="label" for="btDup">${esc(T('Duplicate of #'))}</label><input class="input s mono" id="btDup" type="number" min="1" value="${esc(b.duplicateOf || '')}" placeholder="12"></div>
          <div class="field"><label class="label" for="btAs">${esc(T('Assignee'))}</label><select class="input s" id="btAs"><option value="">${esc(T('Unassigned'))}</option>${[...new Set([...staff, ...(b.assignee ? [b.assignee] : [])])].map(n => `<option ${n === b.assignee ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
          <div class="tri-acts"><button class="btn btn-primary btn-small" type="submit" id="btSave" disabled>${esc(T('Save'))}</button></div></form>
        <div class="bug-sec"><span class="label">${esc(T('What happened'))}</span><p class="bug-text">${esc(b.description)}</p></div>
        ${b.steps ? `<div class="bug-sec"><span class="label">${esc(T('Steps to reproduce'))}</span><p class="bug-text">${esc(b.steps)}</p></div>` : ''}
        ${b.hasScreenshot ? `<div class="bug-sec"><span class="label">${esc(T('Screenshot'))}</span><div id="bshot"><div class="skeleton"><i></i></div></div></div>` : ''}
        ${diag ? `<details class="fold"><summary>${esc(T('Diagnostics'))}${log ? ' · ' + esc(T('log')) : ''}</summary><div class="fold-body"><dl class="diag">${dkeys.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</dd>`).join('')}</dl>${log ? `<pre class="diag-log">${esc(log)}</pre>` : ''}</div></details>` : `<p class="hint" data-c="m0">${esc(T('The reporter left out the diagnostics.'))}</p>`}
        ${b.history.length ? `<details class="fold"><summary>${esc(T('History'))} · ${b.history.length}</summary><div class="fold-body hist">${b.history.slice().reverse().map(histLine).join('')}</div></details>` : ''}
        <div class="bug-sec"><span class="label">${esc(T('Comments'))}${b.comments.length ? ' · ' + b.comments.length : ''}</span>
          <div class="thread">${b.comments.length ? b.comments.map(c => `<div class="cmt ${c.staff ? 'team' : ''} ${c.public ? '' : 'internal'}"><div class="cmt-h"><span class="strong">${esc(String(c.by).replace(/^admin:/, ''))}</span>${c.staff ? (c.public ? `<span class="tag tag-gold">${esc(T('Reply'))}</span>` : `<span class="tag tag-violet">${esc(T('Internal'))}</span>`) : `<span class="tag">${esc(T('Reporter'))}</span>`}<span class="hint">${esc(fmtDate(c.at))}</span></div><p class="bug-text">${esc(c.text)}</p></div>`).join('') : `<p class="hint" data-c="m0">${esc(T('No comments yet.'))}</p>`}</div></div>
        <form class="reply" id="breply"><div class="reply-acts"><div class="seg s" role="radiogroup" aria-label="${esc(T('Comment type'))}" id="bkind"><button type="button" role="radio" data-k="internal" aria-pressed="true" aria-checked="true">${esc(T('Internal note'))}</button><button type="button" role="radio" data-k="public" aria-pressed="false" aria-checked="false" ${b.guest ? 'disabled' : ''}>${esc(T('Reply to reporter'))}</button></div>
          <span class="hint" id="bkindHint">${esc(T('Only staff see internal notes.'))}</span></div>
          <textarea class="input" id="btext" maxlength="2000" placeholder="${esc(T('Write a comment (Ctrl+Enter sends)'))}" aria-label="${esc(T('Comment'))}"></textarea>
          <div class="reply-acts">${b.guest ? `<span class="hint">${esc(T('Guests cannot read replies here. Write to their e-mail instead.'))}</span>` : '<span></span>'}<button class="btn btn-small btn-primary" type="submit">${esc(T('Add comment'))}</button></div></form>`;
      if (b.hasScreenshot) api(`bug/${b.id}/screenshot`).then(s => { if (sel !== b.id || !$('#bshot')) return; $('#bshot').innerHTML = `<button class="bug-shot" type="button" aria-label="${esc(T('Open the screenshot full size'))}"><img alt="${esc(T('Screenshot'))}" src="${esc(s.dataUrl)}"></button>`;
        $('#bshot .bug-shot').onclick = () => modal({ title: T('Screenshot') + ' · #' + b.id, body: `<img class="shot-full" alt="" src="${esc(s.dataUrl)}">`, confirm: T('Close'), info: true, size: 'wide' }); }).catch(() => { if ($('#bshot')) $('#bshot').innerHTML = `<span class="hint">${esc(T('Screenshot not found'))}</span>`; });
      const tri = $('#btri'), stSel = $('#btSt'), asSel = $('#btAs'), dupIn = $('#btDup');
      const dirty = () => stSel.value !== b.status || asSel.value !== (b.assignee || '') || (stSel.value === 'duplicate' && +dupIn.value !== (b.duplicateOf || 0));
      const onChange = () => { $('#btDupF').hidden = stSel.value !== 'duplicate'; $('#btSave').disabled = !dirty(); };
      for (const el of [stSel, asSel, dupIn]) el.addEventListener('input', onChange);
      tri.onsubmit = async e => {
        e.preventDefault(); if (!dirty()) return;
        const body = {}; if (stSel.value !== b.status || stSel.value === 'duplicate') body.status = stSel.value; if (asSel.value !== (b.assignee || '')) body.assignee = asSel.value;
        if (stSel.value === 'duplicate') { if (!(+dupIn.value > 0)) { dupIn.classList.add('error'); dupIn.focus(); return toast(T('Give the number of the original report'), true); } body.duplicateOf = +dupIn.value; }
        try { const nb = await busy($('#btSave'), () => api('bug/' + b.id, body)); toast(T('Report #{n} updated', { n: b.id })); renderBug(nb); loadList(true).catch(() => { }); } catch (x) { fail(x); }
      };
      let kind = 'internal';
      $('#bkind').onclick = e => { const k = e.target.closest('[data-k]'); if (!k || k.disabled) return; kind = k.dataset.k; for (const x of $$('#bkind [data-k]')) { x.setAttribute('aria-pressed', String(x === k)); x.setAttribute('aria-checked', String(x === k)); }
        $('#breply').classList.toggle('public', kind === 'public'); $('#bkindHint').textContent = kind === 'public' ? T('{name} sees this reply in My bug reports.', { name: b.reporter }) : T('Only staff see internal notes.'); };
      const rf = $('#breply');
      rf.onsubmit = async e => {
        e.preventDefault(); const text = $('#btext').value.trim(); if (!text) return $('#btext').focus();
        try { const nb = await busy($('[type=submit]', rf), () => api('bug/' + b.id, { comment: text, public: kind === 'public' })); toast(kind === 'public' ? T('Reply sent to {name}', { name: b.reporter }) : T('Internal note added')); renderBug(nb); loadList(true).catch(() => { }); } catch (x) { fail(x); }
      };
      $('#btext').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); rf.requestSubmit(); } });
      $('[data-dup]', $('#bdet'))?.addEventListener('click', e => { e.preventDefault(); f.status = 'all'; for (const x of $$('#bst [data-v]')) x.setAttribute('aria-selected', String(x.dataset.v === 'all')); loadList().then(() => openBug(b.duplicateOf)).catch(fail); });
    };
    $('#bst').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; f.status = b.dataset.v; f.page = 0; for (const x of $$('#bst [data-v]')) x.setAttribute('aria-selected', String(x === b)); loadList().catch(fail); };
    $('#bst').onkeydown = e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const t = $$('#bst [data-v]'), i = t.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); const n = t[(i + (e.key === 'ArrowRight' ? 1 : t.length - 1)) % t.length]; n.focus(); n.click(); };
    let qt; $('#bq').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { f.q = e.target.value.trim(); f.page = 0; loadList().catch(fail); }, 280); };
    $('#bfil').addEventListener('pick', e => { if (e.detail.id === 'bcat') f.category = e.detail.value; if (e.detail.id === 'basg') f.assignee = e.detail.value; f.page = 0; loadList().catch(fail); });
    $('#blist').addEventListener('click', e => { const r = e.target.closest('.bug-row'); if (r) return openBug(+r.dataset.id); const pg = e.target.closest('[data-bpg]'); if (pg) { f.page += +pg.dataset.bpg; loadList().catch(fail); } });
    $('#blist').addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const rows = $$('#blist .bug-row'); if (!rows.length) return; e.preventDefault();
      const i = rows.indexOf(document.activeElement.closest?.('.bug-row'));
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, (i < 0 ? -1 : i) + (e.key === 'ArrowDown' ? 1 : -1)));
      openBug(+rows[n].dataset.id, true);
    });
    await loadList();
    if (sel) openBug(sel);
    every(30000, async () => { if ($('#bdet :focus:is(input,textarea,select)')) return; await loadList(true); });
  };

  /* Chat moderation */
  VIEWS.chat = async gen => {
    page(T('Community'), T('Chat moderation'), { lead: T('The launcher lobby chat: hide or delete messages, publish announcements, see who is online and post donation thank-yous. Open a name for mute and ban.'), tools: refreshIcon() });
    let filter = '';
    view.innerHTML = `<div class="cols cols-main"><section class="panel"><div class="panel-head"><h2>${esc(T('Lobby chat'))}<span class="hint" id="chatCount"></span></h2><label class="search">${svg(ICON.search)}<input class="input s" id="chatFilter" type="search" placeholder="${esc(T('Filter by name or text'))}" aria-label="${esc(T('Filter by name or text'))}"></label></div><div class="chat-list" id="chatList" tabindex="0" aria-label="${esc(T('Lobby chat'))}"></div></section>
      <div class="stack">
        <form class="panel tight" id="annForm"><h2>${esc(T('Announcement'))}</h2><span class="hint">${esc(T('Shown highlighted to everyone in the launcher chat.'))}</span><textarea class="input" name="text" maxlength="300" placeholder="${esc(T('e.g. Servers restart at 22:00 CET for an update'))}" aria-label="${esc(T('Announcement'))}" required></textarea><div class="row between"><span class="hint mono" id="annLen">0 / 300</span><button class="btn btn-primary btn-small" type="submit">${esc(T('Publish'))}</button></div></form>
        <section class="panel tight"><h2>${esc(T('Online now'))}<span class="hint" id="onCount"></span></h2><div class="online-list" id="onList"></div></section>
        <form class="panel tight" id="donForm"><h2>${esc(T('Record a donation'))}</h2><span class="hint">${esc(T('Posts a thank-you line in chat. Use for donations received outside the site.'))}</span>
          <div class="form-grid"><div class="field"><label class="label" for="dName">${esc(T('Player'))}</label><input class="input s" id="dName" name="name" maxlength="20"></div><div class="field"><label class="label" for="dAmt">${esc(T('Amount (USD)'))}</label><input class="input s mono" id="dAmt" name="amount" type="number" min="1" max="100000" step="1" required></div></div>
          <div class="field"><label class="label" for="dMsg">${esc(T('Donor message'))}</label><input class="input s" id="dMsg" name="message" maxlength="120"></div>
          <div class="row between"><label class="check"><input type="checkbox" name="anonymous"> ${esc(T('Anonymous'))}</label><button class="btn btn-small" type="submit">${esc(T('Add thank-you'))}</button></div></form>
      </div></div>`;
    let data = null;
    const paint = () => {
      const list = $('#chatList'); if (!list) return;
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
      const fl = filter.toLowerCase(), rows = data.messages.filter(m => !fl || (m.name || '').toLowerCase().includes(fl) || (m.text || '').toLowerCase().includes(fl));
      $('#chatCount').textContent = plural(data.messages.length, 'message');
      list.innerHTML = rows.length ? rows.map(m => `<div class="msg ${m.kind || ''} ${m.hidden ? 'is-hidden' : ''}"><span class="when" title="${esc(fmtDate(m.at))}">${esc(fmtTime(m.at))}</span>
        <span class="who">${m.kind === 'announcement' ? `<span class="tag tag-blue">${esc(T('Announcement'))}</span>` : m.kind === 'donation' ? `<span class="tag tag-gold">${esc(T('Donation'))} $${esc(m.amount)}</span>` : `<button class="pname" data-player="${esc(m.name)}"><span>${esc(m.name)}</span></button>${m.vip ? ' <span class="tag tag-gold">VIP</span>' : ''}`}</span>
        <span class="text">${m.kind === 'donation' ? `<span class="strong">${esc(m.name || T('Anonymous'))}</span> ${esc(m.text || '')}` : esc(m.text)}${m.gif ? ` <a href="${esc(m.gif.url)}" target="_blank" rel="noopener noreferrer" class="hint">[GIF]</a>` : ''}${m.hidden ? ` <span class="tag tag-gold">${esc(T('Hidden by {name}', { name: m.hiddenBy || '?' }))}</span>` : ''}</span>
        <span class="acts">${m.kind ? '' : `<button class="btn btn-xs btn-outline" data-hide="${m.id}" data-h="${m.hidden ? 0 : 1}">${esc(m.hidden ? T('Unhide') : T('Hide'))}</button>`}<button class="btn btn-xs btn-danger" data-del="${m.id}" aria-label="${esc(T('Delete message {n}', { n: m.id }))}">${esc(T('Delete'))}</button></span></div>`).join('')
        : empty(filter ? T('No messages match') : T('Chat is empty'), esc(filter ? '' : T('Messages from the launcher lobby appear here.')), 'chat');
      if (atBottom) list.scrollTop = list.scrollHeight;
      $('#onCount').textContent = plural(data.online.length, 'player');
      $('#onList').innerHTML = data.online.length ? data.online.map(o => `<div class="o"><span class="who-cell">${flag(o.country, 'flag s')}<button class="pname" data-player="${esc(o.name)}"><span>${esc(o.name)}</span></button></span><span class="${o.where === 'game' ? 'ok' : 'hint'}">${esc(o.where === 'game' ? T('In game') : T('Launcher'))}</span></div>`).join('') : empty(T('Nobody online'), '', 'users', true);
    };
    const load = async passive => { data = await api('chat', undefined, { passive }); if (gen !== routeGen) return; paint(); stamp(); };
    await load(false);
    $('#chatList').scrollTop = 1e9;
    every(8000, () => load(true));
    $('#chatFilter').oninput = e => { filter = e.target.value.trim(); paint(); };
    $('#chatList').addEventListener('click', async e => {
      const hb = e.target.closest('[data-hide]');
      if (hb) { try { await api('chat/hide', { id: +hb.dataset.hide, hidden: hb.dataset.h === '1' }); toast(hb.dataset.h === '1' ? T('Message hidden (players see it as hidden)') : T('Message visible again')); load(false); } catch (x) { fail(x); } return; }
      const b = e.target.closest('[data-del]'); if (!b) return;
      const m = data.messages.find(x => x.id === +b.dataset.del);
      const ok = await modal({ title: T('Delete message'), confirm: T('Delete'), danger: true, body: `<b>${esc(m.name || m.kind)}</b> · ${esc(fmtTime(m.at))}:<br>"${esc(m.text)}"<br><span class="hint">${esc(T('Removed for everyone. The text is kept in the audit log.'))}</span>`, onSubmit: () => api('chat/delete', { id: m.id }) });
      if (ok) { toast(T('Message deleted')); load(false); }
    });
    const af = $('#annForm');
    af.text.oninput = () => { $('#annLen').textContent = `${af.text.value.length} / 300`; };
    af.onsubmit = async e => {
      e.preventDefault(); const text = af.text.value.trim(); if (!text) return af.text.focus();
      const ok = await modal({ title: T('Publish announcement'), confirm: T('Publish'), body: `${esc(T('Everyone in the launcher will see:'))}<br><b>${esc(text)}</b>`, onSubmit: () => api('chat/announce', { text }) });
      if (ok) { af.reset(); $('#annLen').textContent = '0 / 300'; toast(T('Announcement published')); load(false); }
    };
    const df = $('#donForm');
    df.onsubmit = async e => {
      e.preventDefault(); const amount = +df.amount.value; if (!(amount > 0)) return df.amount.focus();
      const body = { name: df.name.value.trim(), amount, message: df.message.value.trim(), anonymous: df.anonymous.checked };
      const ok = await modal({ title: T('Record donation'), confirm: T('Post thank-you'), body: `${T('{name} supported the project with {a}.', { name: `<b>${esc(body.anonymous ? T('Anonymous') : body.name || T('Anonymous'))}</b>`, a: `<b class="mono">$${num(amount)}</b>` })}${body.message ? '<br>"' + esc(body.message) + '"' : ''}`, onSubmit: () => api('donation', body) });
      if (ok) { df.reset(); toast(T('Thank-you posted')); load(false); }
    };
  };

  /* Clans */
  const CLAN_EV = { create: 'created the clan', join: 'joined', leave: 'left', kick: 'removed', role: 'changed the role of', transfer: 'handed the lead to', rename: 'clan renamed by staff', invite: 'invited', accept: 'accepted', request: 'asked to join', approve: 'approved', decline: 'declined', settings: 'changed the settings', disband: 'disbanded' };
  VIEWS.clans = async gen => {
    let q = params().get('q') || '';
    page(T('Community'), T('Clans'), { lead: T('Player clans from the launcher. Open a clan for its members and activity; rename or disband a clan that breaks the rules.'), tools: refreshIcon() });
    view.innerHTML = `<section class="panel"><div class="filters"><label class="search">${svg(ICON.search)}<input class="input s" id="cq" type="search" placeholder="${esc(T('Search tag or name'))}" value="${esc(q)}" aria-label="${esc(T('Search clans'))}"></label><span class="hint" data-c="ml-auto" id="ctotal"></span></div><div id="clist"><div class="skeleton">${'<i></i>'.repeat(5)}</div></div></section>`;
    const load = async () => {
      setParams({ q, tag: params().get('tag') || '' });
      const d = await api('clans?q=' + enc(q)); if (gen !== routeGen) return;
      $('#ctotal').textContent = plural(d.rows.length, 'clan');
      $('#clist').innerHTML = d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Clan'))}</th><th>${esc(T('Country'))}</th><th class="r">${esc(T('Members'))}</th><th>${esc(T('Leader'))}</th><th>${esc(T('Joining'))}</th><th class="r">${esc(T('Requests'))}</th><th>${esc(T('Founded'))}</th></tr></thead><tbody>
        ${d.rows.map(c => `<tr class="click" data-open-clan="${esc(c.tag)}" tabindex="0"><td><span class="who-cell"><span class="clan-tag">[${esc(c.tag)}]</span><span class="strong">${esc(c.name)}</span></span></td><td>${c.country ? `<span class="who-cell">${flag(c.country, 'flag s')}${esc(countryName(c.country))}</span>` : '<span class="faint">-</span>'}</td><td class="num">${num(c.members)}</td>
          <td>${c.leader ? `<button class="pname" data-player="${esc(c.leader)}"><span>${esc(c.leader)}</span></button>` : '-'}</td><td>${c.open ? `<span class="ok">${esc(T('Open'))}</span>` : `<span class="hint">${esc(T('By invite'))}</span>`}</td><td class="num">${num(c.requests)}</td><td class="nowrap">${esc(fmtDay(c.created))}</td></tr>`).join('')}</tbody></table></div>`
        : empty(q ? T('No clans match') : T('No clans yet'), esc(q ? T('Try another tag or name.') : T('Players create clans from the account menu in the launcher.')), 'users');
      stamp();
    };
    let t; $('#cq').oninput = e => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); load().catch(fail); }, 250); };
    $('#clist').addEventListener('click', e => { if (e.target.closest('[data-player]')) return; const r = e.target.closest('[data-open-clan]'); if (r) openClan(r.dataset.openClan); });
    await load();
    const tag = params().get('tag'); if (tag) openClan(tag);
    VIEWS.clans.reload = load;
  };
  async function openClan(tag) {
    closeDrawer(); closeAnyDrawer = closeClan;
    const host = $('#drawerHost');
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(T('Clan'))} ${esc(tag)}"><div class="drawer-body"><div class="skeleton">${'<i></i>'.repeat(6)}</div></div></aside>`;
    $('[data-close]', host).onclick = closeClan;
    if (parseHash().name === 'clans') setParams({ q: params().get('q') || '', tag });
    let c; try { c = await api('clan/' + enc(tag)); } catch (x) { closeClan(); fail(x); return; }
    let tab = 'members';
    const paint = () => {
      const body = {
        members: () => `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Clan role'))}</th><th>${esc(T('Joined'))}</th></tr></thead><tbody>${c.members.map(m => `<tr class="click" data-player="${esc(m.name)}" tabindex="0"><td><span class="pname"><span>${esc(m.name)}</span></span></td><td>${m.role === 'leader' ? `<span class="tag tag-gold">${esc(T('Leader'))}</span>` : m.role === 'officer' ? `<span class="tag tag-blue">${esc(T('Officer'))}</span>` : `<span class="hint">${esc(T('Member'))}</span>`}</td><td class="nowrap">${esc(fmtDay(m.joined))}</td></tr>`).join('')}</tbody></table></div>`,
        activity: () => c.events.length ? `<div class="list">${c.events.map(e => `<div class="li"><div class="top"><span>${e.who ? `<span class="strong">${esc(e.who)}</span> ` : ''}${esc(T(CLAN_EV[e.kind] || e.kind))}${e.target ? ` <span class="strong">${esc(e.target)}</span>` : ''}</span><span class="mono">${esc(fmtDate(e.at))}</span></div></div>`).join('')}</div>` : empty(T('No activity yet'), '', 'inbox', true),
        manage: () => `<form class="box" id="clRename"><h3>${esc(T('Rename the clan'))}</h3><p>${esc(T('For names or tags that break the rules. Members keep their places; the change is written to the audit log.'))}</p>
            <div class="form-grid"><div class="field"><label class="label" for="clTag">${esc(T('Tag'))}</label><input class="input s mono" id="clTag" value="${esc(c.tag)}" maxlength="6"></div><div class="field"><label class="label" for="clName">${esc(T('Name'))}</label><input class="input s" id="clName" value="${esc(c.name)}" maxlength="32"></div></div>
            <div><button class="btn btn-small" type="submit">${esc(T('Save'))}</button></div></form>
          <div class="box danger"><h3>${esc(T('Disband the clan'))}</h3><p>${esc(T('Removes the clan for every member. Their own stats stay. This cannot be undone.'))}</p><div><button class="btn btn-small btn-danger" type="button" id="clDisband">${esc(T('Disband'))}</button></div></div>
          ${c.history.length ? `<h3 class="sec-h">${esc(T('Staff actions'))}</h3><div class="list">${c.history.map(r => `<div class="li"><div class="top"><span>${actionTag(r.action)} <span class="hint">${esc(T('by'))} ${whoLabel(r)}</span></span><span class="mono">${esc(fmtDate(r.at))}</span></div>${r.detail ? `<span class="body">${detailText(r.detail)}</span>` : ''}</div>`).join('')}</div>` : ''}`
      };
      const TABS = [['members', T('Members') + ' ' + c.members.length], ['activity', T('Activity')], ['manage', T('Manage')]];
      host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="clT">
        <div class="drawer-head"><span class="avatar s64">${esc(c.tag.slice(0, 2))}</span><div class="who"><h2 id="clT">${c.country ? flag(c.country) : ''}<span>[${esc(c.tag)}] ${esc(c.name)}</span></h2>
          <div class="tags">${c.open ? `<span class="tag tag-green">${esc(T('Open to join'))}</span>` : `<span class="tag">${esc(T('By invite'))}</span>`}${c.requests ? `<span class="tag tag-gold">${esc(T('{n} join requests', { n: c.requests }))}</span>` : ''}</div>
          <div class="meta"><span>${esc(plural(c.members.length, 'member'))}</span>${c.leader ? `<span>${esc(T('Leader'))} <button class="pname" data-player="${esc(c.leader)}"><span>${esc(c.leader)}</span></button></span>` : ''}<span>${esc(T('Founded {d}', { d: fmtDay(c.created) }))}</span>${c.discord ? `<a href="${esc(c.discord)}" target="_blank" rel="noopener noreferrer">Discord ↗</a>` : ''}<a href="https://play.aao285.gg/#/tracker/clan/${enc(c.tag)}" target="_blank" rel="noopener noreferrer">${esc(T('Public page'))} ↗</a></div></div>
          <button class="btn btn-outline btn-small" data-close type="button">${esc(T('Close'))}</button></div>
        <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(l)}</button>`).join('')}</div>
        <div class="drawer-body" role="tabpanel">${c.description ? `<p class="note">${esc(c.description)}</p>` : ''}${body[tab]()}</div></aside>`;
      for (const x of $$('[data-close]', host)) x.onclick = closeClan;
      $('.tabs', host).onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; paint(); $(`.tabs [data-tab="${tab}"]`, host)?.focus(); } };
      $('#clRename')?.addEventListener('submit', async e => {
        e.preventDefault(); const nt = $('#clTag').value.trim(), nn = $('#clName').value.trim(); if (nt === c.tag && nn === c.name) return;
        const ok = await confirmAction(T('Rename the clan'), T('Rename {a} to {b}?', { a: `<b>[${esc(c.tag)}] ${esc(c.name)}</b>`, b: `<b>[${esc(nt)}] ${esc(nn)}</b>` }), T('Rename'), false, { onSubmit: () => api(`clan/${enc(c.tag)}/rename`, { tag: nt !== c.tag ? nt : '', name: nn !== c.name ? nn : '' }) });
        if (ok) { toast(T('Clan renamed to [{t}]', { t: ok.tag })); VIEWS.clans.reload?.().catch(() => { }); openClan(ok.tag); }
      });
      $('#clDisband')?.addEventListener('click', async () => {
        const ok = await modal({ title: T('Disband the clan'), confirm: T('Disband forever'), danger: true, stepUp: true, body: T('This removes {c} for all {n}. Type the clan tag to confirm.', { c: `<b>[${esc(c.tag)}] ${esc(c.name)}</b>`, n: esc(plural(c.members.length, 'member')) }),
          fields: [{ name: 'confirm', label: T('Clan tag'), hint: T('Type {name} exactly.', { name: c.tag }), required: true }], onSubmit: v => api(`clan/${enc(c.tag)}/disband`, { confirm: v.confirm, code: v.code }) });
        if (ok) { toast(T('Clan [{t}] disbanded', { t: c.tag })); closeClan(); VIEWS.clans.reload?.().catch(() => { }); }
      });
    };
    paint();
  }
  function closeClan() { closeDrawer(); if (parseHash().name === 'clans' && params().get('tag')) setParams({ q: params().get('q') || '' }); }

  /* Ranked matches (matchmaking.py): active and past matches, cancel a running match (no Elo), void a finished one
     (Elo taken back, step-up), start a new season (soft reset, step-up). */
  VIEWS.matches = async gen => {
    let st = params().get('status') || 'active', q = params().get('q') || '';
    page(T('Community'), T('Ranked matches'), { lead: T('Matchmaking matches from the launcher. Cancel a running match that is stuck or abused; void a finished one to take its Elo back.'), tools: refreshIcon() });
    const SEG = [['active', T('Active')], ['finished', T('Finished')], ['cancelled', T('Cancelled')], ['void', T('Voided')], ['', T('All')]];
    view.innerHTML = `<section class="panel"><div class="filters"><div class="seg" id="mseg">${SEG.map(([k, l]) => `<button type="button" data-s="${k}" aria-pressed="${k === st}">${esc(l)}</button>`).join('')}</div>
      <label class="search">${svg(ICON.search)}<input class="input s" id="mq" type="search" placeholder="${esc(T('Player or match number'))}" value="${esc(q)}" aria-label="${esc(T('Search matches'))}"></label>
      <span class="hint" data-c="ml-auto" id="minfo"></span><button class="btn btn-outline btn-small" type="button" id="mseason">${esc(T('New season'))}</button></div><div id="mlist"><div class="skeleton">${'<i></i>'.repeat(5)}</div></div></section>`;
    const STAT = { veto: ['tag-gold', 'Map veto'], starting: ['tag-blue', 'Server starting'], live: ['tag-green', 'Live'], finished: ['', 'Finished'], cancelled: ['', 'Cancelled'], void: ['tag-red', 'Voided'] };
    const names = t => t.players.map(p => esc(p.name)).join(', ');
    let data = null;
    const load = async () => {
      setParams({ status: st, q });
      const d = data = await api('matches?status=' + enc(st) + '&q=' + enc(q)); if (gen !== routeGen) return;
      $('#minfo').textContent = `${d.season.current.name} · ${T('searching')}: 1v1 ${d.queues['1v1']} · 4v4 ${d.queues['4v4']} · 5v5 ${d.queues['5v5']} · ${T('servers')}: ${d.servers.kind}${d.servers.busy ? ' (' + d.servers.busy.join(', ') + ')' : ''}`;
      $('#mlist').innerHTML = d.matches.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>${esc(T('Mode'))}</th><th>${esc(T('Map'))}</th><th>${esc(T('Status'))}</th><th>${esc(T('Team A'))}</th><th class="r">${esc(T('Score'))}</th><th>${esc(T('Team B'))}</th><th>${esc(T('Server'))}</th><th>${esc(T('Started'))}</th><th></th></tr></thead><tbody>
        ${d.matches.map(m => { const [c, l] = STAT[m.status] || ['', m.status]; const sc = m.result ? m.result.score.join(' : ') : '-';
          const act = ['veto', 'starting', 'live'].includes(m.status) ? `<button class="btn btn-outline btn-small" data-cancel="${esc(m.id)}">${esc(T('Cancel'))}</button>` : m.status === 'finished' ? `<button class="btn btn-outline btn-small btn-danger" data-void="${esc(m.id)}">${esc(T('Void'))}</button>` : '';
          return `<tr><td class="mono">${esc(m.id)}</td><td class="mono">${esc(m.mode)}</td><td>${esc((m.map || '-').replace(/_/g, ' '))}</td><td><span class="tag ${c}">${esc(T(l))}</span>${m.reason ? `<div class="hint">${esc(m.reason)}</div>` : ''}</td>
            <td>${names(m.teams[0])}</td><td class="num mono">${esc(sc)}</td><td>${names(m.teams[1])}</td><td class="mono hint">${esc(m.server?.id || '-')}${m.server?.address ? ' · ' + esc(m.server.address) : ''}</td><td class="nowrap">${esc(fmtDate(m.created))}</td><td>${act}</td></tr>`; }).join('')}</tbody></table></div>`
        : empty(T('No matches'), esc(T('Ranked matches appear here when players use Find match in the launcher.')), 'inbox');
      stamp();
    };
    $('#mseg').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; st = b.dataset.s; $$('#mseg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); load().catch(fail); };
    let tm; $('#mq').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); load().catch(fail); }, 250); };
    $('#mlist').addEventListener('click', async e => {
      const c = e.target.closest('[data-cancel]'), v = e.target.closest('[data-void]'); if (!c && !v) return;
      const id = (c || v).dataset.cancel || (c || v).dataset.void;
      const ok = await modal({ title: c ? T('Cancel match #{n}', { n: id }) : T('Void match #{n}', { n: id }), confirm: c ? T('Cancel match') : T('Void match'), danger: !!v, stepUp: !!v,
        body: esc(c ? T('The match ends now without Elo changes and its server is stopped.') : T('Every player gets his Elo change and win or loss taken back.')),
        fields: [{ name: 'reason', label: T('Reason'), required: true }], onSubmit: f => api(`match/${enc(id)}/${c ? 'cancel' : 'void'}`, { reason: f.reason, code: f.code }) });
      if (ok) { toast(c ? T('Match #{n} cancelled', { n: id }) : T('Match #{n} voided', { n: id })); load().catch(fail); }
    });
    $('#mseason').onclick = async () => {
      const cur = data?.season.current.name || '';
      const ok = await modal({ title: T('New season'), confirm: T('Start season'), stepUp: true, body: esc(T('{s} ends now. Ratings carry over halfway to 1000 and everyone plays placement matches again.', { s: cur })),
        fields: [{ name: 'name', label: T('Season name'), hint: T('For example Season 2') }], onSubmit: f => api('season', { name: f.name, code: f.code }) });
      if (ok) { toast(T('{s} started', { s: ok.current.name })); load().catch(fail); }
    };
    await load();
    VIEWS.matches.reload = load;
  };

  /* Staff & roles */
  VIEWS.staff = async gen => {
    page(T('Community'), T('Staff & roles'), { lead: T('Who moderates the community and what each role may do. To give someone a role, open the player and choose Change role.'), tools: refreshIcon() });
    const d = await api('staff'); if (gen !== routeGen) return;
    const count = r => d.rows.filter(x => x.role === r).length;
    view.innerHTML = `
      <section class="panel"><div class="panel-head"><h2>${esc(T('Staff'))}<span class="hint">${esc(plural(d.rows.length, 'member'))}</span></h2></div>
        ${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Name'))}</th><th>${esc(T('Role'))}</th><th>${esc(T('Status'))}</th><th>${esc(T('Last seen'))}</th><th>${esc(T('Country'))}</th><th></th></tr></thead><tbody>
        ${d.rows.map(u => `<tr class="click" data-player="${esc(u.username)}" tabindex="0"><td><span class="who-cell">${flag(u.country, 'flag s')}<span class="pname"><span>${esc(u.username)}</span></span></span></td><td>${devTag(u)}${roleTag(u.role)}</td><td>${u.ban ? `<span class="tag tag-red">${esc(T('Banned'))}</span>` : u.online ? `<span class="ok">${esc(T('Online'))}</span>` : `<span class="faint">${esc(T('Offline'))}</span>`}</td>
          <td>${u.online ? `<span class="ok">${esc(T('now'))}</span>` : esc(ago(u.lastSeen))}</td><td>${esc(countryName(u.country) || '-')}</td><td class="act"><button class="btn btn-small btn-outline" data-role="${esc(u.username)}">${esc(T('Change role'))}</button></td></tr>`).join('')}</tbody></table></div>`
          : empty(T('No staff yet'), esc(T('Every account is a Player. Open a player and use Change role to appoint moderators and admins.')), 'users')}</section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Roles and powers'))}</h2><span class="hint">${esc(T('Staff can act only on lower roles and assign only roles below their own.'))}</span></div>
        <div class="role-grid">${d.roles.map(r => `<div class="role-card"><div class="n"><span>${esc(roleName(r.id))}</span>${r.tag ? `<span class="tag ${ROLE_TAG[r.id] || ''}">${esc(r.tag)}</span>` : ''}</div>
          <ul>${r.powers.map(p => `<li>${esc(T(p))}</li>`).join('')}</ul>${r.caps ? `<span class="caps">${esc(T(r.caps))}</span>` : ''}${r.id !== 'player' ? `<span class="cnt">${esc(plural(count(r.id), 'member'))}</span>` : ''}</div>`).join('')}</div>
        <p class="hint" data-c="m0">${esc(T('From docs/ADMIN-PLAN.md. Staff use these powers on play.aao285.gg (chat menu and the staff card); the server checks every action and its cap, and writes it to the audit log with "play".'))}</p></section>`;
    $$('[data-role]').forEach(b => b.onclick = async () => { try { playerAction('role', await api('player/' + enc(b.dataset.role))); } catch (x) { fail(x); } });
    stamp();
  };

  /* Audit log */
  VIEWS.audit = async gen => {
    const p = params(); const f = { q: p.get('q') || '', who: p.get('who') || '', action: p.get('action') || '', days: p.get('days') || '', page: +p.get('page') || 1 };
    page(T('Security'), T('Audit log'), { lead: T('Append-only record of every console action, staff action on play, sign-in and failed sign-in, with the admin, target, details and IP.'), tools: `<button class="btn btn-outline btn-small" type="button" data-exp="csv">${esc(T('Export CSV'))}</button><button class="btn btn-outline btn-small" type="button" data-exp="json">${esc(T('Export JSON'))}</button>${refreshIcon()}` });
    const qs = (extra = {}) => new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v !== '' && v != null)).toString();
    const first = await api('audit?' + qs()); if (gen !== routeGen) return;
    const FAM = [['', T('All actions')], ['login', T('Sign-ins')], ['player.', T('Players (all)')], ['player.ban', T('Bans')], ['player.role', T('Role changes')], ['server.', T('Servers')], ['report.', T('Player reports')], ['bug.', T('Bug reports')], ['clan.', T('Clans')], ['chat.', T('Chat')], ['security.', T('Security')], ...first.actions.map(a => [a, a])];
    view.innerHTML = `<section class="panel"><div class="filters">
        <label class="search">${svg(ICON.search)}<input class="input s" id="aq" type="search" placeholder="${esc(T('Search target, details, IP'))}" value="${esc(f.q)}" aria-label="${esc(T('Search the audit log'))}"></label>
        ${pick({ id: 'awho', label: T('Who'), value: f.who, options: [{ v: '', t: T('Everyone') }, ...first.admins.map(a => ({ v: a, t: a }))] })}
        ${pick({ id: 'aact', label: T('Action'), value: f.action, options: FAM.filter((x, i, arr) => arr.findIndex(y => y[0] === x[0]) === i).map(([v, t]) => ({ v, t })) })}
        <div class="seg s" id="adays">${[['1', '24 h'], ['7', T('7 days')], ['30', T('30 days')], ['', T('All time')]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === f.days}">${esc(l)}</button>`).join('')}</div>
        <span class="hint" data-c="ml-auto" id="atotal"></span></div>
      <div id="alist"></div><div class="panel-foot" id="afoot"></div></section>`;
    const paint = d => {
      $('#atotal').textContent = plural(d.total, 'entry');
      $('#alist').innerHTML = d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('When'))}</th><th>${esc(T('Who'))}</th><th>${esc(T('Action'))}</th><th>${esc(T('Target'))}</th><th>${esc(T('Details'))}</th><th>IP</th></tr></thead><tbody>
        ${d.rows.map(r => `<tr><td class="nowrap">${esc(fmtDate(r.at))}<span class="sub-line">${esc(ago(r.at))}</span></td><td class="strong nowrap">${whoLabel(r)}</td><td>${actionTag(r.action)}</td>
          <td>${targetLink(r)}</td><td class="wrap hint">${r.detail ? detailText(r.detail) : ''}</td><td class="mono hint">${esc(r.ip || '')}</td></tr>`).join('')}</tbody></table></div>`
        : empty(T('No entries'), esc(T('Nothing matches these filters.')), 'inbox');
      $('#afoot').innerHTML = d.pages > 1 ? `<span class="hint">${esc(T('Page {p} of {n}', { p: d.page, n: d.pages }))}</span><div class="pager"><button class="btn btn-small btn-outline" data-pg="-1" ${d.page <= 1 ? 'disabled' : ''}>${esc(T('Newer'))}</button><button class="btn btn-small btn-outline" data-pg="1" ${d.page >= d.pages ? 'disabled' : ''}>${esc(T('Older'))}</button></div>` : '';
      stamp();
    };
    const load = async () => { setParams(f); const d = await api('audit?' + qs()); if (gen === routeGen) paint(d); };
    paint(first);
    let t;
    $('#aq').oninput = e => { clearTimeout(t); t = setTimeout(() => { f.q = e.target.value.trim(); f.page = 1; load().catch(fail); }, 300); };
    view.addEventListener('pick', e => { if (e.detail.id === 'awho') f.who = e.detail.value; if (e.detail.id === 'aact') f.action = e.detail.value; f.page = 1; load().catch(fail); });
    $('#adays').onclick = e => { const b = e.target.closest('button'); if (!b) return; f.days = b.dataset.v; f.page = 1; for (const x of $$('#adays button')) x.setAttribute('aria-pressed', String(x === b)); load().catch(fail); };
    $('#afoot').onclick = e => { const b = e.target.closest('[data-pg]'); if (!b) return; f.page += +b.dataset.pg; load().catch(fail); };
    $$('[data-exp]').forEach(b => b.onclick = () => busy(b, async () => {
      const d = await api('audit?' + qs({ export: 1, page: '' }));
      const kind = b.dataset.exp, stampName = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      // CSV cells: quoted, and a leading = + - @ tab or CR gets a ' so spreadsheets never run it as a formula (SECURITY.md #14).
      const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const blob = kind === 'json' ? new Blob([d.rows.map(r => JSON.stringify(r)).join('\n') + '\n'], { type: 'application/x-ndjson' })
        : new Blob(['time,admin,action,target,details,ip\n' + d.rows.map(r => [new Date(r.at * 1000).toISOString(), r.who, r.action, r.target, r.detail ? JSON.stringify(r.detail) : '', r.ip].map(cell).join(',')).join('\n') + '\n'], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), { href: url, download: `aao285-audit-${stampName}.${kind === 'json' ? 'jsonl' : 'csv'}` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 2000); toast(T('{n} exported', { n: plural(d.total, 'entry') }));
    }).catch(fail));
  };

  /* Settings: language, console sessions, sign-in history, access policy, super-admins */
  /* ---------------- Mail (mail.py, mail_admin.py, docs/MAIL.md) ---------------- */
  // Templates (preview, edit, builder, test send), automations (platform event -> template), the send log, the
  // admin@aao285.gg inbox, account review and the mailbox settings. Previews open in a sandboxed frame served by
  // /api/admin/mail/render/<id> (inline styles and https pictures only, no scripts).
  const MAIL_TABS = () => [['', T('Overview')], ['campaigns', T('Announcements')], ['templates', T('Templates')], ['automations', T('Automations')], ['log', T('Sent log')], ['inbox', T('Inbox')], ['review', T('Account review'), counts.review], ['settings', T('Settings')]];
  const MAIL_STATUS = { sent: 'tag-green', queued: '', retry: 'tag-gold', failed: 'tag-red', off: 'tag-gold', limited: 'tag-gold' };
  const mailFrame = (id, h = 560) => `<iframe class="mail-frame" sandbox="" referrerpolicy="no-referrer" src="/api/admin/mail/render/${esc(id)}" height="${h}" title="${esc(T('Preview'))}"></iframe>`;
  const BLOCK_TYPES = [['eyebrow', T('Small heading')], ['heading', T('Title')], ['text', T('Paragraph')], ['button', T('Button')], ['rows', T('Info rows')], ['note', T('Small print')], ['divider', T('Line')], ['image', T('Picture')]];
  VIEWS.mail = async gen => {
    const { sub } = parseHash(); const tools = ptabs(MAIL_TABS(), sub, 'mail');
    const fn = { campaigns: mailCampaigns, templates: mailTemplates, automations: mailAutomations, log: mailLog, inbox: mailInbox, review: mailReview, settings: mailSettings }[sub] || mailOverview;
    return fn(gen, tools);
  };
  async function mailOverview(gen, tools) {
    page(T('Community'), T('Mail'), { lead: T('Emails the platform sends from no-reply@aao285.gg, the admin@aao285.gg inbox and the automations behind them.'), tools });
    const d = await api('mail'); if (gen !== routeGen) return; counts.review = d.review;
    const c = d.config, sent = Object.values(d.stats).reduce((a, x) => a + x.sent24h, 0), failed = Object.values(d.stats).reduce((a, x) => a + x.failed7d, 0);
    const warn = !c.configured ? `<div class="alert"><span class="t">${esc(T('Sending is off'))}</span><span class="d">${esc(c.senderPassword ? T('Turn sending on in Settings.') : T('Save the password of the sender mailbox (no-reply@aao285.gg) in Settings, then turn sending on.'))}</span></div>` : '';
    view.innerHTML = `${warn}<div class="tiles mail-tiles">
      <div class="tile"><span class="label">${esc(T('Sending'))}</span><b>${esc(c.configured ? T('On') : T('Off'))}</b><span class="sub-line">${esc(c.sender.address)} · ${esc(c.sender.host)}</span></div>
      <div class="tile"><span class="label">${esc(T('Sent in 24 h'))}</span><b>${sent}</b><span class="sub-line">${esc(T('{n} not sent in 7 days', { n: failed }))}</span></div>
      <div class="tile"><span class="label">${esc(T('Automations on'))}</span><b>${d.automations.filter(a => a.enabled && !a.waiting).length} / ${d.automations.length}</b><span class="sub-line">${esc(T('{n} templates', { n: d.templates }))}</span></div>
      <div class="tile"><span class="label">${esc(T('Account review'))}</span><b>${esc(c.review ? T('On') : T('Off'))}</b><span class="sub-line">${esc(T('{n} waiting', { n: d.review }))}</span></div></div>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Latest mails'))}</h2><a class="btn btn-small btn-outline" href="#mail/log">${esc(T('Sent log'))}</a></div>${logTable(d.recent)}</section>`;
    stamp();
  }
  const logTable = rows => rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Time'))}</th><th>${esc(T('To'))}</th><th>${esc(T('Mail'))}</th><th>${esc(T('Status'))}</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td class="nowrap">${esc(ago(r.at))}<span class="sub-line">${esc(fmtDate(r.at))}</span></td><td class="nowrap">${esc(r.to)}${r.user ? `<span class="sub-line"><button class="pname" data-player="${esc(r.user)}"><span>${esc(r.user)}</span></button></span>` : ''}</td>
      <td class="wrap">${esc(r.subject)}<span class="sub-line faint">${esc(r.template || '')}${r.event ? ' · ' + esc(r.event) : ''}${r.by ? ' · ' + esc(r.by) : ''}</span></td>
      <td class="nowrap"><span class="tag ${MAIL_STATUS[r.status] || ''}">${esc(r.status)}</span>${r.error ? `<span class="sub-line wrap">${esc(r.error)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`
    : empty(T('Nothing here'), esc(T('No mail sent yet.')), 'inbox');
  async function previewMail(req, title) {
    const p = await api('mail/preview', req);
    await modal({ title: title || T('Preview'), size: 'wide', info: true, confirm: T('Close'),
      body: `<p class="mail-subj"><span class="hint">${esc(T('Subject'))}</span> <b>${esc(p.subject)}</b> <span class="hint">· ${esc(Math.round(p.size / 1024))} KB</span></p>${mailFrame(p.view)}
        ${p.vars?.length ? `<p class="hint">${esc(T('Variables'))}: ${p.vars.map(v => `<code>{{${esc(v)}}}</code>`).join(' ')}</p>` : ''}` });
  }
  async function mailTemplates(gen, tools) {
    page(T('Community'), T('Mail templates'), { lead: T('The 17 AAO285 designs and your own templates. {{name}} is filled in when a mail is sent; pictures load from aao285.gg/assets/mail.'), tools });
    const d = await api('mail/templates'); if (gen !== routeGen) return;
    const cat = { account: T('Account'), security: T('Security'), discipline: T('Discipline'), social: T('Social'), progress: T('Progress'), news: T('News') };
    view.innerHTML = `<section class="panel"><div class="panel-head"><h2>${esc(T('Templates'))}</h2><span class="grow"></span>
      <button class="btn btn-small" type="button" id="mtUpload">${esc(T('Upload HTML'))}</button><button class="btn btn-small btn-primary" type="button" id="mtNew">${esc(T('New template'))}</button></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Template'))}</th><th>${esc(T('Type'))}</th><th>${esc(T('Used by'))}</th><th>${esc(T('Variables'))}</th><th></th></tr></thead><tbody>
      ${d.templates.map(t => `<tr><td class="wrap"><b>${esc(t.name)}</b> ${t.custom ? `<span class="tag">${esc(T('custom'))}</span>` : t.overridden ? `<span class="tag tag-gold">${esc(T('edited'))}</span>` : ''}<span class="sub-line mono faint">${esc(t.key)}</span><span class="sub-line">${esc(t.subject)}</span></td>
        <td class="nowrap">${esc(cat[t.category] || t.category)}</td><td class="wrap">${t.events.map(e => `<span class="tag">${esc(e)}</span>`).join(' ') || '<span class="faint">-</span>'}</td>
        <td class="wrap mono small">${t.vars.map(esc).join(', ')}</td>
        <td class="act"><button class="btn btn-small btn-outline" data-mtv="${esc(t.key)}">${esc(T('Preview'))}</button><button class="btn btn-small btn-outline" data-mte="${esc(t.key)}">${esc(T('Edit'))}</button><button class="btn btn-small btn-outline" data-mtt="${esc(t.key)}">${esc(T('Test'))}</button>
          ${t.custom ? `<button class="btn btn-small btn-outline" data-mtd="${esc(t.key)}">${esc(T('Delete'))}</button>` : t.overridden ? `<button class="btn btn-small btn-outline" data-mtd="${esc(t.key)}">${esc(T('Original'))}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>`;
    $$('[data-mtv]').forEach(b => b.onclick = () => busy(b, () => previewMail({ key: b.dataset.mtv }, b.closest('tr').querySelector('b').textContent)).catch(fail));
    $$('[data-mtt]').forEach(b => b.onclick = async () => {
      const r = await modal({ title: T('Test send'), confirm: T('Send'), body: `<p class="hint">${esc(T('The template goes out with its sample values.'))}</p>`,
        fields: [{ name: 'to', label: T('Send to'), type: 'email', required: true, value: localStorage.getItem('aacMailTest') || '' }],
        onSubmit: v => { localStorage.setItem('aacMailTest', v.to); return api('mail/test', { key: b.dataset.mtt, to: v.to }); } });
      if (r) toast(r.status === 'queued' ? T('Test mail queued to {t}', { t: r.to }) : T('Not sent: {e}', { e: r.error || r.status }), r.status !== 'queued');
    });
    $$('[data-mtd]').forEach(b => b.onclick = async () => {
      if (!await confirmAction(T('Delete'), `<p>${esc(T('Remove {k}? A built-in template goes back to the original design.', { k: b.dataset.mtd }))}</p>`, T('Delete'))) return;
      try { await api('mail/template/delete', { key: b.dataset.mtd }); toast(T('Deleted')); route(); } catch (x) { fail(x); }
    });
    $$('[data-mte]').forEach(b => b.onclick = async () => { try { const t = await api('mail/template/' + b.dataset.mte); t.blocks ? builder(t) : htmlEditor(t); } catch (x) { fail(x); } });
    $('#mtNew').onclick = () => builder(null);
    $('#mtUpload').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.html,.htm,text/html'; i.onchange = async () => { const f = i.files[0]; if (!f) return; htmlEditor({ key: f.name.toLowerCase().replace(/\.html?$/, '').replace(/[^a-z0-9-]+/g, '-').slice(0, 40), name: f.name, subject: '', html: await f.text(), custom: true, category: 'news' }); }; i.click(); };
  }
  async function htmlEditor(t) {
    const isNew = !t.builtin && !t.custom ? true : false;
    const r = await modal({ title: t.builtin ? T('Edit {n}', { n: t.name }) : T('Template'), size: 'wide', confirm: T('Save'),
      body: t.builtin ? `<p class="hint">${esc(T('Your changes replace the original design for this template; "Original" in the list brings it back.'))}</p>` : '',
      fields: [...(t.builtin ? [] : [{ name: 'key', label: T('Key'), value: t.key, required: true, hint: T('a-z, 0-9 and -, used in automations') }, { name: 'name', label: T('Name'), value: t.name, required: true },
        { name: 'category', label: T('Type'), type: 'select', value: t.category || 'news', options: [['news', T('News')], ['account', T('Account')], ['security', T('Security')], ['discipline', T('Discipline')], ['social', T('Social')], ['progress', T('Progress')]] }]),
        { name: 'subject', label: T('Subject'), value: t.subject, required: true }, { name: 'html', label: 'HTML', type: 'textarea', value: t.html, max: 200000, required: true }],
      onSubmit: v => api('mail/template', { ...v, key: t.builtin ? t.key : v.key }) });
    if (r) { toast(T('Template saved')); route(); }
    void isNew;
  }
  // Builder: blocks in the house frame (header picture, logo, footer with the links), live preview on demand.
  async function builder(t) {
    let blocks = t?.blocks ? JSON.parse(JSON.stringify(t.blocks)) : [{ type: 'eyebrow', text: 'AAO285' }, { type: 'heading', text: 'Hello {{username}}' }, { type: 'text', text: '' }, { type: 'button', text: 'Play now', url: 'https://play.aao285.gg/' }];
    const row = (b, i) => `<div class="mb-row" data-i="${i}"><select class="input s" data-k="type">${BLOCK_TYPES.map(([v, l]) => `<option value="${v}" ${v === b.type ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      ${b.type === 'divider' ? '<span class="grow faint">—</span>' : b.type === 'rows' ? `<textarea class="input" data-k="rows" rows="3" placeholder="${esc(T('One row per line: Label | Value'))}">${esc((b.rows || []).map(x => x.label + ' | ' + x.value).join('\n'))}</textarea>`
        : `<textarea class="input" data-k="text" rows="${b.type === 'text' || b.type === 'note' ? 3 : 1}" placeholder="${esc(b.type === 'image' ? T('Picture description') : T('Text, {{variables}} allowed'))}">${esc(b.text || '')}</textarea>`}
      ${b.type === 'button' || b.type === 'image' ? `<input class="input s" data-k="${b.type === 'button' ? 'url' : 'src'}" value="${esc(b.url || b.src || '')}" placeholder="https://…">` : ''}
      <span class="mb-act"><button type="button" class="btn btn-small btn-outline" data-mv="-1" aria-label="${esc(T('Up'))}">↑</button><button type="button" class="btn btn-small btn-outline" data-mv="1" aria-label="${esc(T('Down'))}">↓</button><button type="button" class="btn btn-small btn-outline" data-rm aria-label="${esc(T('Remove'))}">✕</button></span></div>`;
    const p = modal({ title: t ? T('Edit {n}', { n: t.name }) : T('New template'), size: 'wide', confirm: T('Save'),
      body: `<div class="mb"><div class="mb-blocks" id="mbBlocks"></div><div class="mb-tools"><select class="input s" id="mbAddType">${BLOCK_TYPES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select><button type="button" class="btn btn-small" id="mbAdd">${esc(T('Add block'))}</button><span class="grow"></span><button type="button" class="btn btn-small btn-outline" id="mbPreview">${esc(T('Preview'))}</button></div><div id="mbFrame"></div></div>`,
      fields: [{ name: 'key', label: T('Key'), value: t?.key || '', required: true, hint: T('a-z, 0-9 and -, used in automations') }, { name: 'name', label: T('Name'), value: t?.name || '', required: true },
        { name: 'subject', label: T('Subject'), value: t?.subject || '', required: true }, { name: 'preheader', label: T('Preview line (inbox)'), value: t?.preheader || '' },
        { name: 'category', label: T('Type'), type: 'select', value: t?.category || 'news', options: [['news', T('News')], ['account', T('Account')], ['security', T('Security')], ['discipline', T('Discipline')], ['social', T('Social')], ['progress', T('Progress')]] }],
      onSubmit: v => { read(); return api('mail/template', { ...v, blocks }); } });
    const form = modal.form, box = $('#mbBlocks', form);
    const draw = () => { box.innerHTML = blocks.map(row).join(''); };
    const read = () => { blocks = $$('.mb-row', box).map(r => { const b = { type: $('[data-k=type]', r).value }; const g = k => $(`[data-k=${k}]`, r)?.value ?? '';
      if (b.type === 'rows') b.rows = g('rows').split('\n').filter(x => x.trim()).map(x => { const [l, ...v] = x.split('|'); return { label: l.trim(), value: v.join('|').trim() }; });
      else if (b.type !== 'divider') b.text = g('text');
      if (b.type === 'button') b.url = g('url'); if (b.type === 'image') b.src = g('src'); return b; }); };
    draw();
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); });
    box.addEventListener('change', e => { if (e.target.dataset.k === 'type') { read(); draw(); } });
    box.addEventListener('click', e => { const r = e.target.closest('.mb-row'); if (!r) return; const i = +r.dataset.i; read();
      if (e.target.closest('[data-rm]')) blocks.splice(i, 1); else if (e.target.closest('[data-mv]')) { const j = i + +e.target.closest('[data-mv]').dataset.mv; if (j >= 0 && j < blocks.length) [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; } else return; draw(); });
    $('#mbAdd', form).onclick = () => { read(); blocks.push({ type: $('#mbAddType', form).value, text: '' }); draw(); };
    $('#mbPreview', form).onclick = e => busy(e.target, async () => { read(); const r = await api('mail/preview', { blocks, preheader: form.elements.preheader.value, subject: form.elements.subject.value }); $('#mbFrame', form).innerHTML = mailFrame(r.view, 480); }).catch(x => toast(x.message, true));
    if (await p) { toast(T('Template saved')); route(); }
  }
  // Announcements (mail campaigns): write, preview, test-send to yourself, approve with the step-up code -> every confirmed
  // address (news: not the ones who unsubscribed) and, when ticked, the same text to Discord #announcements.
  const CAMPAIGN_FIELDS = (c = {}) => { const v = c.values || {}; return [
    { name: 'kind', label: T('Kind'), type: 'seg', value: c.template === 'policy-update' ? 'policy' : 'news', options: [['news', T('Announcement')], ['policy', T('Policy / rules update')]], hint: T('Announcements go to players who did not unsubscribe. Policy updates go to every account holder (a service notice).') },
    { name: 'title', label: T('Title (also the subject)'), value: v.title || '', required: true, max: 120 },
    { name: 'intro', label: T('First line'), value: v.intro || '', max: 300, placeholder: T('One sentence under the title') },
    { name: 'html', label: T('Text'), type: 'html', value: c.html || '' },
    { name: 'ctaText', label: T('Button text'), value: v.cta_text || '', max: 40, placeholder: T('Play now') },
    { name: 'ctaUrl', label: T('Button link (https)'), value: v.cta_url || '', max: 300, placeholder: 'https://play.aao285.gg' },
    { name: 'effective', label: T('Effective date (policy updates)'), value: v.effective || '', max: 60, placeholder: T('e.g. 1 December 2026') },
    { name: 'discord', label: T('Also post on Discord (#announcements)'), type: 'select', value: c.discord === false ? '0' : '1', options: [['1', T('Yes')], ['0', T('No')]] },
  ]; };
  const campaignBody = f => ({ kind: f.kind, title: f.title, intro: f.intro, html: f.html, ctaText: f.ctaText, ctaUrl: f.ctaUrl, effective: f.effective, discord: f.discord === '1' });
  // Quick templates: a starting point the editor opens with (the owner edits everything before sending).
  const CAMPAIGN_TEMPLATES = () => [
    ['blank', T('Blank'), {}],
    ['short', T('Short notice'), { kind: 'news', title: T('A short note from AAO285'), intro: '', html: '<p>' + T('One or two sentences. What, when, where.') + '</p><p>Hooah!<br>' + T('The AAO285 team') + '</p>' }],
    ['server', T('New server'), { kind: 'news', eyebrow: 'NEW SERVER', title: T('A new official server: NAME'), intro: T('A new place to play, listed from today.'), html: '<p>Soldiers,</p><ul><li>' + T('Server: NAME') + '</li><li>' + T('Location: CITY, COUNTRY') + '</li><li>' + T('Game: America\'s Army 2.8.5, 24 slots') + '</li></ul><p>' + T('You will see it on the server list on play.aao285.gg and in the launcher.') + '</p><p>Hooah!<br>' + T('The AAO285 team') + '</p>', ctaText: T('Join now'), ctaUrl: 'https://play.aao285.gg/' }],
    ['event', T('Event'), { kind: 'news', eyebrow: 'EVENT', title: T('EVENT NAME: DATE'), intro: T('Mark the date.'), html: '<p>' + T('What: ...') + '<br>' + T('When: ...') + '<br>' + T('Where: server ...') + '</p><p>' + T('Sign up on Discord in #events.') + '</p>', ctaText: T('Details on Discord'), ctaUrl: 'https://discord.gg/seBRugCdmt' }],
    ['maintenance', T('Maintenance'), { kind: 'news', eyebrow: 'MAINTENANCE', title: T('Maintenance on DATE, TIME'), intro: T('The servers restart; the launcher updates itself.'), html: '<p>' + T('What changes: ...') + '</p><p>' + T('Expected downtime: ... minutes.') + '</p>' }],
    ['policy', T('Policy / rules update'), { kind: 'policy', eyebrow: 'POLICY UPDATE', title: T('We updated our Terms of Service'), intro: T('Being transparent: here is what changed and from when it applies.'), html: '<h3>' + T('What changed') + '</h3><ul><li>...</li></ul><h3>' + T('Why') + '</h3><p>...</p>', ctaText: T('Read the new terms'), ctaUrl: 'https://aao285.gg/terms/', effective: '' }],
  ];
  // the form values back from what the server stored (the paragraphs' source text is rebuilt from the safe HTML)
  const textOf = c => { const v = c.values || {}; const text = (v.body_html || '').replace(/<li>/g, '- ').replace(/<\/li>/g, '\n').replace(/<\/p>/g, '\n\n').replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').trim(); return { title: v.title, intro: v.intro, text, ctaText: v.cta_text, ctaUrl: v.cta_url, effective: v.effective, discord: c.discord }; };
  async function mailCampaigns(gen, tools) {
    page(T('Community'), T('Announcements'), { lead: T('One mail to everyone: new servers, events, changes to the rules or the policies. Write it, preview it, send a test to yourself, then approve. Discord gets the same post.'), tools });
    const d = await api('mail/campaigns'); if (gen !== routeGen) return;
    const ST = { draft: '', sending: 'tag-gold', done: 'tag-green' };
    view.innerHTML = `<section class="panel"><div class="panel-head"><h2>${esc(T('Campaigns'))}</h2><span class="hint">${esc(T('{a} players get announcements · {b} get policy notices', { a: d.recipients['announcement'], b: d.recipients['policy-update'] }))}${d.configured ? '' : ' · <span class="tag tag-gold">' + esc(T('Sending is off')) + '</span>'}${d.discord ? '' : ' · <span class="tag tag-gold">' + esc(T('Discord not connected')) + '</span>'}</span><span class="grow"></span>
      <button class="btn btn-small btn-primary" type="button" id="cpNew">${esc(T('New announcement'))}</button></div>
      ${d.campaigns.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Title'))}</th><th>${esc(T('Kind'))}</th><th>${esc(T('Status'))}</th><th>${esc(T('Sent'))}</th><th></th></tr></thead><tbody>
      ${d.campaigns.map(c => `<tr><td class="wrap"><b>${esc(c.subject)}</b><span class="sub-line faint">${esc(c.by || '')} · ${esc(fmtDate(c.createdAt))}${c.discord ? ' · Discord' : ''}</span></td><td class="nowrap">${esc(c.template === 'policy-update' ? T('Policy update') : T('Announcement'))}</td>
        <td class="nowrap"><span class="tag ${ST[c.status] || ''}">${esc(c.status)}</span></td><td class="nowrap">${c.sent || 0} / ${c.total || 0}${c.failed ? ` <span class="tag tag-red">${c.failed} ${esc(T('failed'))}</span>` : ''}</td>
        <td class="nowrap"><button class="btn btn-small btn-outline" data-cpv="${esc(c.id)}">${esc(T('Preview'))}</button> ${c.status === 'draft' ? `<button class="btn btn-small btn-outline" data-cpe="${esc(c.id)}">${esc(T('Edit'))}</button> <button class="btn btn-small btn-outline" data-cpt="${esc(c.id)}">${esc(T('Test to me'))}</button> <button class="btn btn-small btn-primary" data-cps="${esc(c.id)}">${esc(T('Approve and send'))}</button> <button class="btn btn-small btn-danger" data-cpd="${esc(c.id)}">${esc(T('Delete'))}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty(T('No announcements yet'), esc(T('Write the first one.')), 'inbox')}</section>`;
    const byId = id => d.campaigns.find(c => c.id === id);
    const edit = async c => { const r = await modal({ title: c && c.id ? T('Edit announcement') : T('New announcement'), confirm: T('Save draft'), size: 'wide', fields: CAMPAIGN_FIELDS(c ? { ...c, html: c.html || (c.values || {}).body_html || '' } : {}), onSubmit: v => api('mail/campaign', { ...campaignBody(v), id: c?.id }) }); if (r) { toast(T('Draft saved')); go('mail/campaigns'); } };
    $('#cpNew').onclick = async () => { const r = await modal({ title: T('New announcement'), confirm: T('Open the editor'), fields: [{ name: 't', label: T('Start from'), type: 'select', value: 'blank', options: CAMPAIGN_TEMPLATES().map(([k, l]) => [k, l]) }] }); if (!r) return; const tpl = CAMPAIGN_TEMPLATES().find(x => x[0] === r.t)[2]; edit(tpl.title ? { template: tpl.kind === 'policy' ? 'policy-update' : 'announcement', values: { title: tpl.title, intro: tpl.intro, cta_text: tpl.ctaText, cta_url: tpl.ctaUrl, effective: tpl.effective, body_html: tpl.html, eyebrow: tpl.eyebrow }, html: tpl.html } : null); };
    $$('[data-cpe]').forEach(b => b.onclick = () => edit(byId(b.dataset.cpe)));
    $$('[data-cpv]').forEach(b => b.onclick = async () => { const c = byId(b.dataset.cpv); try { await previewMail({ key: c.template, values: { ...c.values, username: 'Soldier' } }, c.subject); } catch (x) { fail(x); } });
    $$('[data-cpt]').forEach(b => b.onclick = async () => { const c = byId(b.dataset.cpt); const r = await modal({ title: T('Test send'), confirm: T('Send test'), fields: [{ name: 'to', label: T('To (your address)'), type: 'email', value: localStorage.getItem('aacMailTest') || '', required: true }],
      onSubmit: v => { localStorage.setItem('aacMailTest', v.to); const cv = c.values || {}; return api('mail/campaign/test', { kind: c.template === 'policy-update' ? 'policy' : 'news', title: cv.title, intro: cv.intro, html: cv.body_html, ctaText: cv.cta_text, ctaUrl: cv.cta_url, effective: cv.effective, to: v.to }); } }); if (r) toast(T('Test sent: {s}', { s: r.status })); });
    $$('[data-cps]').forEach(b => b.onclick = async () => { const c = byId(b.dataset.cps); const r = await modal({ title: T('Approve and send'), danger: true, stepUp: true, confirm: T('Send to {n} players', { n: c.total }), body: T('"{t}" goes out to every recipient now and cannot be recalled.', { t: c.subject }) + (c.discord ? ' ' + T('The same post lands on Discord.') : ''),
      onSubmit: v => api('mail/campaign/send', { id: c.id, code: v.code }) }); if (r) { toast(T('Sending')); go('mail/campaigns'); } });
    $$('[data-cpd]').forEach(b => b.onclick = async () => { const c = byId(b.dataset.cpd); if (await modal({ title: T('Delete draft'), danger: true, confirm: T('Delete'), body: esc(c.subject), onSubmit: () => api('mail/campaign/delete', { id: c.id }) })) go('mail/campaigns'); });
    stamp();
  }
  async function mailAutomations(gen, tools) {
    page(T('Community'), T('Mail automations'), { lead: T('What the platform mails by itself. Security and discipline mails always go out; social and progress mails only to confirmed addresses that did not turn them off.'), tools });
    const d = await api('mail/automations'); if (gen !== routeGen) return;
    view.innerHTML = `<section class="panel"><div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('When'))}</th><th>${esc(T('Template'))}</th><th>${esc(T('Sent'))}</th><th>${esc(T('On'))}</th></tr></thead><tbody>
      ${d.automations.map(a => { const s = d.stats[a.event] || {}; return `<tr><td class="wrap"><b>${esc(a.label)}</b><span class="sub-line mono faint">${esc(a.event)}</span>${a.waiting ? `<span class="sub-line"><span class="tag tag-gold">${esc(a.waiting)}</span></span>` : ''}</td>
        <td><select class="input s" data-mat="${esc(a.event)}">${d.templates.map(t => `<option value="${esc(t.key)}" ${t.key === a.template ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td>
        <td class="nowrap">${esc(T('{a} in 24 h · {b} in 7 days', { a: s.sent24h || 0, b: s.sent7d || 0 }))}${s.failed7d ? `<span class="sub-line"><span class="tag tag-gold">${esc(T('{n} not sent', { n: s.failed7d }))}</span></span>` : ''}${s.last ? `<span class="sub-line faint">${esc(ago(s.last))}</span>` : ''}</td>
        <td><label class="check"><input type="checkbox" data-mae="${esc(a.event)}" ${a.enabled ? 'checked' : ''} ${a.waiting ? 'disabled' : ''}></label></td></tr>`; }).join('')}</tbody></table></div></section>`;
    $$('[data-mae]').forEach(i => i.onchange = () => api('mail/automation', { event: i.dataset.mae, enabled: i.checked }).then(() => toast(i.checked ? T('Automation on') : T('Automation off'))).catch(x => { i.checked = !i.checked; fail(x); }));
    $$('[data-mat]').forEach(s => s.onchange = () => api('mail/automation', { event: s.dataset.mat, template: s.value }).then(() => toast(T('Template changed'))).catch(fail));
    stamp();
  }
  async function mailLog(gen, tools) {
    const p = params(), st = p.get('status') || '', q = p.get('q') || '';
    page(T('Community'), T('Sent log'), { lead: T('Every mail the platform sent or tried to send, newest first.'), tools });
    const d = await api('mail/log?status=' + enc(st) + '&q=' + enc(q) + '&limit=300'); if (gen !== routeGen) return;
    view.innerHTML = `<section class="panel"><div class="filters"><div class="seg s" role="group">${[['', T('All')], ['sent', T('Sent')], ['failed', T('Failed')], ['off', T('Off')], ['limited', T('Limited')], ['retry', T('Retrying')]].map(([k, l]) => `<button type="button" data-mls="${k}" aria-pressed="${st === k}">${esc(l)}</button>`).join('')}</div>
      <form id="mlSearch" class="search"><input class="input s" name="q" value="${esc(q)}" placeholder="${esc(T('Address, player or subject'))}"></form></div>${logTable(d.rows)}</section>`;
    $$('[data-mls]').forEach(b => b.onclick = () => go('mail/log?status=' + b.dataset.mls + (q ? '&q=' + enc(q) : '')));
    $('#mlSearch').onsubmit = e => { e.preventDefault(); go('mail/log?status=' + st + '&q=' + enc(e.target.q.value.trim())); };
    stamp();
  }
  async function mailInbox(gen, tools) {
    const p = params(), folder = p.get('folder') || 'INBOX', uid = p.get('m');
    page(T('Community'), 'admin@aao285.gg', { lead: T('The inbox of admin@aao285.gg: appeals, server requests and replies from players. Replies go out from admin@aao285.gg.'), tools });
    let d;
    try { d = await api('mail/inbox?folder=' + enc(folder)); }
    catch (x) { if (gen !== routeGen) return; view.innerHTML = `<section class="panel">${empty(T('Inbox not connected'), esc(x.message) + `<p><a class="btn btn-small" href="#mail/settings">${esc(T('Settings'))}</a></p>`, 'inbox')}</section>`; return; }
    if (gen !== routeGen) return;
    view.innerHTML = `<div class="mail-inbox"><section class="panel mi-list"><div class="panel-head"><h2>${esc(folder)}</h2><span class="grow"></span><button class="btn btn-small" id="miFolders">${esc(T('Folders'))}</button><button class="btn btn-small btn-primary" id="miNew">${esc(T('Write'))}</button></div>
      ${d.messages.length ? `<ul class="mi-items">${d.messages.map(m => `<li><button type="button" class="mi-item ${m.seen ? '' : 'unread'} ${m.uid === uid ? 'on' : ''}" data-mi="${esc(m.uid)}"><b>${esc(m.from)}</b><span>${esc(m.subject || T('(no subject)'))}</span><span class="faint">${esc(m.at ? ago(m.at) : '')}</span></button></li>`).join('')}</ul>` : empty(T('Nothing here'), '', 'inbox', true)}</section>
      <section class="panel mi-read" id="miRead">${uid ? skeleton(4) : empty(T('Pick a message'), '', 'inbox', true)}</section></div>`;
    $$('[data-mi]').forEach(b => b.onclick = () => go('mail/inbox?folder=' + enc(folder) + '&m=' + b.dataset.mi));
    $('#miNew').onclick = () => composeMail({});
    $('#miFolders').onclick = async () => { try { const f = await api('mail/inbox/folders'); const r = await modal({ title: T('Folders'), confirm: T('Open'), fields: [{ name: 'f', label: T('Folder'), type: 'select', value: folder, options: f.folders.map(x => [x.name, x.name]) }] }); if (r) go('mail/inbox?folder=' + enc(r.f)); } catch (x) { fail(x); } };
    if (uid) {
      try {
        const m = await api('mail/inbox/' + uid + '?folder=' + enc(folder)); if (gen !== routeGen) return;
        $('#miRead').innerHTML = `<div class="panel-head"><h2 class="wrap">${esc(m.subject || T('(no subject)'))}</h2></div>
          <p class="mi-meta"><b>${esc(m.from)}</b><span class="faint"> → ${esc(m.to)}${m.cc ? ' · cc ' + esc(m.cc) : ''} · ${esc(m.date || '')}</span></p>
          ${m.view ? mailFrame(m.view, 520) : `<pre class="mi-text">${esc(m.text)}</pre>`}
          ${m.attachments.length ? `<p class="hint">${esc(T('Attachments'))}: ${m.attachments.map(a => esc(a.name) + ' (' + Math.round(a.size / 1024) + ' KB)').join(', ')}</p>` : ''}
          <div class="foot-row"><button class="btn btn-primary" id="miReply">${esc(T('Reply'))}</button><button class="btn btn-outline" id="miTrash">${esc(T('Delete'))}</button></div>`;
        $('#miReply').onclick = () => composeMail({ uid, folder, to: m.replyTo || m.from, subject: /^re:/i.test(m.subject) ? m.subject : 'Re: ' + m.subject });
        $('#miTrash').onclick = async () => { if (!await confirmAction(T('Delete'), `<p>${esc(T('Move this message to the trash?'))}</p>`, T('Delete'))) return; try { await api('mail/inbox/trash', { uid, folder }); toast(T('Deleted')); go('mail/inbox?folder=' + enc(folder)); } catch (x) { fail(x); } };
      } catch (x) { $('#miRead').innerHTML = empty(T('Not loaded'), esc(x.message), 'inbox', true); }
    }
    stamp();
  }
  async function composeMail({ uid, folder, to = '', subject = '' }) {
    const r = await modal({ title: uid ? T('Reply') : T('New mail'), size: 'wide', confirm: T('Send'),
      body: `<p class="hint">${esc(T('Sent from admin@aao285.gg and saved in Sent.'))}</p>`,
      fields: [{ name: 'to', label: T('To'), value: to, required: true }, { name: 'subject', label: T('Subject'), value: subject }, { name: 'text', label: T('Message'), type: 'textarea', max: 20000, required: true }],
      onSubmit: v => api(uid ? 'mail/inbox/reply' : 'mail/inbox/compose', { ...v, uid, folder }) });
    if (r) toast(T('Sent to {t}', { t: r.to }));
  }
  async function mailReview(gen, tools) {
    page(T('Community'), T('Account review'), { lead: T('With review on (Mail settings), new accounts can sign in but not join a server until staff approve them. The player gets an email for each step.'), tools });
    const d = await api('mail/review'); if (gen !== routeGen) return; counts.review = d.rows.length;
    view.innerHTML = `${d.enabled ? '' : `<div class="alert"><span class="t">${esc(T('Review is off'))}</span><span class="d">${esc(T('New accounts can play right away. Turn review on in Mail settings.'))}</span></div>`}
      <section class="panel">${d.rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Player'))}</th><th>${esc(T('Email'))}</th><th>${esc(T('Created'))}</th><th></th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td><button class="pname" data-player="${esc(r.username)}"><span>${esc(r.username)}</span></button>${r.country ? ' ' + flag(r.country, 'flag s') : ''}<span class="sub-line faint">${esc(r.providers.join(', '))}</span></td><td>${esc(r.email || '-')}</td><td class="nowrap">${esc(ago(r.created))}</td>
        <td class="act"><button class="btn btn-small btn-primary" data-rv="${esc(r.username)}" data-to="approved">${esc(T('Approve'))}</button><button class="btn btn-small btn-outline" data-rv="${esc(r.username)}" data-to="rejected">${esc(T('Reject'))}</button></td></tr>`).join('')}</tbody></table></div>`
        : empty(T('Nothing here'), esc(T('No account waits for review.')), 'shield')}</section>`;
    $$('[data-rv]').forEach(b => b.onclick = async () => {
      const rej = b.dataset.to === 'rejected';
      const r = await modal({ title: rej ? T('Reject {p}', { p: b.dataset.rv }) : T('Approve {p}', { p: b.dataset.rv }), confirm: rej ? T('Reject') : T('Approve'), danger: rej,
        fields: rej ? [{ name: 'reason', label: T('Reason (sent to the player)'), type: 'textarea', max: 300, required: true }] : [],
        onSubmit: v => api('mail/review', { player: b.dataset.rv, status: b.dataset.to, reason: v.reason || '' }) });
      if (r) { toast(rej ? T('Rejected') : T('Approved')); route(); }
    });
    stamp();
  }
  async function mailSettings(gen, tools) {
    page(T('Community'), T('Mail settings'), { lead: T('Mailboxes of aao285.gg at dhosting (SPF allows only their servers, so the mail goes out through their SMTP). Passwords are stored on the server only and never shown again.'), tools });
    const c = await api('mail/settings'); if (gen !== routeGen) return;
    const inp = (n, l, v, type = 'text', hint = '') => `<label class="field"><span class="label">${esc(l)}</span><input class="input" name="${n}" type="${type}" value="${esc(v ?? '')}" autocomplete="off">${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</label>`;
    const pw = (n, set) => `<label class="field"><span class="label">${esc(T('Password'))} ${set ? `<span class="tag tag-green">${esc(T('saved'))}</span>` : `<span class="tag tag-gold">${esc(T('not set'))}</span>`}</span><input class="input" name="${n}" type="password" autocomplete="new-password" placeholder="${esc(set ? T('Leave empty to keep it') : '')}"></label>`;
    view.innerHTML = `<form id="msForm" class="ms-grid">
      <section class="panel"><div class="panel-head"><h2>${esc(T('Sending'))}</h2><label class="check"><input type="checkbox" name="enabled" ${c.enabled ? 'checked' : ''}></label></div>
        <p class="hint">${esc(T('Sender mailbox for every automatic mail (create it in the dhosting panel first).'))}</p>
        ${inp('s_name', T('Sender name'), c.sender.name)}${inp('s_address', T('Sender address'), c.sender.address, 'email')}${inp('s_user', T('Login'), c.sender.user)}${pw('senderPassword', c.senderPassword)}
        <div class="row2">${inp('s_host', 'SMTP', c.sender.host)}${inp('s_port', T('Port'), c.sender.port, 'number', '465 SSL · 587 STARTTLS')}</div>
        <button type="button" class="btn btn-small btn-outline" data-mtest="sender">${esc(T('Test the sender login'))}</button></section>
      <section class="panel"><div class="panel-head"><h2>admin@aao285.gg</h2></div>
        <p class="hint">${esc(T('The inbox the console reads (IMAP) and answers from (SMTP).'))}</p>
        ${inp('i_name', T('Sender name'), c.inbox.name)}${inp('i_address', T('Address'), c.inbox.address, 'email')}${inp('i_user', T('Login'), c.inbox.user)}${pw('inboxPassword', c.inboxPassword)}
        <div class="row2">${inp('i_imapHost', 'IMAP', c.inbox.imapHost)}${inp('i_imapPort', T('Port'), c.inbox.imapPort, 'number')}</div>
        <div class="row2">${inp('i_smtpHost', 'SMTP', c.inbox.smtpHost)}${inp('i_smtpPort', T('Port'), c.inbox.smtpPort, 'number')}</div>
        <button type="button" class="btn btn-small btn-outline" data-mtest="inbox">${esc(T('Test the inbox login'))}</button></section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Platform'))}</h2></div>
        ${inp('replyTo', T('Replies go to'), c.replyTo, 'email')}${inp('assetUrl', T('Pictures from'), c.assetUrl)}${inp('playUrl', T('Links open'), c.playUrl)}${inp('hourlyLimit', T('Mails per hour at most'), c.hourlyLimit, 'number')}
        <label class="check-row"><input type="checkbox" name="review" ${c.review ? 'checked' : ''}> <span>${esc(T('Review new accounts before they can join a server'))}</span></label></section>
      <div class="ms-save"><button type="submit" class="btn btn-primary">${esc(T('Save'))}</button><span class="hint">${esc(T('Queue: {n}', { n: c.queue }))}</span></div></form>`;
    const f = $('#msForm');
    const collect = () => { const e = f.elements; const g = n => e[n].value.trim();
      return { enabled: e.enabled.checked, review: e.review.checked, replyTo: g('replyTo'), assetUrl: g('assetUrl'), playUrl: g('playUrl'), hourlyLimit: +g('hourlyLimit') || 300,
        sender: { name: g('s_name'), address: g('s_address'), user: g('s_user'), host: g('s_host'), port: +g('s_port') || 465, security: +g('s_port') === 587 ? 'starttls' : 'ssl' },
        inbox: { name: g('i_name'), address: g('i_address'), user: g('i_user'), imapHost: g('i_imapHost'), imapPort: +g('i_imapPort') || 993, smtpHost: g('i_smtpHost'), smtpPort: +g('i_smtpPort') || 465 },
        senderPassword: e.senderPassword.value, inboxPassword: e.inboxPassword.value }; };
    f.onsubmit = async e => { e.preventDefault(); const body = collect();
      try {
        if (body.senderPassword || body.inboxPassword) { const r = await modal({ title: T('Save mailbox passwords'), confirm: T('Save'), stepUp: true, onSubmit: v => api('mail/settings', { ...body, code: v.code }) }); if (!r) return; }
        else await api('mail/settings', body);
        toast(T('Mail settings saved')); route();
      } catch (x) { fail(x); } };
    $$('[data-mtest]').forEach(b => b.onclick = () => busy(b, async () => { try { const r = await api('mail/settings/test', { which: b.dataset.mtest }); toast(r.detail, false, T('Connected')); } catch (x) { toast(x.message, true); } }));
  }

  VIEWS.settings = async gen => {
    page(T('Security'), T('Settings'), { lead: T('Console language, your sessions, sign-in history and how the console is protected.'), tools: refreshIcon() });
    const d = await api('security'); if (gen !== routeGen) return;
    const pol = d.policy;
    view.innerHTML = `<div class="cols cols-main-wide"><div class="stack">
      <section class="panel"><div class="panel-head"><h2>${esc(T('Console sessions'))}<span class="hint">${esc(plural(d.sessions.length, 'active'))}</span></h2>${d.sessions.length > 1 ? `<button class="btn btn-small btn-danger" id="revOthers">${esc(T('Sign out other sessions'))}</button>` : ''}</div>
        <div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('Admin'))}</th><th>IP</th><th>${esc(T('Signed in'))}</th><th>${esc(T('Last active'))}</th><th></th></tr></thead><tbody>
        ${d.sessions.sort((a, b) => b.current - a.current || b.last - a.last).map(s => `<tr><td class="strong">${esc(s.name)} ${s.current ? `<span class="tag tag-green">${esc(T('This session'))}</span>` : ''}</td><td class="mono">${esc(s.ip || '-')}</td><td>${esc(fmtDate(s.start))}</td><td>${esc(ago(s.last))}</td>
          <td class="act">${s.current ? '' : `<button class="btn btn-small btn-outline" data-rev="${esc(s.id)}">${esc(T('Revoke'))}</button>`}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>${esc(T('Sign-in history'))}</h2><a class="more" href="#audit?action=login">${esc(T('In the audit log'))}</a></div>
        ${d.logins.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(T('When'))}</th><th>${esc(T('Admin'))}</th><th>${esc(T('Result'))}</th><th>IP</th></tr></thead><tbody>
        ${d.logins.slice(0, 40).map(r => `<tr><td class="nowrap">${esc(fmtDate(r.at))}</td><td class="strong">${esc(r.who)}</td><td>${r.action === 'login' ? `<span class="ok">${esc(T('Signed in'))}</span>` : r.action === 'logout' ? `<span class="hint">${esc(T('Signed out'))}</span>` : `<span class="bad">${esc(T('Failed'))}</span>`}</td><td class="mono">${esc(r.ip || '-')}</td></tr>`).join('')}</tbody></table></div>` : empty(T('No sign-ins recorded'), '', 'lock')}</section>
      </div><div class="stack">
      <section class="panel"><h2>${esc(T('Language'))}</h2><span class="hint">${esc(T('Console language on this computer. Saved in the browser.'))}</span>
        <div class="seg" role="radiogroup" aria-label="${esc(T('Language'))}" id="setLang"><button type="button" role="radio" data-l="en" aria-pressed="${LANG === 'en'}" aria-checked="${LANG === 'en'}">English</button><button type="button" role="radio" data-l="pl" aria-pressed="${LANG === 'pl'}" aria-checked="${LANG === 'pl'}">Polski</button></div></section>
      <section class="panel"><h2>${esc(T('Access policy'))}</h2><dl class="kv">
        <dt>${esc(T('Second factor'))}</dt><dd>${TWO_FACTOR ? `<span class="ok">${esc(T('Required'))}</span> ${esc(T('at every sign-in (TOTP)'))}` : `<span class="warn">${esc(T('Off'))}</span> ${esc(T('(AAC_ADMIN_2FA=0): name and password sign-in'))}`}</dd>
        <dt>${esc(T('Session length'))}</dt><dd>${esc(T('{h} h, ends after {m} min without activity', { h: pol.sessionHours, m: pol.idleMinutes }))}</dd>
        <dt>${esc(T('Lockout'))}</dt><dd>${esc(T('{n} failed attempts lock the name and IP for {m} min', { n: pol.lockFails, m: pol.lockMinutes }))}</dd>
        <dt>${esc(T('Step-up'))}</dt><dd>${esc(TWO_FACTOR ? T('A fresh 2FA code for permanent bans, role changes, temporary passwords, account deletion, DEV mark, server keys and disbanding clans') : T('Your password again for permanent bans, role changes, temporary passwords, account deletion, DEV mark, server keys and disbanding clans'))}</dd>
        <dt>Cookie</dt><dd>${T('HttpOnly, Secure, SameSite=Strict, only for {p} on this host', { p: '<span class="mono">/api/admin</span>' })}</dd>
        <dt>${esc(T('IP allowlist'))}</dt><dd>${d.allowlist.length ? d.allowlist.map(n => `<span class="tag tag-green mono">${esc(n)}</span>`).join(' ') : `<span class="warn">${esc(T('Off'))}</span>, ${esc(T('any address may try to sign in'))}`}</dd></dl>
        ${d.allowlist.length ? '' : `<p class="hint" data-c="m0">${T('To restrict the console, set {v} in the aac-launcher service environment and restart it.', { v: '<span class="mono">AAC_ADMIN_ALLOW=203.0.113.7,10.0.0.0/8</span>' })}</p>`}</section>
      <section class="panel"><h2>${esc(T('Super-admins'))}</h2><div class="list">${d.admins.map(a => `<div class="li"><div class="top"><span class="strong">${esc(a.name)}</span><span class="mono">${esc(T('since {d}', { d: fmtDay(a.created) }))}</span></div></div>`).join('')}</div>
        <p class="hint" data-c="m0">${T('Add an admin or reset a lost 2FA device on the server: {c}. The password is typed hidden and the 2FA secret is shown once.', { c: '<span class="mono">sudo -u aac python3 admin-create.py &lt;name&gt;</span>' })}</p></section>
      <section class="panel"><h2>${esc(T('Keyboard'))}</h2><dl class="kv"><dt><kbd>/</kbd></dt><dd>${esc(T('Search on the page (or find a player)'))}</dd><dt><kbd>Esc</kbd></dt><dd>${esc(T('Close the open card, menu or dialog'))}</dd><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>${esc(T('Move through bug reports, menus and pickers'))}</dd><dt><kbd>Ctrl</kbd> <kbd>Enter</kbd></dt><dd>${esc(T('Send a bug report comment'))}</dd><dt><kbd>Enter</kbd></dt><dd>${esc(T('Open the focused row'))}</dd></dl></section>
      </div></div>`;
    $('#setLang').onclick = e => { const b = e.target.closest('[data-l]'); if (b && b.dataset.l !== LANG) setLang(b.dataset.l); };
    $$('[data-rev]').forEach(b => b.onclick = async () => { const ok = await confirmAction(T('Revoke session'), esc(T('Sign this console session out now?')), T('Revoke'), true, { onSubmit: () => api('security/revoke', { id: b.dataset.rev }) }); if (ok) { toast(T('Session revoked')); route(); } });
    $('#revOthers')?.addEventListener('click', async () => { const ok = await confirmAction(T('Sign out other sessions'), esc(T('Every console session except this one ends now. Use this if you signed in on a computer you no longer trust.')), T('Sign out others'), true, { onSubmit: () => api('security/revoke', { id: 'others' }) }); if (ok) { toast(T('Other sessions signed out')); route(); } });
    stamp();
  };

  /* ---------------- Boot ---------------- */
  (async () => {
    try { const d = await (await fetch('/api/admin/auth', { credentials: 'same-origin' })).json(); TWO_FACTOR = d.twoFactor !== false; } catch { }
    await loadLang(); applyStatic(); applyLoginMode();
    let ok = false; try { me = await api('me', undefined, { passive: true }); ok = true; } catch { }
    if (ok) start(false); else showLogin();
  })();
})();
