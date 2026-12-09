// Service worker minimo: rende l'app installabile e apre la grafica anche senza rete.
// I dati (soci, quote) arrivano sempre freschi da Supabase e NON vengono salvati qui.
// Aumentare VERSION a ogni modifica dei file.
const VERSION = 'hz-app-v7';
const SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'js/app.js', 'js/api.js', 'js/i18n.js', 'js/util.js',
  'vendor/supabase.js', 'vendor/qrcode.js', 'vendor/jsqr.js', 'img/logo-badge.webp', 'img/it.svg', 'img/mk.svg', 'img/icon-192.png', 'privacy.html'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase e font: sempre dalla rete
  // prima la rete (file aggiornati), la copia salvata solo se offline
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
