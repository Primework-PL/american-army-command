// aao285.gg footer, one source for every page (home, /servers, /tracker, /privacy, /terms, /rules). Each page has an
// empty <footer class="foot" id="siteFoot"> (with a few plain links for visitors without JavaScript); this script fills
// it and translates it. The language comes from lang.js: the first value is AAO_LANG.initial(), later changes arrive
// with the 'aao:lang' event that the language picker sends. Texts per language below; a missing one falls back to English.
(() => {
  const box = document.getElementById('siteFoot');
  if (!box) return;
  const T = {
    en: { pitch: "The classic America's Army, kept alive by the people who never stopped playing it. Free, in your browser, no installer.",
      tag: 'Community revival since 2.8.5', game: 'Game', legal: 'Legal', contact: 'Contact', playOnline: 'Play online', servers: 'Servers',
      privacy: 'Privacy policy', terms: 'Terms of service', rules: 'Rules of conduct', host: 'Host a server', contactNote: 'Bug reports, server abuse, account recovery. One inbox, read by a human.',
      discord: 'Join the Discord', qr: 'Scan to join our Discord', build: 'Build 2.8.5', foot: 'Footer',
      note: "Fan project, non-commercial, not affiliated with or endorsed by the U.S. Army. America's Army is a trademark of the U.S. Army. Game content belongs to its respective owners." },
    pl: { pitch: "Klasyczne America's Army, utrzymywane przy życiu przez ludzi, którzy nigdy nie przestali w nie grać. Za darmo, w przeglądarce, bez instalatora.",
      tag: 'Odrodzenie społeczności od 2.8.5', game: 'Gra', legal: 'Prawne', contact: 'Kontakt', playOnline: 'Graj online', servers: 'Serwery',
      privacy: 'Polityka prywatności', terms: 'Regulamin', rules: 'Zasady zachowania', host: 'Postaw serwer', contactNote: 'Zgłoszenia błędów, nadużycia na serwerach, odzyskiwanie konta. Jedna skrzynka, czyta ją człowiek.',
      discord: 'Dołącz do Discorda', qr: 'Zeskanuj i dołącz do Discorda', build: 'Wersja 2.8.5', foot: 'Stopka',
      note: "Projekt fanowski, niekomercyjny, niezwiązany z armią USA ani przez nią wspierany. America's Army jest znakiem towarowym armii USA. Treści gry należą do ich właścicieli." },
    de: { pitch: "Das klassische America's Army, am Leben gehalten von den Leuten, die nie aufgehört haben, es zu spielen. Kostenlos, im Browser, ohne Installation.",
      tag: 'Community-Revival seit 2.8.5', game: 'Spiel', legal: 'Rechtliches', contact: 'Kontakt', playOnline: 'Online spielen', servers: 'Server',
      privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', rules: 'Verhaltensregeln', host: 'Server hosten', contactNote: 'Fehlermeldungen, Missbrauch auf Servern, Kontowiederherstellung. Ein Postfach, von einem Menschen gelesen.',
      discord: 'Zum Discord', qr: 'Scannen und dem Discord beitreten', build: 'Build 2.8.5', foot: 'Fußzeile',
      note: "Fanprojekt, nichtkommerziell, nicht mit der U.S. Army verbunden oder von ihr unterstützt. America's Army ist eine Marke der U.S. Army. Spielinhalte gehören ihren jeweiligen Eigentümern." },
    nl: { pitch: "Het klassieke America's Army, in leven gehouden door de mensen die er nooit mee zijn gestopt. Gratis, in je browser, zonder installatie.",
      tag: 'Communityrevival sinds 2.8.5', game: 'Game', legal: 'Juridisch', contact: 'Contact', playOnline: 'Online spelen', servers: 'Servers',
      privacy: 'Privacybeleid', terms: 'Gebruiksvoorwaarden', rules: 'Gedragsregels', host: 'Server hosten', contactNote: 'Bugmeldingen, misbruik op servers, accountherstel. Eén inbox, gelezen door een mens.',
      discord: 'Join de Discord', qr: 'Scan en join onze Discord', build: 'Build 2.8.5', foot: 'Voettekst',
      note: "Fanproject, niet-commercieel, niet gelieerd aan of goedgekeurd door het U.S. Army. America's Army is een handelsmerk van het U.S. Army. Gamecontent is eigendom van de respectieve eigenaren." },
    cs: { pitch: "Klasické America's Army, které drží při životě lidé, kteří ho nikdy nepřestali hrát. Zdarma, v prohlížeči, bez instalace.",
      tag: 'Komunitní obnova od 2.8.5', game: 'Hra', legal: 'Právní', contact: 'Kontakt', playOnline: 'Hrát online', servers: 'Servery',
      privacy: 'Ochrana soukromí', terms: 'Podmínky použití', rules: 'Pravidla chování', host: 'Postav server', contactNote: 'Hlášení chyb, zneužívání serverů, obnova účtu. Jedna schránka, čte ji člověk.',
      discord: 'Přidej se na Discord', qr: 'Naskenuj a přidej se na Discord', build: 'Sestavení 2.8.5', foot: 'Zápatí',
      note: "Fanouškovský projekt, nekomerční, bez vazby na U.S. Army a bez její podpory. America's Army je ochranná známka U.S. Army. Herní obsah patří příslušným vlastníkům." },
    hr: { pitch: "Klasični America's Army, koji na životu drže ljudi koji ga nikad nisu prestali igrati. Besplatno, u pregledniku, bez instalacije.",
      tag: 'Obnova zajednice od 2.8.5', game: 'Igra', legal: 'Pravno', contact: 'Kontakt', playOnline: 'Igraj online', servers: 'Serveri',
      privacy: 'Pravila privatnosti', terms: 'Uvjeti korištenja', rules: 'Pravila ponašanja', host: 'Postavi server', contactNote: 'Prijave grešaka, zlouporaba servera, oporavak računa. Jedan sandučić, čita ga čovjek.',
      discord: 'Pridruži se Discordu', qr: 'Skeniraj i pridruži se Discordu', build: 'Verzija 2.8.5', foot: 'Podnožje',
      note: "Projekt obožavatelja, nekomercijalan, nije povezan s U.S. Army niti ga ona podržava. America's Army zaštitni je znak U.S. Army. Sadržaj igre pripada njegovim vlasnicima." },
    es: { pitch: "El America's Army clásico, mantenido vivo por quienes nunca dejaron de jugarlo. Gratis, en tu navegador, sin instalador.",
      tag: 'Renacer de la comunidad desde 2.8.5', game: 'Juego', legal: 'Legal', contact: 'Contacto', playOnline: 'Jugar online', servers: 'Servidores',
      privacy: 'Política de privacidad', terms: 'Términos del servicio', rules: 'Normas de conducta', host: 'Aloja un servidor', contactNote: 'Informes de errores, abusos en servidores, recuperación de cuentas. Un solo buzón, leído por una persona.',
      discord: 'Únete al Discord', qr: 'Escanea y únete a nuestro Discord', build: 'Versión 2.8.5', foot: 'Pie de página',
      note: "Proyecto de fans sin ánimo de lucro, no afiliado ni respaldado por el U.S. Army. America's Army es una marca registrada del U.S. Army. El contenido del juego pertenece a sus respectivos propietarios." },
    fr: { pitch: "Le America's Army classique, maintenu en vie par ceux qui n'ont jamais arrêté d'y jouer. Gratuit, dans ton navigateur, sans installation.",
      tag: 'Renouveau communautaire depuis 2.8.5', game: 'Jeu', legal: 'Légal', contact: 'Contact', playOnline: 'Jouer en ligne', servers: 'Serveurs',
      privacy: 'Politique de confidentialité', terms: "Conditions d'utilisation", rules: 'Règles de conduite', host: 'Héberger un serveur', contactNote: 'Rapports de bugs, abus sur les serveurs, récupération de compte. Une seule boîte, lue par un humain.',
      discord: 'Rejoindre le Discord', qr: 'Scanne pour rejoindre notre Discord', build: 'Version 2.8.5', foot: 'Pied de page',
      note: "Projet de fans, non commercial, ni affilié à l'U.S. Army ni approuvé par elle. America's Army est une marque de l'U.S. Army. Le contenu du jeu appartient à ses propriétaires respectifs." }
  };
  const DISCORD = 'M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.1.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z';
  const link = (href, key, text) => `<li><a href="${href}"${key ? ` data-f="${key}"` : ''}>${text || T.en[key]}</a></li>`;
  box.innerHTML = `
  <div class="wrap foot-main">
    <div class="foot-brandcol">
      <a class="foot-brand" href="/" aria-label="AAO285"><img src="/assets/img/aao285-emblem.png" alt="" class="foot-emblem" width="72" height="72">
        <span class="foot-word"><span class="wordmark" aria-hidden="true"><span class="wm-aao">AAO</span><span class="wm-285">285</span></span><small>America's Army 2.8.5</small></span></a>
      <p class="foot-pitch" data-f="pitch">${T.en.pitch}</p>
      <span class="foot-tag" data-f="tag">${T.en.tag}</span>
    </div>
    <nav class="foot-col foot-game" aria-labelledby="footGame"><h2 class="foot-h" id="footGame" data-f="game">${T.en.game}</h2><ul>
      ${link('https://play.aao285.gg/', 'playOnline')}${link('/servers/', 'servers')}${link('/tracker/', '', 'Tracker')}${link('/host/', 'host')}${link('/#faq', '', 'FAQ')}</ul></nav>
    <nav class="foot-col foot-legal" aria-labelledby="footLegal"><h2 class="foot-h" id="footLegal" data-f="legal">${T.en.legal}</h2><ul>
      ${link('/privacy/', 'privacy')}${link('/terms/', 'terms')}${link('/rules/', 'rules')}</ul></nav>
    <div class="foot-col foot-contact"><h2 class="foot-h" data-f="contact">${T.en.contact}</h2>
      <a class="foot-mail" href="mailto:admin@aao285.gg">admin@aao285.gg</a>
      <p class="foot-small" data-f="contactNote">${T.en.contactNote}</p>
            <a class="foot-qr" href="https://discord.gg/qvRBXsCzH" target="_blank" rel="noopener"><img src="/assets/img/discord-qr.png" alt="Discord QR" width="104" height="104" loading="lazy"><span class="foot-qr-t"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${DISCORD}"/></svg><span data-f="discord">${T.en.discord}</span></span></a>
    </div>
  </div>
  <div class="foot-bar"><div class="wrap foot-bar-in">
    <p class="foot-note" data-f="note">${T.en.note}</p>
    <p class="foot-meta"><span data-f="build">${T.en.build}</span><span>© 2026 AAO285</span></p>
  </div></div>`;
  box.setAttribute('aria-label', T.en.foot);
  // The page you are on is marked in the link lists.
  const here = location.pathname.replace(/index\.html$/, '');
  for (const a of box.querySelectorAll('.foot-col a[href^="/"]')) if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
  const nodes = [...box.querySelectorAll('[data-f]')];
  const apply = l => {
    const d = T[l] || T.en;
    for (const n of nodes) n.textContent = d[n.dataset.f] || T.en[n.dataset.f];
    box.setAttribute('aria-label', d.foot || T.en.foot);
  };
  document.addEventListener('aao:lang', e => apply(e.detail));
  if (window.AAO_LANG) apply(window.AAO_LANG.initial());
})();
