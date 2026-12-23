/* Cofre 2027 — cache offline.
   Guarda só os arquivos do próprio app. Os dados ficam no localStorage e nunca passam por aqui. */
const CACHE = 'cofre-v4';
const CORE = [
  './', './index.html', './app.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png',
  './fonts/hanken-400.woff2', './fonts/hanken-500.woff2', './fonts/hanken-600.woff2', './fonts/hanken-700.woff2', './fonts/hanken-800.woff2'
];
const ESCOPO = new URL('./', self.location.href).pathname;
const CORE_PATHS = new Set(CORE.map(p => new URL(p, self.location.href).pathname));
const IMUTAVEIS = /\/(fonts\/.+\.woff2|icon-[\w-]+\.png|apple-touch-icon\.png|favicon\.png)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^cofre-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ESCOPO)) return;
  const navegacao = req.mode === 'navigate';
  if (!navegacao && (!CORE_PATHS.has(url.pathname) || url.search)) return;

  if (!navegacao && IMUTAVEIS.test(url.pathname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  /* Rede primeiro (o app atualiza sozinho quando há internet); sem internet, usa a cópia. */
  const chave = navegacao ? new URL('./index.html', self.location.href).href : req;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copia = res.clone(); caches.open(CACHE).then(c => c.put(chave, copia)); }
    return res;
  }).catch(() => caches.match(chave).then(r => r || caches.match('./'))));
});
