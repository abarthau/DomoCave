/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Fenêtre « QR code » : permet d'ouvrir la carte des vins depuis un téléphone du réseau local. */
(function () {
  const d = document.createElement('dialog'); d.id = 'qrDialog'; d.setAttribute('aria-label', 'Carte des vins sur téléphone');
  d.innerHTML = `<h3>Carte des vins sur téléphone</h3>
    <p class="muted">Scannez ce QR code avec l'appareil photo du téléphone (sur le même réseau) : la carte s'ouvre en version téléphone, <strong>sans les prix</strong>.</p>
    <div id="qrBox" class="qrbox"></div>
    <label>Adresse encodée<input id="qrUrl" type="text" spellcheck="false"></label>
    <p style="margin:10px 0 0"><a id="qrLink" class="btnlink primary" href="#" target="_blank" rel="noopener">Accéder à la carte</a></p>
    <p class="muted" id="qrHint" style="margin:6px 0 0"></p>
    <form method="dialog"><button>Fermer</button></form>`;
  document.body.appendChild(d);
  const isLocal = h => /^(localhost|127\.|\[::1\])/.test(h);
  /* Le QR code est construit nœud par nœud à partir de la matrice de modules (des 0 et des 1) : aucun texte saisi n'est jamais interprété comme du HTML */
  const qrNode = (text, px) => {
    const m = QR.make(text), n = m.length, q = 4, NS = 'http://www.w3.org/2000/svg', el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, String(at[k])); return e; };
    let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    const svg = el('svg', { viewBox: '0 0 ' + (n + 2 * q) + ' ' + (n + 2 * q), width: px, height: px, 'shape-rendering': 'crispEdges', role: 'img', 'aria-label': 'QR code' });
    svg.append(el('rect', { width: '100%', height: '100%', fill: '#fff' }), el('path', { d, fill: '#000' }));
    return svg;
  };
  const draw = () => {
    const v = d.querySelector('#qrUrl').value.trim(), box = d.querySelector('#qrBox');
    const a = d.querySelector('#qrLink');
    if (v.startsWith('https://') || v.startsWith('http://')) { a.href = v; a.hidden = false; } else { a.removeAttribute('href'); a.hidden = true; }   // seules les adresses http(s) deviennent un lien
    try { box.replaceChildren(qrNode(v, 240)); } catch (e) { box.textContent = e.message; }
    try { localStorage.setItem('qrBase', v.replace(/\/(carte|carte_des_vins)\.html.*$/, '')); } catch {}
  };
  async function open(path) {
    path = path || '/carte_des_vins.html';
    try { if (window.beforeQr) await window.beforeQr(); } catch {}
    let base = ''; try { base = localStorage.getItem('qrBase') || ''; } catch {}
    let hint = '';
    if (!base || (isLocal(location.hostname) && isLocal(new URL(base).hostname))) {
      base = location.origin;
      if (isLocal(location.hostname)) {
        try { const r = await (await fetch('/api/lan')).json(); if (r.urls && r.urls.length) base = r.urls[0]; else hint = 'Aucune adresse réseau détectée : tapez l\'adresse du serveur (ex. http://192.168.1.20:3000).'; } catch {}
      }
    }
    if (isLocal(new URL(base).hostname) && !hint) hint = 'Cette adresse ne fonctionnera pas depuis un téléphone : remplacez « localhost » par l\'adresse IP de cet ordinateur ou du serveur Docker.';
    d.querySelector('#qrUrl').value = base + path;
    d.querySelector('#qrHint').textContent = hint || 'Si l\'appli est protégée par un mot de passe, le téléphone le demandera.';
    draw(); d.showModal();
  }
  d.querySelector('#qrUrl').addEventListener('input', draw);
  document.addEventListener('click', e => { const b = e.target.closest('[data-qr]'); if (b) open(b.dataset.qr || '/carte_des_vins.html'); });
})();
