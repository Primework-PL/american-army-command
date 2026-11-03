// aao285.gg UI languages, one list for every page (home, /servers, /tracker). The pages keep their own texts per
// language (site.js, servers.js, tracker.js; launcher texts in play-data.js and tracker-data.json) and fall back to
// English for a missing text, so adding a language is one entry here plus its texts. First visit: the first browser
// language we have (navigator.languages); the picker's choice is remembered in localStorage aaoLang (shared by all pages).
window.AAO_LANG = (() => {
  // code: [native name, flag (under /assets/), locale, og:locale]
  const LANGS = {
    en: ['English (US)', 'icons/flag-en-small.svg', 'en-US'], 'en-GB': ['English (UK)', 'flags/gb.svg', 'en-GB'], pl: ['Polski', 'icons/flag-pl-small.svg', 'pl-PL'],
    de: ['Deutsch', 'flags/de.svg', 'de-DE'], nl: ['Nederlands', 'flags/nl.svg', 'nl-NL'], cs: ['Čeština', 'flags/cz.svg', 'cs-CZ'],
    hr: ['Hrvatski', 'flags/hr.svg', 'hr-HR'], es: ['Español', 'flags/es.svg', 'es-ES'], fr: ['Français', 'flags/fr.svg', 'fr-FR']
  };
  const ok = l => Object.prototype.hasOwnProperty.call(LANGS, l);
  function initial() {
    try { const s = localStorage.getItem('aaoLang'); if (ok(s)) return s; } catch {}
    for (const l of navigator.languages || [navigator.language]) { const s = String(l || '').toLowerCase(); if (s === 'en-gb' || s === 'en-ie') return 'en-GB'; const c = s.split('-')[0]; if (ok(c)) return c; }
    return 'en';
  }
  const remember = l => { try { localStorage.setItem('aaoLang', l); } catch {} };
  const flag = l => '/assets/' + LANGS[l][1];
  // Picker: fills the menu with one button per language and shows the current one on the top-bar button.
  function picker(btn, menu, onPick) {
    menu.replaceChildren(...Object.entries(LANGS).map(([code, [name]]) => {
      const b = document.createElement('button');b.type = 'button';b.setAttribute('role', 'menuitemradio');b.dataset.lang = code;
      const i = document.createElement('img');i.src = flag(code);i.alt = '';b.append(i, name);return b;
    }));
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
    document.addEventListener('click', e => { if (!e.target.closest('.lang')) close(); });
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    for (const b of menu.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { remember(b.dataset.lang); onPick(b.dataset.lang); close(); });
    return l => {
      for (const b of menu.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === l));
      btn.querySelector('.lang-name').textContent = LANGS[l][0];btn.querySelector('.lang-flag').src = flag(l);document.documentElement.lang = l;
      document.dispatchEvent(new CustomEvent('aao:lang', { detail: l }));   // the shared footer (footer.js) follows the page language
    };
  }
  return { LANGS, codes: Object.keys(LANGS), ok, initial, remember, picker, locale: l => (LANGS[l] || LANGS.en)[2] };
})();
