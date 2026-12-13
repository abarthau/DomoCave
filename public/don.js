/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Lien de soutien (don libre via PayPal). Une seule adresse à modifier ici. */
(function () {
  window.DON_URL = 'https://paypal.me/ThankYouCaVino';
  window.donApply = function () {
    const el = document.getElementById('donLink'); if (!el) return;
    let on = true; try { on = JSON.parse(localStorage.getItem('caveCfg') || '{}').don !== false; } catch {}
    el.innerHTML = on ? ` · <a class="donA" href="${window.DON_URL}" target="_blank" rel="noopener noreferrer" title="Don libre via PayPal : merci pour votre soutien">♥ Soutenir DomoCave</a>` : '';
  };
  window.donApply();
})();
