/* Carte Invité : fonctionne hors connexion (dernière carte vue). Réseau d'abord, copie locale en secours. */
const C = 'carte-v3', PRE = ['/carte_des_vins.html', '/pairing.js', '/accord.js', '/carte-france.js', '/carte-plus.js', '/skins.css', '/logo.svg', '/icon-192.png', '/api/menu'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.allSettled(PRE.map(u => c.add(u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  if (u.origin !== location.origin || !PRE.includes(u.pathname)) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(u.pathname, cp)); } return res; }).catch(() => caches.match(u.pathname).then(m => m || Response.error())));
});
