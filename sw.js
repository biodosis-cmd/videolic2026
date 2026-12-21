/**
 * Service Worker · Licenciatura 8° Básico · Escuela Roberto Ojeda Torres
 * - Caché offline completo para proyección en gimnasio sin internet
 * - Soporte nativo de cabeceras HTTP Range (206 Partial Content) para videos MP4 y música MP3/WAV
 */

const CACHE_NAME = 'licenciatura-rot-v22';

const CORE_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './historia.json',
  './cache-manifest.json',
  './assets/css/fonts.css',
  './assets/css/styles.css',
  './assets/img/fondo-historia.jpeg',
  './assets/js/app.js',
  './assets/js/engine.js',
  './assets/js/audio.js',
  './assets/js/offline.js',
  './assets/icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_FILES.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Soporte de peticiones Range (esencial para <video> y <audio> offline)
  if (request.headers.has('range')) {
    event.respondWith(handleRangeRequest(request));
    return;
  }

  // En localhost usamos siempre Network-First para que cualquier foto editada se vea al instante
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';

  // Estrategia Network-First para código, estilos y guion (siempre actualizado online, caché automático offline)
  const isDynamic =
    isLocal ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/historia.json') ||
    url.pathname.endsWith('/cache-manifest.json') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js');

  if (isDynamic) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Estrategia Cache-First para fotos, videos, música, fuentes y scripts
  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok && fresh.status === 200) {
      cache.put(request, fresh.clone());
    }
    return fresh;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const indexFallback = await cache.match('./index.html');
      if (indexFallback) return indexFallback;
    }
    return new Response('Sin conexión y recurso no encontrado en caché.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('', { status: 404 });
  }
}

async function handleRangeRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request.url, { ignoreSearch: true });

  if (!cached) {
    // Si no está en caché aún, delegar directo a la red (streaming nativo CDN de Netlify)
    return fetch(request);
  }

  const rangeHeader = request.headers.get('range');
  // Usar blob.slice() en vez de arrayBuffer() evita cargar 80 MB enteros en RAM por cada fragmento
  const fullBlob = await cached.blob();
  const totalSize = fullBlob.size;

  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || '');
  if (!match) {
    return new Response(fullBlob, {
      status: 200,
      headers: {
        'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
      },
    });
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;

  if (start >= totalSize || start > end) {
    return new Response('', {
      status: 416,
      headers: { 'Content-Range': `bytes */${totalSize}` },
    });
  }

  const slicedBlob = fullBlob.slice(start, end + 1);
  return new Response(slicedBlob, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Content-Length': String(slicedBlob.size),
      'Accept-Ranges': 'bytes',
    },
  });
}
