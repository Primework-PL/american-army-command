// aao285.gg legal pages (/privacy/, /terms/, /rules/): language picker (lang.js), the top-bar text, and the page text.
// Each page holds an English and a Polish <article data-legal>; Polski shows the Polish one, every other language the
// English one with a short note in that language. The footer translates itself (footer.js).
(() => {
  const L = window.AAO_LANG, $ = s => document.querySelector(s);
  const W = {
    pl: { playOnline: 'Graj online' },
    de: { playOnline: 'Online spielen', note: 'Dieser Text ist auf Englisch und Polnisch verfügbar. Unten steht die englische Fassung.' },
    nl: { playOnline: 'Online spelen', note: 'Deze tekst is beschikbaar in het Engels en het Pools. Hieronder staat de Engelse versie.' },
    cs: { playOnline: 'Hrát online', note: 'Tento text je k dispozici v angličtině a polštině. Níže je anglická verze.' },
    hr: { playOnline: 'Igraj online', note: 'Ovaj tekst dostupan je na engleskom i poljskom. U nastavku je engleska verzija.' },
    es: { playOnline: 'Jugar online', note: 'Este texto está disponible en inglés y polaco. A continuación, la versión en inglés.' },
    fr: { playOnline: 'Jouer en ligne', note: 'Ce texte est disponible en anglais et en polonais. Voici la version anglaise.' }
  };
  const nodes = [...document.querySelectorAll('header [data-i18n]')];
  const EN = Object.fromEntries(nodes.map(n => [n.dataset.i18n, n.textContent]));
  const docs = [...document.querySelectorAll('[data-legal]')], note = $('#legalNote');
  const showLang = L.picker($('.lang-current'), $('.lang-menu'), l => setLang(l));
  function setLang(l) {
    const lang = L.ok(l) ? l : 'en', text = lang === 'pl' ? 'pl' : 'en';
    for (const n of nodes) n.textContent = W[lang]?.[n.dataset.i18n] || EN[n.dataset.i18n];
    for (const d of docs) d.hidden = d.dataset.legal !== text;
    const shown = docs.find(d => !d.hidden);
    if (shown?.dataset.title) document.title = shown.dataset.title;
    note.textContent = W[lang]?.note || '';note.hidden = !W[lang]?.note;
    showLang(lang);
  }
  setLang(L.initial());
})();
