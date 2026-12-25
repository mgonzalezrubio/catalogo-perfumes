/* Guarda fotos y archivos ya vistos; las páginas siempre se piden primero a internet para mostrar precios al día. */
const FILES = 'archivos-v1';
const PAGES = 'paginas-v1';
const scope = new URL(self.registration.scope).pathname;
const offline = scope + 'sin-conexion/';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.add(offline)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => ![FILES, PAGES].includes(key)).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const key of keys.filter((k) => !k.url.endsWith('sin-conexion/')).slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith(scope + 'admin/') || url.pathname.endsWith('version.json')) return;

  if (url.pathname.startsWith(scope + '_astro/') || url.pathname.startsWith(scope + 'fonts/')) {
    event.respondWith(caches.open(FILES).then(async (cache) => {
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response.ok) { cache.put(request, response.clone()); event.waitUntil(trim(FILES, 240)); }
      return response;
    }));
    return;
  }

  event.respondWith(fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(PAGES).then((cache) => cache.put(request, copy)).then(() => trim(PAGES, 60)));
    }
    return response;
  }).catch(async () => (await caches.match(request)) ?? (request.mode === 'navigate' ? caches.match(offline) : Response.error())));
});
