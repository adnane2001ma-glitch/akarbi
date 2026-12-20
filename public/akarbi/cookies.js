/* Bandeau cookies : Google Tag Manager ne se charge qu'après un clic sur « Accepter ».
   Utilisé par le compte à rebours, la boutique et la création de profil, qui partagent le même choix :
   sur le compte à rebours et le profil, la question est posée dès qu'on touche un champ ; dans la boutique, à l'arrivée.
   Quelqu'un de connecté à son profil ne voit jamais le bandeau ; sans accord donné sur l'appareil, Google reste coupé.
   Google n'est jamais chargé sur les pages /compte, où l'on tape un mot de passe.
   Le choix est gardé 6 mois sur l'appareil. Tout élément avec data-cookies rouvre le bandeau. */
(function () {
  'use strict';
  var GTM = 'GTM-WXLZRC6K', CLE = 'akarbi-cookies', DUREE = 182 * 864e5;
  var bandeau = null, retour = null, charge = false, enAttente = [], memoire = null;
  var profil = /^\/compte(\/|$)/.test(location.pathname);

  function lire() {
    try {
      var c = JSON.parse(localStorage.getItem(CLE) || 'null');
      return c && typeof c.ok === 'boolean' && Date.now() - c.le < DUREE ? c.ok : memoire;
    } catch (e) { return memoire; } // stockage bloqué : choix gardé le temps de la page
  }

  // Session du profil (cookie Supabase lisible par le site)
  function membre() { return /(^|; )sb-[^=;]+-auth-token(\.\d+)?=[^;]/.test(document.cookie); }
  // Sur la page de connexion / création, on n'est pas connecté (sinon elle renvoie au compte) :
  // un reste de cookie de session ne doit pas cacher le bandeau, seul un vrai choix compte.
  function regle() { return lire() !== null || (membre() && !/^\/compte\/connexion/.test(location.pathname)); }

  function chargerGoogle() {
    if (charge || profil) return;
    charge = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM;
    document.head.appendChild(s);
  }

  // Cookies de mesure déjà posés (_ga, _gid, _gcl…) : supprimés si l'accord est retiré
  function effacerMesure() {
    var h = location.hostname.split('.');
    document.cookie.split(';').forEach(function (c) {
      var nom = c.split('=')[0].trim();
      if (!/^_(ga|gid|gat|gcl|fbp|fbc)/.test(nom)) return;
      var fin = nom + '=; Path=/; Max-Age=0';
      document.cookie = fin;
      for (var i = 0; i < h.length - 1; i++) document.cookie = fin + '; Domain=.' + h.slice(i).join('.');
    });
  }

  function choisir(ok) {
    memoire = ok;
    try { localStorage.setItem(CLE, JSON.stringify({ ok: ok, le: Date.now() })); } catch (e) {}
    fermer();
    enAttente.splice(0).forEach(function (suite) { suite(); });
    if (ok) return chargerGoogle();
    effacerMesure();
    if (charge) location.reload(); // un script déjà chargé ne s'arrête qu'au rechargement
  }

  function fermer() {
    if (bandeau) bandeau.hidden = true;
    if (retour) retour.focus();
    retour = null;
  }

  var CSS =
    '.ck{position:fixed;z-index:118;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:min(430px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;' +
    'padding:22px;border-radius:16px;background:#050f0c;color:#eee5d3;border:1px solid rgba(238,229,211,.16);box-shadow:0 24px 60px rgba(0,0,0,.5);font:400 14px/1.55 "Hanken Grotesk",system-ui,sans-serif}' +
    '.ck,.ck *{box-sizing:border-box}' +
    '.film-on .ck{display:none}' +
    // compte à rebours : le bandeau reste à côté du formulaire, ou la page défile assez pour l'atteindre
    '#gate .ck{width:min(330px,calc(100vw - 32px));text-align:left}' +
    '@media (max-width:1279px){#gate .ck{width:min(430px,calc(100vw - 32px))}#gate:has(.ck:not([hidden])) .g-wrap{padding-bottom:300px}}' +
    '.ck__h{display:flex;align-items:center;gap:16px;margin-bottom:12px}' +
    '.ck__h svg{width:64px;height:auto;flex:none;color:#f00;background:#050f0c;box-shadow:0 0 16px 14px #050f0c}' +
    '.ck h2{margin:0;font:italic 400 26px/1.1 "Cormorant Garamond",Georgia,serif}' +
    '.ck p{margin:0;color:rgba(238,229,211,.82)}' +
    '.ck a{text-decoration:underline;text-underline-offset:3px}' +
    '.ck__b{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}' +
    '.ck__b button{min-height:46px;padding:0 10px;border:0;cursor:pointer;border-radius:999px;background:#eee5d3;color:#10231d;font:600 12px/1 "Hanken Grotesk",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}' +
    '.ck__b button:hover{background:#fff8e8}' +
    // apparition : le logo seul, puis le fond, le titre, le texte et les boutons
    '@keyframes ck-logo{from{opacity:0;transform:scale(.82)}}' +
    '@keyframes ck-fond{from{background-color:transparent;border-color:transparent;box-shadow:0 24px 60px transparent}}' +
    '@keyframes ck-suite{from{opacity:0;transform:translateY(10px);pointer-events:none}}' +
    '@media (prefers-reduced-motion:no-preference){' +
    '.ck{animation:ck-fond .9s ease .8s backwards}' +
    '.ck__h svg{animation:ck-logo .8s cubic-bezier(.22,1,.36,1) backwards}' +
    '.ck h2{animation:ck-suite .8s ease 1s backwards}' +
    '.ck p{animation:ck-suite .8s ease 1.2s backwards}' +
    '.ck__b{animation:ck-suite .8s ease 1.4s backwards}}';

  // Monogramme AKARBI plein
  var LOGO =
    '<svg aria-hidden="true" focusable="false" viewBox="140 388 974 480" fill="currentColor" fill-rule="evenodd" stroke="currentColor" stroke-width="6" stroke-linejoin="round">' +
    '<path d="M155 428H418L331 486 422 576 651 398V757L922 486 836 428H1102L901 621 1106 802H843L902 742 833 674 627 858 420 674 351 742 409 802H147L352 621ZM476 627 599 758 589 517Z"/></svg>';

  function ouvrir() {
    if (!bandeau) {
      var style = document.createElement('style');
      style.textContent = CSS;
      document.head.appendChild(style);
      bandeau = document.createElement('section');
      bandeau.className = 'ck';
      bandeau.setAttribute('aria-labelledby', 'ck-titre');
      bandeau.innerHTML =
        '<div class="ck__h">' + LOGO + '<h2 id="ck-titre">Les cookies</h2></div>' +
        '<p>Avec ton accord, nous mesurons les visites du site grâce aux outils de Google. Sans lui, seul le nécessaire est utilisé : ton compte, ton panier, ton accès. ' +
        '<a href="/akarbi-gate/confidentialite.html#cookies" target="_blank" rel="noopener">En savoir plus</a></p>' +
        '<div class="ck__b"><button type="button" data-ck="non">Refuser</button><button type="button" data-ck="oui">Accepter</button></div>';
      bandeau.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ck]');
        if (b) choisir(b.getAttribute('data-ck') === 'oui');
      });
      (document.getElementById('gate') || document.body).appendChild(bandeau);
    }
    bandeau.hidden = false;
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cookies]');
    if (!b) return;
    ouvrir();
    retour = b;
    bandeau.querySelector('button').focus();
  });

  var choix = lire();
  if (choix) chargerGoogle();
  else if (!regle()) {
    if (!document.getElementById('gate') && !profil) ouvrir();
  }

  // Compte à rebours et profil : attend que la personne ait choisi (accepter ou refuser).
  // champ : élément qui reprend le focus après le choix
  window.akarbiCookiesChoisi = regle;
  window.akarbiCookies = function (champ) {
    if (regle()) return Promise.resolve();
    return new Promise(function (suite) {
      enAttente.push(suite);
      ouvrir();
      retour = champ || null;
      bandeau.querySelector('button').focus();
    });
  };
})();
